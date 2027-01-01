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

-- ---------- histórico: quem mudou o quê, quando, com o valor de antes e o de depois ----------
-- Só os gatilhos abaixo escrevem aqui. Ninguém altera nem apaga pelo site, nem o administrador. Senha nunca entra.
create table public.gar_historico (
  id        bigint generated always as identity primary key,
  quando    timestamptz not null default clock_timestamp(),
  quem      text,                          -- com que conta
  quem_nome text,                          -- o nome que a pessoa tinha no dia
  acao      text not null,                 -- criou, alterou, apagou, criou_senha, trocou_senha
  colecao   text not null,
  registro  text not null,
  nome      text,                          -- como a pessoa reconhece o registro: 19BP001, Pedido 004/2027
  antes     jsonb,                         -- na alteração, só os campos que mudaram
  depois    jsonb,
  rotina    boolean not null default false -- consequência de outra anotação: a viatura que sai muda junto com a saída
);
create index gar_historico_quem on public.gar_historico (quem, id desc);
create index gar_historico_quando on public.gar_historico (quando desc);

-- De dois registros, só os campos diferentes: {"antes": ..., "depois": ...}
create function public.gar_diferenca(p_antes jsonb, p_depois jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'antes',  coalesce((select jsonb_object_agg(k, v) from jsonb_each(p_antes) x (k, v) where v is distinct from p_depois -> k), '{}'),
    'depois', coalesce((select jsonb_object_agg(k, v) from jsonb_each(p_depois) x (k, v) where v is distinct from p_antes -> k), '{}'))
$$;
create function public.gar_escreve_historico(p_quem text, p_colecao text, p_registro text, p_nome text, p_antes jsonb, p_depois jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_dif jsonb; v_chaves text[]; v_acao text := case when p_antes is null then 'criou' when p_depois is null then 'apagou' else 'alterou' end;
begin
  if p_antes is not distinct from p_depois then return; end if;
  if v_acao = 'alterou' then
    v_dif := public.gar_diferenca(p_antes, p_depois); p_antes := v_dif -> 'antes'; p_depois := v_dif -> 'depois';
    select array_agg(k) into v_chaves from jsonb_object_keys(p_antes || p_depois) k;
  end if;
  insert into public.gar_historico (quem, quem_nome, acao, colecao, registro, nome, antes, depois, rotina)
  values (p_quem, (select m.nome from public.gar_membros m where m.email = p_quem), v_acao, p_colecao, p_registro, p_nome, p_antes, p_depois,
    coalesce((p_colecao = 'viaturas' and 'mov' = any (v_chaves) and v_chaves <@ array['mov', 'km', 'cb']) or (p_colecao = 'cfg' and v_chaves <@ array['seq']), false));
end $$;

create function public.gar_anota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_antes jsonb := case when tg_op = 'UPDATE' then old.dados end; d jsonb := coalesce(new.dados, v_antes);
begin
  perform public.gar_escreve_historico(new.atualizado_por, new.colecao, new.id,
    coalesce(d ->> 'reg', 'Pedido ' || (d ->> 'num'), nullif(concat_ws(' ', nullif(d ->> 'posto', ''), d ->> 'guerra'), ''), d ->> 'nome'), v_antes, new.dados);
  return null;
end $$;
create trigger gar_anota after insert or update on public.gar_registros
  for each row execute function public.gar_anota();

-- Quem está pedindo. A função gar-equipe usa a chave de serviço e diz em nome de quem; de qualquer outro, vale a própria sessão.
create function public.gar_quem() returns text
language sql stable set search_path = '' as $$
  select lower(case when current_setting('role', true) = 'service_role'
    then nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-gar-quem' else auth.jwt() ->> 'email' end)
$$;
create function public.gar_anota_acesso() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_antes jsonb; v_depois jsonb;
begin
  if tg_op <> 'INSERT' then v_antes := jsonb_build_object('email', old.email, 'nome', old.nome, 'papel', old.papel, 'cel', old.celular); end if;
  if tg_op <> 'DELETE' then v_depois := jsonb_build_object('email', new.email, 'nome', new.nome, 'papel', new.papel, 'cel', new.celular); end if;
  perform public.gar_escreve_historico(public.gar_quem(), 'acessos', coalesce(v_depois, v_antes) ->> 'email', coalesce(v_depois, v_antes) ->> 'nome', v_antes, v_depois);
  return null;
end $$;
create trigger gar_anota_acesso after insert or update or delete on public.gar_membros
  for each row execute function public.gar_anota_acesso();

-- Anota que houve senha nova, sem a senha. Pelo site, a pessoa só anota sobre si mesma.
create function public.gar_anota_senha(p_email text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_quem text := public.gar_quem(); v_servico boolean := current_setting('role', true) = 'service_role'; v_alvo text := case when v_servico then p_email else v_quem end;
begin
  if not v_servico and public.gar_papel() is null then raise exception 'O seu acesso não foi liberado nesta garagem.' using errcode = '42501'; end if;
  insert into public.gar_historico (quem, quem_nome, acao, colecao, registro, nome)
  values (v_quem, (select m.nome from public.gar_membros m where m.email = v_quem), case when v_servico then 'criou_senha' else 'trocou_senha' end, 'acessos', v_alvo, (select m.nome from public.gar_membros m where m.email = v_alvo));
end $$;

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
revoke all on function public.gar_papel(), public.gar_impede(text, text, text, jsonb), public.gar_gravar(jsonb), public.gar_reservar(text, text, integer), public.gar_carimba(), public.gar_anota(), public.gar_sempre_um_admin(), public.gar_diferenca(jsonb, jsonb), public.gar_escreve_historico(text, text, text, text, jsonb, jsonb), public.gar_quem(), public.gar_anota_acesso(), public.gar_anota_senha(text) from public, anon, authenticated;
grant execute on function public.gar_papel(), public.gar_gravar(jsonb), public.gar_reservar(text, text, integer) to authenticated;
grant execute on function public.gar_anota_senha(text) to authenticated, service_role;
-- a função gar-equipe usa a chave de serviço
grant select, insert, update, delete on public.gar_membros to service_role;

-- ---------- as telas abertas recebem as mudanças na hora ----------
alter publication supabase_realtime add table public.gar_registros;

-- ---------- primeiro administrador ----------
-- Troque pelo e-mail de quem vai administrar e rode uma vez:
-- insert into public.gar_membros (email, nome, papel) values ('voce@exemplo.com', 'Seu nome', 'admin');
