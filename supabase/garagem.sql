-- GaragemGAPRJ: banco do sistema de viaturas.
-- Tudo aqui começa com gar_ e não mexe em nenhum outro sistema do mesmo projeto Supabase.
-- Ter conta no projeto não basta para entrar: só entra o e-mail que está em gar_membros.

-- ---------- pessoas e o que cada uma pode ----------
-- graduado: registra saída, retorno, pedido, oficina e combustível.
-- oficial:  tudo isso e decide os pedidos.
-- admin:    tudo isso, os ajustes e os acessos.
create table public.gar_membros (
  email      text primary key check (length(email) <= 254 and email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nome       text not null check (length(btrim(nome)) between 1 and 80),
  papel      text not null default 'graduado' check (papel in ('graduado', 'oficial', 'admin')),
  celular    text check (celular ~ '^[1-9]{2}9[0-9]{8}$'), -- DDD e número, para o WhatsApp com a senha provisória
  user_id    uuid unique references auth.users (id) on delete cascade, -- só de quem entra com usuário e senha criados pela garagem
  criado_em  timestamptz not null default now(),
  criado_por text default lower(auth.jwt() ->> 'email')
);

-- Papel de quem está usando agora, ou nulo se a pessoa não foi liberada.
create function public.gar_papel() returns text
language sql stable security definer set search_path = '' as $$
  select m.papel from public.gar_membros m where m.email = lower(auth.jwt() ->> 'email')
$$;

create function public.gar_sempre_um_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.gar_membros where papel = 'admin') then
    raise exception 'A garagem precisa de pelo menos um administrador.' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger gar_sempre_um_admin after update or delete on public.gar_membros
  for each statement execute function public.gar_sempre_um_admin();

-- ---------- registros da garagem ----------
-- Uma linha por viatura, motorista, pedido, saída etc. Saídas (mov) e abastecimentos (ab) são separados por mês.
-- Apagar é deixar dados nulo: a linha fica, e as telas abertas ficam sabendo.
create sequence public.gar_versao;
create table public.gar_registros (
  colecao        text not null check (colecao ~ '^(cfg|viaturas|motoristas|pedidos|avarias|servicos|multas|turnos|(mov|ab)/20[0-9]{2}-(0[1-9]|1[0-2]))$'),
  id             text not null check (id ~ '^[A-Za-z0-9_.~:@+-]{1,80}$'),
  dados          jsonb check (dados is null or (jsonb_typeof(dados) = 'object' and length(dados::text) <= 200000)),
  versao         bigint not null,
  atualizado_em  timestamptz not null,
  atualizado_por text,
  primary key (colecao, id)
);
create index gar_registros_versao on public.gar_registros (versao);
-- O próprio banco garante: uma viatura, e um motorista, em uma só saída aberta de cada vez.
create unique index gar_uma_saida_por_viatura on public.gar_registros ((dados ->> 'vtr')) where colecao like 'mov/%' and (dados ->> 'kmR') is null;
create unique index gar_uma_saida_por_motorista on public.gar_registros ((dados ->> 'mot')) where colecao like 'mov/%' and (dados ->> 'kmR') is null;

create function public.gar_carimba() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.versao := nextval('public.gar_versao');
  new.atualizado_em := clock_timestamp();
  new.atualizado_por := coalesce(lower(auth.jwt() ->> 'email'), new.atualizado_por);
  return new;
end $$;
create trigger gar_carimba before insert or update on public.gar_registros
  for each row execute function public.gar_carimba();

-- ---------- histórico: o que foi corrigido ou apagado, quando e por quem ----------
create table public.gar_historico (
  id       bigint generated always as identity primary key,
  quando   timestamptz not null default clock_timestamp(),
  quem     text,
  acao     text not null,
  colecao  text not null,
  registro text not null,
  antes    jsonb not null
);
create index gar_historico_quando on public.gar_historico (quando desc);

create function public.gar_anota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rotina constant text[] := array['mov', 'km', 'cb', 'cheio', 'turno', 'seq'];
begin
  if old.dados is null then return null; end if;
  if new.dados is not null then
    -- o vai e vem do dia não entra: chave que sai e volta, hodômetro, tanque, troca de serviço
    if old.colecao like 'mov/%' and (old.dados ->> 'kmR') is null then return null; end if;
    if (old.dados - rotina) = (new.dados - rotina) then return null; end if;
  end if;
  insert into public.gar_historico (quem, acao, colecao, registro, antes)
  values (new.atualizado_por, case when new.dados is null then 'apagou' else 'alterou' end, old.colecao, old.id, old.dados);
  return null;
end $$;
create trigger gar_anota after update on public.gar_registros
  for each row execute function public.gar_anota();

