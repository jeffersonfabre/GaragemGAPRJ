/* Testa exemplo, banco (com um banco falso que imita o do artifact) e as operações da garagem. */
const test = require('node:test'), a = require('node:assert/strict');
const P = '../public/js/';
const R = require(P + 'regras.js'), Exemplo = require(P + 'exemplo.js'), B = require(P + 'dados.js'), Faz = require(P + 'acoes.js');
const dorme = ms => new Promise(r => setTimeout(r, ms));

/* banco falso: mesmas regras de caminho, documentos congelados, assinatura ao vivo e reserva */
function bancoFalso() {
  const docs = new Map(), subs = new Set(), res = new Map();
  const cong = o => { if (o && typeof o === 'object') { Object.values(o).forEach(cong); Object.freeze(o); } return o; };
  const seg = (p, par) => { const s = p.split('/'); if (s.some(x => !/^[A-Za-z0-9_\-.~:@+]+$/.test(x))) throw new TypeError('segmento ' + p); if ((s.length % 2 === 0) !== par) throw new TypeError('paridade ' + p); return p; };
  const snap = p => ({ id: p.split('/').pop(), exists: docs.has(p), data: () => docs.get(p), metadata: { fromCache: false, hasPendingWrites: false } });
  const avisa = () => { for (const s of subs) setTimeout(s, 0); };
  const doc = p => (seg(p, true), {
    id: p.split('/').pop(), path: p, get: async () => { await dorme(1); return snap(p); },
    set: async d => { await dorme(1); if (JSON.stringify(d).length > 256 * 1024) throw { code: 'invalid_argument' }; docs.set(p, cong(JSON.parse(JSON.stringify(d)))); avisa(); },
    delete: async () => { docs.delete(p); avisa(); },
    acquire: async ({ holder, ttlMs }) => { await dorme(1); const r = res.get(p); if (r && r.ate > Date.now() && r.holder !== holder) return { acquired: false }; res.set(p, { holder, ate: Date.now() + ttlMs }); return { acquired: true }; },
    onSnapshot: f => { const g = () => f(snap(p)); subs.add(g); setTimeout(g, 0); return () => subs.delete(g); }, _reserva: h => res.set(p, { holder: h, ate: Date.now() + 1500 })
  });
  const col = (p, o = {}) => (seg(p, false), {
    path: p, orderBy: (c, d) => col(p, { ...o, c, d }), limit: n => col(p, { ...o, n }),
    _l() { let l = [...docs.keys()].filter(k => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1).map(snap); if (o.c) l.sort((x, y) => (x.data()[o.c] < y.data()[o.c] ? -1 : 1) * (o.d === 'desc' ? -1 : 1)); return o.n ? l.slice(0, o.n) : l; },
    get() { return Promise.resolve({ docs: this._l(), size: this._l().length, metadata: { fromCache: false } }); },
    onSnapshot(f) { const g = () => f({ docs: this._l(), metadata: { fromCache: false } }); subs.add(g); setTimeout(g, 0); return () => subs.delete(g); }
  });
  return { doc, collection: col, docs };
}
const checaExemplo = (quando) => {
  const e = Exemplo.criar(quando), ag = R.iso(quando), vs = Object.values(e.vtr), movs = Object.values(e.mov).flatMap(o => Object.values(o));
  a.equal(vs.length, 40); a.equal(new Set(vs.map(v => v.reg)).size, 40); vs.forEach(v => a.ok(R.lerReg(v.reg), v.reg));
  a.equal(vs.filter(v => v.estado === 'baixada').length, 4); a.equal(vs.filter(v => v.mov).length, 9); a.equal(vs.filter(v => v.mov && v.mov.prev < ag).length, 2);
  a.equal(new Set(vs.filter(v => v.mov).map(v => v.mov.mot)).size, 9, 'cada motorista com uma viatura só');
  for (const m of movs) {
    const v = e.vtr[m.vtr], mo = e.mot[m.mot]; a.ok(R.cnhServe(mo.cat, v.cnh), m.reg + ' ' + mo.cat);
    a.ok(m.saida <= ag); if (m.retorno) { a.ok(m.retorno > m.saida); a.ok(m.retorno <= R.maisMin(ag, 1)); a.ok(m.kmR > m.kmS); }
    a.ok(!Number.isNaN(m.kmS));
  }
  for (const v of vs) { /* hodômetro contínuo e nenhuma viatura em dois lugares */
    const l = movs.filter(m => m.vtr === v.id).sort((x, y) => x.saida < y.saida ? -1 : 1);
    for (let i = 1; i < l.length; i++) { a.equal(l[i].kmS, l[i - 1].kmR, v.reg); a.ok(l[i].saida >= l[i - 1].retorno, v.reg + ' ' + l[i].saida + ' < ' + l[i - 1].retorno); }
    if (l.length) a.equal(l.at(-1).kmR ?? l.at(-1).kmS, v.km);
  }
  const porMot = {}; for (const m of movs) (porMot[m.mot] = porMot[m.mot] || []).push(m);
  for (const l of Object.values(porMot)) { l.sort((x, y) => x.saida < y.saida ? -1 : 1); for (let i = 1; i < l.length; i++) a.ok(l[i].saida >= (l[i - 1].retorno || '9'), 'motorista em duas viaturas: ' + l[i].motNome); }
  return e;
};
test('Exemplo coerente em vários dias e horas', () => {
  for (const q of ['2026-12-30T15:42', '2026-12-31T07:10', '2027-01-01T00:20', '2027-01-04T10:05', '2027-02-28T23:50', '2027-03-06T12:00', '2027-06-15T09:01']) checaExemplo(R.data(q));
});
test('Modo exemplo: saída, retorno, desfazer, avaria e multa', async () => {
  await B.abrir(); a.equal(B.modo, 'exemplo'); a.equal(B.motivo, 'sem-banco');
  const livre = B.todos('vtr').find(v => v.estado === 'ok' && !v.mov && v.cnh === 'B' && v.crlv > '2027-01-15'), ocup = new Set(B.todos('vtr').filter(v => v.mov).map(v => v.mov.mot));
  const m = B.todos('mot').find(x => !ocup.has(x.id) && x.guerra !== 'Paiva'), km = livre.km;
  const s = await Faz.saida({ vtr: livre.id, mot: m.id, dest: 'Correios', kmS: km + 7, cbS: 5, pb: [{ n: 'Limpeza', o: 'banco sujo' }] });
  a.equal(B.vtr[livre.id].mov.dest, 'Correios'); a.equal(s.mov.salto, 7); a.ok(B.todos('av').some(x => x.vtr === livre.id && x.desc === 'Limpeza: banco sujo'));
  await a.rejects(Faz.saida({ vtr: livre.id, mot: m.id, dest: 'x', kmS: km + 7, cbS: 5, pb: [] }), /já está na rua/);
  await a.rejects(Faz.retorno({ vtr: livre.id, kmR: km, cbR: 4, pb: [] }), /menor que o da saída/);
  const r = await Faz.retorno({ vtr: livre.id, kmR: km + 19, cbR: 4, pb: [] }); a.equal(B.vtr[livre.id].km, km + 19); a.equal(B.vtr[livre.id].mov, null); a.match(r.msg, /12 km/);
  await r.desfaz(); a.equal(B.vtr[livre.id].km, km + 7); a.ok(B.vtr[livre.id].mov); await s.desfaz(); a.equal(B.vtr[livre.id].km, km); a.equal(B.vtr[livre.id].mov, null); a.ok(!B.todos('av').some(x => x.desc === 'Limpeza: banco sujo'));
  const u = B.todos('mu').find(x => x.estado === 'identificar'); a.ok(R.quemEstava(B.dosMeses('mov', Object.keys(B.mov)), u.vtr, u.quando), 'a multa de exemplo tem de achar o condutor');
});
test('Banco de verdade: começa vazio, cadastra, grava, e a segunda aba vê', async () => {
  const banco = bancoFalso(); globalThis.claude = { use: async n => n === 'db' ? banco : null };
  B.modo = 'abrindo'; await B.abrir(); a.equal(B.modo, 'exemplo'); a.equal(B.motivo, 'vazio'); a.equal(banco.docs.size, 0, 'exemplo nunca vai para o banco');
  const cfg = JSON.parse(JSON.stringify(R.PADRAO)); let passos = 0;
  await B.comecar(Array.from({ length: 40 }, (_, i) => R.novaViatura({ reg: '19BP' + String(i + 1).padStart(3, '0') }, i + 1, cfg)), cfg, () => passos++);
  await dorme(40); a.equal(passos, 40); a.equal(B.modo, 'nuvem'); a.equal(B.todos('vtr').length, 40); a.equal(B.todos('mot').length, 0);
  await Faz.importa('mot', [{ posto: 'S2', guerra: 'Lima', cat: 'B', val: '2030-01-01', nome: '', bi: '' }]); await Faz.assume({ nome: '3S Lemos' }); await dorme(20);
  const v = B.todos('vtr').find(x => x.g === 1), m = B.todos('mot')[0];
  const s = await Faz.saida({ vtr: v.id, mot: m.id, dest: 'HFAG', kmS: 10, cbS: 8, pb: [] }); await dorme(20);
  a.ok(banco.docs.has('mov/' + s.mov.mes + '/itens/' + s.mov.id)); a.equal(banco.docs.get('viaturas/' + v.id).mov.dest, 'HFAG'); a.equal(B.mov[s.mov.mes][s.mov.id].despS, '3S Lemos');
  /* outra aba entregou a chave no meio-tempo: o cache local está velho, mas a leitura na hora pega */
  const v2 = B.todos('vtr').find(x => x.g === 2); banco.docs.set('viaturas/' + v2.id, { ...banco.docs.get('viaturas/' + v2.id), mov: { motNome: 'CB Outro', saida: '2026-12-30T10:00' } });
  await a.rejects(Faz.saida({ vtr: v2.id, mot: m.id, dest: 'x', kmS: 1, cbS: 8, pb: [] }), /CB Outro/);
  banco.doc('viaturas/' + v.id)._reserva('outra-aba'); const t0 = Date.now(); await Faz.retorno({ vtr: v.id, kmR: 40, cbR: 7, pb: [] }); a.ok(Date.now() - t0 > 600, 'esperou a outra aba soltar'); a.equal(banco.docs.get('viaturas/' + v.id).km, 40);
  /* oficina, combustível, pedido */
  await Faz.abastece({ vtr: v.id, km: 40, litros: 20, valor: 120, cheio: true }); await Faz.abastece({ vtr: v.id, km: 260, litros: 20, valor: 120, cheio: true }); await dorme(10);
  a.equal(Object.values(B.ab[R.iso(new Date()).slice(0, 7)]).find(x => x.km === 260).kml, 11);
  await Faz.baixa({ vtr: v.id, motivo: 'Freio' }); a.equal(B.vtr[v.id].estado, 'baixada'); await a.rejects(Faz.saida({ vtr: v.id, mot: m.id, dest: 'x', kmS: 260, cbS: 8, pb: [] }), /baixada/);
  await Faz.servico({ vtr: v.id, itens: ['Freios'], desc: 'Pastilhas trocadas', km: 262, valor: 300 }); const w = B.vtr[v.id]; a.equal(w.estado, 'ok'); a.equal(w.plano.find(p => p.n === 'Freios').uKm, 262); a.equal(B.todos('sv')[0].desc, 'Freio. Pastilhas trocadas'); a.equal(B.todos('sv').length, 1);
  const p1 = await Faz.pedido({ dest: 'Centro', ida: '2027-01-05T08:00', volta: '2027-01-05T12:00', pax: 2, sec: 'X', quem: 'Y', fin: '', carga: '' }), p2 = await Faz.pedido({ dest: 'Centro', ida: '2027-01-05T11:00', volta: '2027-01-05T13:00', pax: 2, sec: 'X', quem: 'Y', fin: '', carga: '' });
  const [q1, q2] = B.todos('ped').sort((x, y) => x.num < y.num ? -1 : 1); a.notEqual(q1.num, q2.num);
  await Faz.decide(q1.id, { estado: 'aprovado', vtr: v.id, mot: m.id }); await a.rejects(Faz.decide(q2.id, { estado: 'aprovado', vtr: v.id, mot: m.id }), /já está no pedido/);
  /* cópia, apagar tudo e restaurar */
  const c = JSON.parse(JSON.stringify(await B.copiaTudo())); const antes = banco.docs.size; await B.apagaTudo(); await dorme(40); a.equal(banco.docs.size, 0); a.equal(B.modo, 'exemplo'); a.equal(B.motivo, 'vazio');
  await B.restaura(c); await dorme(40); a.equal(B.modo, 'nuvem'); a.equal(banco.docs.size, antes); a.equal(B.vtr[v.id].km, 262);
  B.solta();
});
test('Erros do banco viram frase que se entende', async () => {
  const banco = bancoFalso(); const d0 = banco.doc; banco.doc = p => ({ ...d0(p), set: async () => { throw { code: 'quota_exceeded' }; } }); B.db = banco; B.modo = 'nuvem';
  await a.rejects(B.grava('av', { id: 'x1' }), /banco está cheio/); B.modo = 'exemplo';
});
