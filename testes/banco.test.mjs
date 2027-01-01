// Sobe um Postgres na memória (PGlite), aplica supabase/garagem.sql e confere quem pode o quê.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const q = (sql, p) => db.query(sql, p).then(r => r.rows);
const como = async (email, f) => {
  await db.exec(`begin; select set_config('request.jwt.claims', '${email ? JSON.stringify({ email, role: 'authenticated' }) : ''}', true); set local role ${email ? 'authenticated' : 'anon'};`);
  try { const r = await f(); await db.exec('commit'); return r; } catch (e) { await db.exec('rollback'); throw e; }
};
const lote = itens => q('select public.gar_gravar($1) v', [JSON.stringify(itens)]).then(r => r[0].v.map(Number));
const grava = (c, id, d) => lote([{ c, id, d }]);
const nega = (p, oque = /row-level security|permission denied|não foi liberado/) => assert.rejects(p, oque);
const [ADMIN, GRAD, OFIC, FORA] = ['admin@g.com', 'grad@g.com', 'ofic@g.com', 'cliente@loja.com'];

before(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    create publication supabase_realtime;`);
  await db.exec(readFileSync(new URL('../supabase/garagem.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into public.gar_membros (email, nome, papel) values ('${ADMIN}', 'Admin', 'admin'), ('${GRAD}', '3S Grad', 'graduado'), ('${OFIC}', '1T Ofic', 'oficial')`);
});