-- ---------- gravar: a única porta de escrita ----------
-- O que cada perfil não pode, conferido no banco (a tela também esconde).
create function public.gar_impede(p_papel text, p_colecao text, p_id text, p_novo jsonb) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_velho jsonb; v_chaves constant text[] := array['turno', 'seq'];
begin
  if p_papel is null then return 'O seu acesso não foi liberado nesta garagem.'; end if;
  if p_papel = 'admin' or p_colecao not in ('cfg', 'pedidos') then return null; end if;
  select r.dados into v_velho from public.gar_registros r where r.colecao = p_colecao and r.id = p_id;
  if p_colecao = 'cfg' then
    -- os outros perfis só trocam quem está de serviço e o número do próximo pedido
    if v_velho is null or p_novo is null or exists (
      select 1 from jsonb_each(v_velho - v_chaves) k (nome, valor) where k.valor is distinct from p_novo -> k.nome
    ) then return 'Só o administrador muda os ajustes.'; end if;
  elsif p_papel = 'graduado' and (
    (p_novo ->> 'estado' = 'aprovado' and coalesce(v_velho ->> 'estado', '') not in ('aprovado', 'atendido', 'cancelado')) or
    (p_novo ->> 'estado' = 'negado' and coalesce(v_velho ->> 'estado', '') <> 'negado')
  ) then return 'Quem aprova ou nega o pedido é o oficial de dia.';
  end if;
  return null;
end $$;

-- Recebe [{"c": coleção, "id": código, "d": dados ou null}] e grava tudo, ou nada.
create function public.gar_gravar(p_itens jsonb) returns bigint[]
language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := public.gar_papel();
  v_item jsonb; v_colecao text; v_id text; v_dados jsonb; v_impede text; v_versao bigint; v_versoes bigint[] := '{}';
begin
  if v_papel is null then raise exception 'O seu acesso não foi liberado nesta garagem.' using errcode = '42501'; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 500 then
    raise exception 'Envie de 1 a 500 registros por vez.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('gar_gravar')); -- um por vez: assim a ordem das versões é a ordem em que valeram
  for v_item in select t.item from jsonb_array_elements(p_itens) with ordinality t (item, n) order by t.n loop
    v_colecao := v_item ->> 'c'; v_id := v_item ->> 'id'; v_dados := nullif(v_item -> 'd', 'null'::jsonb);
    v_impede := public.gar_impede(v_papel, v_colecao, v_id, v_dados);
    if v_impede is not null then raise exception '%', v_impede using errcode = '42501'; end if;
    insert into public.gar_registros as r (colecao, id, dados) values (v_colecao, v_id, v_dados)
    on conflict (colecao, id) do update set dados = excluded.dados
    returning r.versao into v_versao;
    v_versoes := v_versoes || v_versao;
  end loop;
  return v_versoes;
end $$;

-- ---------- reserva de alguns segundos: duas pessoas não mexem na mesma chave ----------
create table public.gar_reservas (
  chave text primary key check (length(chave) <= 200),
  dono  text not null check (length(dono) <= 80),
  ate   timestamptz not null
);
create function public.gar_reservar(p_chave text, p_dono text, p_ms integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if public.gar_papel() is null then raise exception 'O seu acesso não foi liberado nesta garagem.' using errcode = '42501'; end if;
  insert into public.gar_reservas as r (chave, dono, ate)
  values (p_chave, p_dono, clock_timestamp() + make_interval(secs => least(greatest(p_ms, 1000), 60000) / 1000.0))
  on conflict (chave) do update set dono = excluded.dono, ate = excluded.ate
    where r.ate < clock_timestamp() or r.dono = excluded.dono;
  return found;
end $$;

-- ---------- quem lê o quê (escrever, só pelas funções acima) ----------
alter table public.gar_membros   enable row level security;
alter table public.gar_registros enable row level security;
alter table public.gar_historico enable row level security;
alter table public.gar_reservas  enable row level security; -- sem política: só a função gar_reservar usa

create policy gar_membros_ve     on public.gar_membros for select to authenticated using ((select public.gar_papel()) = 'admin' or email = lower((select auth.jwt()) ->> 'email'));
create policy gar_membros_inclui on public.gar_membros for insert to authenticated with check ((select public.gar_papel()) = 'admin');
create policy gar_membros_muda   on public.gar_membros for update to authenticated using ((select public.gar_papel()) = 'admin') with check ((select public.gar_papel()) = 'admin');
create policy gar_membros_tira   on public.gar_membros for delete to authenticated using ((select public.gar_papel()) = 'admin');
create policy gar_registros_ve   on public.gar_registros for select to authenticated using ((select public.gar_papel()) is not null);
create policy gar_historico_ve   on public.gar_historico for select to authenticated using ((select public.gar_papel()) = 'admin');

revoke all on public.gar_membros, public.gar_registros, public.gar_historico, public.gar_reservas from public, anon, authenticated;
revoke all on sequence public.gar_versao from public, anon, authenticated;
grant select, delete, insert (email, nome, papel, celular), update (nome, papel, celular) on public.gar_membros to authenticated;
grant select on public.gar_registros, public.gar_historico to authenticated;
revoke all on function public.gar_papel(), public.gar_impede(text, text, text, jsonb), public.gar_gravar(jsonb), public.gar_reservar(text, text, integer), public.gar_carimba(), public.gar_anota(), public.gar_sempre_um_admin() from public, anon, authenticated;
grant execute on function public.gar_papel(), public.gar_gravar(jsonb), public.gar_reservar(text, text, integer) to authenticated;
-- a função gar-equipe usa a chave de serviço
grant select, insert, update, delete on public.gar_membros to service_role;

-- ---------- as telas abertas recebem as mudanças na hora ----------
alter publication supabase_realtime add table public.gar_registros;

-- ---------- primeiro administrador ----------
-- Troque pelo e-mail de quem vai administrar e rode uma vez:
-- insert into public.gar_membros (email, nome, papel) values ('voce@exemplo.com', 'Seu nome', 'admin');
