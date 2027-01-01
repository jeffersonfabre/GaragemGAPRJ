const test = require('node:test'), a = require('node:assert/strict');
const R = require('../public/js/regras.js');
const cfg = R.PADRAO, agora = '2026-12-30T15:42', hoje = '2026-12-30';
const vtr = (x = {}) => ({ id: 'v1', g: 1, reg: '19BP901', km: 45210, estado: 'ok', cnh: 'B', tipo: 'P-2', lot: 5, tanq: 50, ref: 11, crlv: '2027-05-01', plano: [], mov: null, ...x });
const mot = (x = {}) => ({ id: 'm1', posto: 'S2', guerra: 'Moura', cat: 'B', val: '2028-01-01', cred: true, ativo: true, ...x });
const sai = x => R.conferirSaida({ vtr: vtr(), mot: mot(), agora, kmS: 45210, combS: 6, problemas: [], avarias: [], emUso: {}, cfg, ...x });

test('REG FAB: exemplo da própria norma e os que não valem', () => {
  a.deepEqual(R.lerReg('10DC003', 2026), { reg: '10DC003', ano: 2010, comb: 'Diesel', grupo: 'C', ordem: 3 });
  a.equal(R.lerReg('12bp-150', 2026).comb, 'Flex');
  a.equal(R.lerReg('98CP010', 2026).ano, 1998);
  a.equal(R.lerReg('ABC1D23', 2026), null);
  a.equal(R.lerReg('19XP001', 2026), null);
});
test('CNH: hierarquia das categorias', () => {
  a.ok(R.cnhServe('D', 'B')); a.ok(R.cnhServe('AD', 'C')); a.ok(R.cnhServe('E', 'D')); a.ok(R.cnhServe('AB', 'A'));
  a.ok(!R.cnhServe('B', 'D')); a.ok(!R.cnhServe('B', 'A')); a.ok(!R.cnhServe('A', 'B')); a.ok(!R.cnhServe('', 'B')); a.ok(!R.cnhServe('C', 'D'));
});
test('Saída limpa passa sem trava nem alerta', () => { const r = sai(); a.equal(r.trava.length, 0); a.equal(r.alerta.length, 0); a.ok(r.libera); });
test('Saída travada: na rua, baixada, CNH vencida, categoria, sem credencial, motorista ocupado', () => {
  a.ok(!sai({ vtr: vtr({ mov: { motNome: 'CB Lima', saida: '2026-12-30T13:00' } }) }).libera);
  a.ok(!sai({ vtr: vtr({ estado: 'baixada' }) }).libera);
  a.ok(!sai({ mot: mot({ val: '2026-12-29' }) }).libera);
  a.ok(sai({ mot: mot({ val: '2026-12-30' }) }).libera, 'vence hoje ainda dirige');
  a.ok(!sai({ mot: mot({ val: '' }) }).libera);
  a.ok(!sai({ vtr: vtr({ cnh: 'D' }) }).libera);
  a.ok(!sai({ mot: mot({ cred: false }) }).libera);
  a.ok(!sai({ emUso: { m1: { reg: '20BP902' } } }).libera);
  a.ok(!sai({ kmS: 45209 }).libera);
  a.ok(!sai({ problemas: [{ n: 'Freios', c: 1 }] }).libera);
  a.ok(sai({ problemas: [{ n: 'Limpeza' }] }).libera);
});
test('Licenciamento vencido pede autorização por escrito, não trava de vez', () => {
  const r = sai({ vtr: vtr({ crlv: '2026-12-18' }) }); a.ok(r.libera); a.ok(r.pedeAutorizacao);
});
test('Km rodado sem saída registrada é apontado', () => {
  const r = sai({ kmS: 45256 }); a.ok(r.libera); a.equal(r.alerta.find(x => x.salto).salto, 46);
});
test('Retorno: km, horário e velocidade impossível', () => {
  const m = { kmS: 1000, saida: '2026-12-30T13:00' };
  a.equal(R.conferirRetorno(m, 1032, agora).rodou, 32); a.equal(R.conferirRetorno(m, 1032, agora).alerta.length, 0);
  a.equal(R.conferirRetorno(m, 990, agora).trava.length, 1);
  a.equal(R.conferirRetorno(m, 1032, '2026-12-30T12:00').trava.length, 1);
  a.equal(R.conferirRetorno(m, 10032, agora).alerta.length, 1);
  a.equal(R.conferirRetorno(m, 1000, agora).alerta.length, 1);
});
test('Revisão: vence por km ou por data, o que vier primeiro', () => {
  const it = { n: 'Óleo', km: 10000, dias: 365, uKm: 35000, uData: '2026-06-30' };
  a.deepEqual([R.statusItem(it, 45210, hoje, cfg).nivel, R.statusItem(it, 45210, hoje, cfg).texto], [3, 'Vencida há 210 km']);
  a.equal(R.statusItem(it, 44800, hoje, cfg).nivel, 2);
  a.equal(R.statusItem(it, 44100, hoje, cfg).nivel, 1);
  a.equal(R.statusItem(it, 40000, hoje, cfg).nivel, 0);
  const porData = R.statusItem({ ...it, uData: '2025-12-20' }, 36000, hoje, cfg);
  a.deepEqual([porData.nivel, porData.texto], [3, 'Vencida há 10 dias']);
  a.equal(R.statusItem({ n: 'x', km: 10000, dias: 0, uKm: null, uData: '' }, 5, hoje, cfg).nivel, -1);
  a.equal(R.statusItem({ n: 'Lavagem', km: 0, dias: 15, uData: '2026-12-25' }, 5, hoje, cfg).nivel, 0);
});
test('Consumo: só de tanque cheio a tanque cheio, somando parciais', () => {
  let r = R.consumo(null, { km: 1000, litros: 40, valor: 240, cheio: true }, vtr({ km: 900 })); a.equal(r.kml, null); a.deepEqual(r.cheio, { km: 1000, l: 0 });
  r = R.consumo(r.cheio, { km: 1200, litros: 10, valor: 60, cheio: false }, vtr({ km: 1000 })); a.equal(r.kml, null); a.deepEqual(r.cheio, { km: 1000, l: 10 });
  r = R.consumo(r.cheio, { km: 1440, litros: 30, valor: 180, cheio: true }, vtr({ km: 1200 })); a.equal(r.kml, 11); a.equal(r.alerta.length, 0);
  a.ok(R.consumo({ km: 1000, l: 0 }, { km: 1200, litros: 40, valor: 240, cheio: true }, vtr({ km: 1000 })).alerta[0].includes('abaixo do esperado'));
  a.ok(R.consumo(null, { km: 1000, litros: 70, valor: 420, cheio: true }, vtr({ km: 900 })).alerta[0].includes('não cabem'));
});
test('Multa: acha quem estava com a viatura', () => {
  const ms = [{ id: 1, vtr: 'v1', saida: '2026-12-10T08:00', retorno: '2026-12-10T11:00' }, { id: 2, vtr: 'v1', saida: '2026-12-10T13:00' }, { id: 3, vtr: 'v2', saida: '2026-12-10T08:00' }];
  a.equal(R.quemEstava(ms, 'v1', '2026-12-10T09:30').id, 1); a.equal(R.quemEstava(ms, 'v1', '2026-12-10T12:00'), null); a.equal(R.quemEstava(ms, 'v1', '2026-12-10T15:00').id, 2);
});
test('Mapa mensal: conta feita à mão', () => {
  const m = R.mapaMensal({
    viaturas: [vtr(), vtr({ id: 'v2' })], mes: '2026-11', agora,
    movs: [{ vtr: 'v1', saida: '2026-11-03T08:00', kmS: 100, kmR: 220 }, { vtr: 'v1', saida: '2026-11-05T08:00', kmS: 220, kmR: 300 }, { vtr: 'v1', saida: '2026-10-31T08:00', kmS: 0, kmR: 99 }, { vtr: 'v2', saida: '2026-11-30T20:00', kmS: 10 }],
    abast: [{ vtr: 'v1', data: '2026-11-06T10:00', litros: 20, valor: 124 }], servicos: [
      { vtr: 'v1', aberta: '2026-11-10T09:00', fechada: '2026-11-10T15:00', valor: 76, baixa: false },
      { vtr: 'v2', aberta: '2026-10-20T00:00', fechada: '2026-11-07T00:00', valor: 500, baixa: true }]
  });
  const [l1, l2] = m.linhas;
  a.deepEqual([l1.missoes, l1.km, l1.litros, l1.kml, l1.gTotal, l1.rkm, l1.disp], [2, 200, 20, 10, 200, 1, 1]);
  a.deepEqual([l2.missoes, l2.km, l2.gMan, l2.rkm, l2.kml], [1, 0, 500, null, null]);
  a.equal(l2.disp.toFixed(4), (1 - 6 / 30).toFixed(4)); a.equal(m.tot.gTotal, 700); a.equal(m.tot.rkm, 3.5); a.equal(m.tot.disp.toFixed(2), '0.90');
});
test('Mapa do mês corrente conta a disponibilidade só até agora', () => {
  const m = R.mapaMensal({ viaturas: [vtr()], movs: [], abast: [], mes: '2026-12', agora: '2026-12-11T00:00', servicos: [{ vtr: 'v1', aberta: '2026-12-06T00:00', baixa: true }] });
  a.equal(m.linhas[0].disp, .5);
});
test('Sugestão: cabe todo mundo, está livre e rodou menos', () => {
  const p = { id: 'p1', pax: 3, ida: '2026-12-31T08:00', volta: '2026-12-31T12:00' };
  const vs = [vtr({ id: 'a', g: 1 }), vtr({ id: 'b', g: 2 }), vtr({ id: 'c', g: 3, lot: 46, tipo: 'P-6' }), vtr({ id: 'd', g: 4, estado: 'baixada' }), vtr({ id: 'e', g: 5 }), vtr({ id: 'f', g: 6, lot: 2 }), vtr({ id: 'h', g: 7, crlv: '2026-12-01' })];
  const s = R.sugerir({ viaturas: vs, pedido: p, pedidos: [{ id: 'x', estado: 'aprovado', vtr: 'e', ida: '2026-12-31T11:00', volta: '2026-12-31T14:00' }], kmMes: { a: 500, b: 80 }, hoje });
  a.deepEqual(s.map(x => x.v.id), ['b', 'a', 'c']);
  const amb = [vtr({ id: 'amb', tipo: 'E-1' }), vtr({ id: 'bau', tipo: 'C-5', lot: 3 }), vtr({ id: 'moto', tipo: 'P-8', lot: 2, cnh: 'A' }), vtr({ id: 'carro' })];
  a.deepEqual(R.sugerir({ viaturas: amb, pedido: { ...p, pax: 1 }, pedidos: [], kmMes: { carro: 900 }, hoje }).map(x => [x.v.id, x.serve]), [['carro', true], ['amb', false], ['bau', false], ['moto', false]], 'gente não vai de baú nem de ambulância');
  a.ok(R.sugerir({ viaturas: amb, pedido: { ...p, pax: 0 }, pedidos: [], kmMes: {}, hoje }).find(x => x.v.id === 'moto').serve);
  a.deepEqual(R.sugerir({ viaturas: [vtr({ id: 'a' }), vtr({ id: 'k', tipo: 'C-4', lot: 2 }), vtr({ id: 'w', tipo: 'C-2', lot: 3 })], pedido: { ...p, pax: 1, carga: 'caixas' }, pedidos: [], kmMes: { k: 999 }, hoje }).map(x => [x.v.id, x.serve]), [['k', true], ['w', true], ['a', false]]);
});
test('Planilha com cabeçalho, com ponto no milhar e data brasileira', () => {
  const r = R.casarColunas(R.lerTexto('REG FAB\tPlaca\tMarca/Modelo\tKm\tLicenciamento\tCódigo\n19BP901\tXYZ-0A01\tFiat Cronos\t45.210\t30/09/2027\tP2\n10DC003\t\tCaminhão\t120500\t31/02/2027\tC-1'), 'vtr');
  a.equal(r.linhas.length, 2); a.deepEqual([r.linhas[0].placa, r.linhas[0].km, r.linhas[0].crlv, r.linhas[0].tipo, r.linhas[0].ano, r.linhas[0].comb], ['XYZ0A01', 45210, '2027-09-30', 'P-2', 2019, 'Flex']);
  a.deepEqual([r.linhas[1].km, r.linhas[1].crlv, r.linhas[1].comb], [120500, '', 'Diesel']);
});
test('Planilha sem cabeçalho e motoristas', () => {
  const r = R.casarColunas(R.lerTexto('19BP901;Cronos;XYZ0A01;45210\n20BP902;Onix;XYZ0A02;30100'), 'vtr');
  a.deepEqual([r.linhas[1].reg, r.linhas[1].modelo, r.linhas[1].placa, r.linhas[1].km], ['20BP902', 'Onix', 'XYZ0A02', 30100]);
  const m = R.casarColunas(R.lerTexto('Posto/Graduação,Nome de guerra,Categoria,Validade CNH\nS2,Moura,AB,10/05/2028\nCB,Lima,D,'), 'mot');
  a.deepEqual([m.linhas[0].posto, m.linhas[0].guerra, m.linhas[0].cat, m.linhas[0].val], ['S2', 'Moura', 'AB', '2028-05-10']); a.equal(m.avisos.length, 1);
});
test('Números brasileiros', () => { a.equal(R.lerNum('45.210'), 45210); a.equal(R.lerNum('45.210,50'), 45210.5); a.equal(R.lerNum('38,5 L'), 38.5); a.equal(R.lerNum('1.234.567'), 1234567); a.equal(R.lerNum('38.5'), 38.5); a.equal(R.lerNum(''), null); });
test('Hora digitada', () => {
  for (const [t, v] of [['1907', '19:07'], ['19:07', '19:07'], ['19h07', '19:07'], ['730', '07:30'], ['7:30', '07:30'], ['0000', '00:00'], ['2400', ''], ['1275', ''], ['12:3', ''], ['19', ''], ['', '']]) a.equal(R.lerHora(t), v, t);
  a.equal(R.lerHora('19', true), '19:00'); a.equal(R.lerHora('25', true), ''); a.equal(R.lerHora('', true), '');
  for (const [t, v] of [['19', '19'], ['190', '19:0'], ['1907', '19:07'], ['730', '7:30'], ['7:300', '7:300'], ['12:30', '12:30']]) a.equal(R.poeDoisPontos(t), v, t);
});

test('celular: aceita como a pessoa escreve e guarda só DDD e número', () => {
  for (const t of ['(21) 98765-4321', '21987654321', '+55 21 98765-4321', '021 98765 4321', 21987654321]) a.equal(R.lerCel(t), '21987654321');
  for (const t of ['', null, '98765-4321', '(21) 3456-7890', '219876543210']) a.equal(R.lerCel(t), '');
  a.equal(R.cel('21987654321'), '(21) 98765-4321');
  const r = R.casarColunas(R.lerTexto('Posto;Nome de guerra;Categoria;Validade;Celular\nS2;Moura;B;10/05/2028;(21) 98765-4321\nCB;Lima;D;10/05/2028;3456'), 'mot');
  a.deepEqual(r.linhas.map(x => x.cel), ['21987654321', '']); a.match(r.avisos.join(), /celular 3456/); a.ok(!('celRuim' in r.linhas[1]));
});