test('quem não está na lista não vê nem grava nada', async () => {
  await como(ADMIN, () => lote([{ c: 'viaturas', id: 'v1', d: { reg: '19BP001', g: 1 } }, { c: 'cfg', id: 'geral', d: { om: 'GAP-RJ' } }]));
  assert.equal((await como(FORA, () => q('select public.gar_papel() p')))[0].p, null);
  for (const t of ['gar_registros', 'gar_membros', 'gar_historico']) assert.deepEqual(await como(FORA, () => q(`select * from public.${t}`)), []);
  await nega(como(FORA, () => grava('viaturas', 'v9', { reg: 'X' })));
  await nega(como(FORA, () => q("select public.gar_reservar('x', 'y', 5000)")));
  await nega(como(FORA, () => q("insert into public.gar_membros (email, nome, papel) values ($1, 'eu', 'admin')", [FORA])));
  for (const s of ['select * from public.gar_registros', 'select * from public.gar_membros', 'select public.gar_papel()', "select public.gar_gravar('[]')", "select public.gar_reservar('a', 'b', 1000)", "select nextval('public.gar_versao')"]) await nega(como(null, () => q(s)));
});
test('ninguém escreve direto nas tabelas, só pela função', async () => {
  for (const quem of [ADMIN, GRAD]) {
    await nega(como(quem, () => q("insert into public.gar_registros (colecao, id, dados) values ('viaturas', 'z', '{}')")));
    await nega(como(quem, () => q("update public.gar_registros set dados = '{}'")));
    await nega(como(quem, () => q('delete from public.gar_registros')));
    await nega(como(quem, () => q('delete from public.gar_historico')));
    await nega(como(quem, () => q('select * from public.gar_reservas')));
  }
  await nega(como(ADMIN, () => q("insert into public.gar_membros (email, nome, user_id) values ('x@g.com', 'x', gen_random_uuid())")));
});
test('graduado e oficial veem a garagem, mas não a lista de acessos', async () => {
  for (const quem of [GRAD, OFIC]) {
    assert.equal((await como(quem, () => q('select * from public.gar_registros'))).length, 2);
    assert.deepEqual((await como(quem, () => q('select email from public.gar_membros'))).map(x => x.email), [quem], 'vê só a si mesmo');
    await nega(como(quem, () => q("insert into public.gar_membros (email, nome, papel) values ('amigo@g.com', 'Amigo', 'admin')")));
    assert.equal((await como(quem, () => q("update public.gar_membros set papel = 'admin' returning 1"))).length, 0, 'não se promove');
    assert.equal((await como(quem, () => q('delete from public.gar_membros returning 1'))).length, 0);
  }
});
test('pedido: graduado registra, só o oficial aprova ou nega', async () => {
  const p = estado => ({ num: '001/2026', dest: 'Centro', estado });
  await como(GRAD, () => grava('pedidos', 'p1', p('pendente')));
  for (const e of ['aprovado', 'negado']) await nega(como(GRAD, () => grava('pedidos', 'p1', p(e))), /oficial de dia/);
  await nega(como(GRAD, () => grava('pedidos', 'p2', p('aprovado'))), /oficial de dia/);
  await como(OFIC, () => grava('pedidos', 'p1', p('aprovado')));
  for (const e of ['atendido', 'aprovado', 'cancelado', 'aprovado']) await como(GRAD, () => grava('pedidos', 'p1', p(e)));
  await como(OFIC, () => grava('pedidos', 'p1', p('negado')));
  await nega(como(GRAD, () => grava('pedidos', 'p1', p('aprovado'))), /oficial de dia/);
  await como(GRAD, () => grava('pedidos', 'p1', null));
  await nega(como(GRAD, () => grava('pedidos', 'p1', p('aprovado'))), /oficial de dia/);
});
test('o banco carimba quem gravou, e só o administrador muda os ajustes', async () => {
  await como(GRAD, () => grava('viaturas', 'v1', { reg: '19BP001', g: 1, km: 5 }));
  assert.equal((await como(ADMIN, () => q("select atualizado_por p from public.gar_registros where id = 'v1'")))[0].p, GRAD);
  await como(ADMIN, () => grava('cfg', 'geral', { om: 'GAP-RJ', checklist: [{ n: 'Freios', c: 1 }], seq: {}, turno: null }));
  for (const quem of [GRAD, OFIC]) {
    await como(quem, () => grava('cfg', 'geral', { om: 'GAP-RJ', checklist: [{ n: 'Freios', c: 1 }], seq: { 2026: 4 }, turno: { nome: '3S A', oficial: '1T B' }, novidade: 1 }));
    await nega(como(quem, () => grava('cfg', 'geral', { om: 'GAP-RJ', checklist: [], seq: {}, turno: null, novidade: 1 })), /Só o administrador/);
    await nega(como(quem, () => grava('cfg', 'geral', { seq: {}, turno: null })), /Só o administrador/);
    await nega(como(quem, () => grava('cfg', 'geral', null)), /Só o administrador/);
    await nega(como(quem, () => grava('cfg', 'outra', { om: 'X' })), /Só o administrador/);
  }
});
test('grava tudo ou nada, na ordem, com versão crescente', async () => {
  const v = await como(GRAD, () => lote([{ c: 'viaturas', id: 'a1', d: { g: 1 } }, { c: 'viaturas', id: 'a2', d: { g: 2 } }]));
  assert.ok(v[1] > v[0]);
  await nega(como(GRAD, () => lote([{ c: 'viaturas', id: 'a3', d: { g: 3 } }, { c: 'inexistente', id: 'x', d: {} }])), /check/);
  assert.equal((await como(GRAD, () => q("select 1 from public.gar_registros where id = 'a3'"))).length, 0);
  const [n] = await como(GRAD, () => grava('viaturas', 'a1', null));
  const l = await como(OFIC, () => q('select id, dados, versao from public.gar_registros where versao > $1 order by versao', [v[1]]));
  assert.deepEqual(l.map(x => [x.id, x.dados, Number(x.versao)]), [['a1', null, n]], 'quem estava fora do ar vê o que foi apagado');
  for (const ruim of [{}, [], 'x', Array.from({ length: 501 }, () => ({ c: 'viaturas', id: 'q', d: {} }))]) await nega(como(GRAD, () => lote(ruim)), /1 a 500/);
});
test('a mesma viatura ou o mesmo motorista não sai duas vezes', async () => {
  const s = (vtr, mot, kmR = null) => ({ vtr, mot, kmS: 10, kmR });
  await como(GRAD, () => grava('mov/2026-12', 's1', s('v1', 'm1')));
  await nega(como(GRAD, () => grava('mov/2026-12', 's2', s('v1', 'm2'))), /gar_uma_saida_por_viatura/);
  await nega(como(GRAD, () => grava('mov/2027-01', 's3', s('v2', 'm1'))), /gar_uma_saida_por_motorista/);
  await como(GRAD, () => grava('mov/2026-12', 's1', s('v1', 'm1', 30)));
  await como(GRAD, () => grava('mov/2027-01', 's4', s('v1', 'm1')));
  await como(GRAD, () => grava('mov/2027-01', 's4', null));
  await como(GRAD, () => lote([{ c: 'mov/2027-01', id: 's5', d: s('v1', 'm1') }]));
  await como(GRAD, () => lote([{ c: 'mov/2027-01', id: 's5', d: s('v1', 'm1', 40) }, { c: 'mov/2027-01', id: 's6', d: s('v1', 'm1') }]));
});
test('histórico guarda tudo, com antes e depois, e marca o que é consequência da saída', async () => {
  const conta = () => como(ADMIN, () => q('select count(*)::int n from public.gar_historico')).then(r => r[0].n), antes = await conta();
  await como(GRAD, () => grava('viaturas', 'v1', { reg: '19BP001', g: 1, km: 99, mov: { id: 's6' }, cb: 3 }));
  await como(GRAD, () => grava('mov/2027-01', 's6', { vtr: 'v1', mot: 'm1', kmS: 10, kmR: 50 }));
  const novas = await como(ADMIN, () => q('select colecao, acao, rotina, depois from public.gar_historico order by id desc limit 2'));
  assert.equal(await conta(), antes + 2);
  assert.deepEqual(novas.map(x => [x.colecao, x.acao, x.rotina]), [['mov/2027-01', 'alterou', false], ['viaturas', 'alterou', true]]);
  await como(GRAD, () => grava('mov/2027-01', 's6', { vtr: 'v1', mot: 'm1', kmS: 10, kmR: 55 }));
  await como(ADMIN, () => grava('mov/2027-01', 's6', null));
  const h = await como(ADMIN, () => q('select quem, quem_nome, acao, antes, depois from public.gar_historico order by id desc limit 2'));
  assert.deepEqual(h.map(x => [x.quem, x.acao, x.antes.kmR]), [[ADMIN, 'apagou', 55], [GRAD, 'alterou', 50]]);
  assert.deepEqual([h[1].quem_nome, h[1].antes, h[1].depois, h[0].depois], ['3S Grad', { kmR: 50 }, { kmR: 55 }, null], 'na alteração, só o que mudou');
  await como(GRAD, () => grava('motoristas', 'm9', { posto: '3S', guerra: 'Lima', val: '' }));
  await como(GRAD, () => grava('motoristas', 'm9', { posto: '3S', guerra: 'Lima', val: '' }));
  const [c] = await como(ADMIN, () => q('select acao, nome, antes from public.gar_historico order by id desc limit 1'));
  assert.deepEqual([c.acao, c.nome, c.antes, await conta()], ['criou', '3S Lima', null, antes + 5], 'gravar igual não anota');
  assert.deepEqual(await como(GRAD, () => q('select * from public.gar_historico')), [], 'só o administrador lê');
});
test('reserva: só um por vez, renova a própria e vence sozinha', async () => {
  const r = (dono, ms = 1000) => como(GRAD, () => q('select public.gar_reservar($1, $2, $3) ok', ['viaturas/v1', dono, ms])).then(x => x[0].ok);
  assert.equal(await r('aba1'), true); assert.equal(await r('aba2'), false); assert.equal(await r('aba1'), true);
  await new Promise(ok => setTimeout(ok, 1100)); assert.equal(await r('aba2'), true);
});
test('administrador cuida dos acessos, e a garagem não fica sem um', async () => {
  await como(ADMIN, () => q("insert into public.gar_membros (email, nome) values ('novo@g.com', 'Novo')"));
  assert.equal((await como(ADMIN, () => q('select * from public.gar_membros'))).length, 4);
  assert.equal((await como('Novo@G.com', () => q('select public.gar_papel() p')))[0].p, 'graduado');
  await nega(como(ADMIN, () => q('delete from public.gar_membros where email = $1', [ADMIN])), /pelo menos um administrador/);
  await nega(como(ADMIN, () => q("update public.gar_membros set papel = 'oficial' where email = $1", [ADMIN])), /pelo menos um administrador/);
  await como(ADMIN, () => q("delete from public.gar_membros where email = 'novo@g.com'"));
  assert.equal((await como('novo@g.com', () => q('select public.gar_papel() p')))[0].p, null, 'quem sai perde o acesso na hora');
  await nega(como(ADMIN, () => q("insert into public.gar_membros (email, nome) values ('Maiuscula@G.com', 'M')")), /check/);
  await db.exec("insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000001', '3s.a@garagemgaprj.invalid'); set role service_role; insert into public.gar_membros (email, nome, user_id) values ('3s.a@garagemgaprj.invalid', '3S A', '00000000-0000-4000-8000-000000000001'); reset role; delete from auth.users");
  assert.equal((await como('3s.a@garagemgaprj.invalid', () => q('select public.gar_papel() p')))[0].p, null, 'conta apagada leva o acesso junto');
});
test('histórico dos acessos: quem mudou, sem senha, e ninguém falsifica nem apaga', async () => {
  const ult = n => como(ADMIN, () => q('select quem, acao, registro, antes, depois from public.gar_historico order by id desc limit ' + n));
  await como(ADMIN, () => q("update public.gar_membros set papel = 'graduado' where email = $1", [OFIC]));
  await como(ADMIN, () => q("update public.gar_membros set papel = 'oficial' where email = $1", [OFIC]));
  assert.deepEqual((await ult(1))[0], { quem: ADMIN, acao: 'alterou', registro: OFIC, antes: { papel: 'graduado' }, depois: { papel: 'oficial' } });
  const serv = async f => { await db.exec(`begin; select set_config('request.headers', '{"x-gar-quem":"${ADMIN}"}', true), set_config('request.jwt.claims', '{"role":"service_role"}', true); set local role service_role`); await f(); await db.exec('commit'); };
  await serv(() => q("insert into public.gar_membros (email, nome) values ('s@g.com', 'S')")); await serv(() => q("select public.gar_anota_senha('s@g.com')")); await serv(() => q("delete from public.gar_membros where email = 's@g.com'"));
  assert.deepEqual((await ult(3)).map(x => [x.quem, x.acao, x.registro]), [[ADMIN, 'apagou', 's@g.com'], [ADMIN, 'criou_senha', 's@g.com'], [ADMIN, 'criou', 's@g.com']]);
  await como(GRAD, async () => { await q(`select set_config('request.headers', '{"x-gar-quem":"${ADMIN}"}', true)`); await q('select public.gar_anota_senha($1)', [ADMIN]); });
  assert.deepEqual((await ult(1)).map(x => [x.quem, x.acao, x.registro]), [[GRAD, 'trocou_senha', GRAD]], 'só anota sobre si mesmo');
  await nega(como(FORA, () => q('select public.gar_anota_senha()')));
  for (const s of ['delete from public.gar_historico', "update public.gar_historico set quem = 'x'", "insert into public.gar_historico (acao, colecao, registro) values ('a', 'b', 'c')", "select public.gar_escreve_historico('a', 'b', 'c', 'd', null, '{}')", 'truncate public.gar_historico']) await nega(como(ADMIN, () => q(s)));
});
test('recusa coleção, código e formato fora do padrão', async () => {
  for (const [c, id, d] of [['outra', 'a', {}], ['mov/2026-13', 'a', {}], ['viaturas', 'a b', {}], ['viaturas', '../x', {}], ['viaturas', 'l', []], ['viaturas', 'g', { x: 'a'.repeat(200001) }]]) await nega(como(ADMIN, () => grava(c, id, d)), /check/);
  await nega(como(ADMIN, () => lote([{ id: 'a', d: {} }])), /null value/);
});
