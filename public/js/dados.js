/* Banco da garagem (window.B).
   Dois modos: "exemplo" (só na memória, nada é salvo) e "nuvem" (banco compartilhado, com todas as telas abertas acompanhando).
   No site, o banco é o Supabase (nuvem.js). Na página do Claude, é o banco da própria página. Os dois têm doc() e collection().
   Saídas e abastecimentos ficam separados por mês para o banco não ficar pesado com os anos. */
(function (fora) {
'use strict';
const R = fora.R || require('./regras.js');
const Exemplo = fora.Exemplo || (typeof require !== 'undefined' ? require('./exemplo.js') : null);

const COL = { cfg: 'cfg', vtr: 'viaturas', mot: 'motoristas', ped: 'pedidos', av: 'avarias', sv: 'servicos', mu: 'multas', tu: 'turnos' };
const MENSAL = { mov: 1, ab: 1 };
const pasta = (c, mes) => MENSAL[c] ? c + '/' + mes + '/itens' : COL[c];
const copia = o => JSON.parse(JSON.stringify(o));
const dorme = ms => new Promise(ok => setTimeout(ok, ms));
const euAqui = 'aba-' + Math.random().toString(36).slice(2, 10);

const B = {
  modo: 'abrindo', motivo: '', leitura: false, admin: true, eu: null, atrasado: false, db: null,
  cfg: copia(R.PADRAO), vtr: {}, mot: {}, ped: {}, av: {}, sv: {}, mu: {}, tu: {}, mov: {}, ab: {},
  ouvintes: new Set(), fins: [], meses: new Set(), lote: null, vez: Promise.resolve(),
  todos(c) { return Object.values(B[c]); },
  dosMeses(c, meses) { return meses.flatMap(m => Object.values(B[c][m] || {})); },
  avisa() { if (B._ag) return; B._ag = true; Promise.resolve().then(() => { B._ag = false; for (const f of B.ouvintes) f(); }); },

  /* ---------- abrir ---------- */
  async abrir(agora) {
    B.agoraFixo = agora || null;
    const usa = fora.claude && fora.claude.use;
    if (!usa) return B.exemplo('sem-banco');
    const espera = Promise.resolve().then(() => fora.claude.use('db')).catch(() => null);
    fora.claude.use('user').then(async u => { const p = u ? await u.can('data.write') : null; if (p === false) { B.leitura = true; B.avisa(); } }).catch(() => {});
    const r = await Promise.race([espera, dorme(7000).then(() => 'tarde')]);
    if (r === 'tarde') { B.exemplo('sem-conexao'); espera.then(db => db && B.ligar(db)); return; }
    return r ? B.ligar(r) : B.exemplo('sem-banco');
  },
  ligar(db) {
    B.db = db;
    return new Promise(ok => {
      const t = setTimeout(() => { if (B.modo === 'abrindo') B.exemplo('sem-conexao'); ok(); }, 10000);
      db.doc('cfg/geral').onSnapshot(s => {
        if (s.exists) {
          clearTimeout(t);
          B.cfg = { ...copia(R.PADRAO), ...copia(s.data()) };
          if (B.modo !== 'nuvem') B.assina();
          B.avisa(); ok();
        } else if (!s.metadata.fromCache) { /* confirmado: ainda não há garagem cadastrada */
          clearTimeout(t); B.solta();
          if (B.modo === 'exemplo') { B.motivo = 'vazio'; B.avisa(); } else B.exemplo('vazio'); /* não apaga o teste que a pessoa está fazendo */
          ok();
        }
      }, () => { clearTimeout(t); if (B.modo !== 'nuvem') B.exemplo('sem-conexao'); else { B.atrasado = true; B.avisa(); } ok(); });
    });
  },
  exemplo(motivo) {
    Object.assign(B, Exemplo.criar(B.agoraFixo || new Date()));
    B.modo = 'exemplo'; B.motivo = motivo; B.avisa();
  },
  assina() {
    for (const c in COL) if (c !== 'cfg') B[c] = {};
    B.mov = {}; B.ab = {}; B.meses.clear(); B.modo = 'nuvem'; B.motivo = '';
    ['vtr', 'mot', 'ped', 'av', 'sv', 'mu', 'tu'].forEach(c => B.liga(c));
    B.acompanhados().forEach(B.ligaMes);
  },
  liga(c, mes) {
    let q = B.db.collection(pasta(c, mes));
    if (c === 'tu') q = q.orderBy('ate', 'desc').limit(60);
    else if (c !== 'vtr' && c !== 'mot') q = q.limit(1000);
    B.fins.push(q.onSnapshot(s => {
      const o = {}; for (const d of s.docs) o[d.id] = d.data();
      if (mes) B[c][mes] = copia(o); else B[c] = copia(o);
      if (!s.metadata.fromCache) B.atrasado = false;
      B.avisa();
    }, () => { B.atrasado = true; B.avisa(); }));
  },
  /* o que as telas usam: no site, tudo isto é lido antes de mostrar o quadro */
  colecoes: () => [...Object.values(COL), ...B.acompanhados().flatMap(m => ['mov/' + m, 'ab/' + m])],
  acompanhados() { const m = R.iso(new Date()).slice(0, 7); return [R.mesMais(m, -1), m]; },
  ligaMes(m) { if (B.meses.has(m)) return; B.meses.add(m); B.liga('mov', m); B.liga('ab', m); },
  /* página aberta na virada do mês: passa a acompanhar o mês novo */
  confereMes() { if (B.modo === 'nuvem') B.acompanhados().forEach(B.ligaMes); },
  solta() { B.fins.forEach(f => f()); B.fins = []; B.meses.clear(); },

  /* ---------- ler e gravar ---------- */
  async le(c, id, mes) {
    if (B.modo !== 'nuvem') { const o = MENSAL[c] ? (B[c][mes] || {})[id] : c === 'cfg' ? B.cfg : B[c][id]; return o ? copia(o) : null; }
    const s = await tenta(() => B.db.doc(pasta(c, mes) + '/' + id).get());
    return s.exists ? copia(s.data()) : null;
  },
  async grava(c, doc, mes) {
    const limpo = copia(doc);
    await manda(pasta(c, mes) + '/' + (c === 'cfg' ? 'geral' : doc.id), limpo, () => {
      if (c === 'cfg') B.cfg = limpo;
      else if (MENSAL[c]) (B[c][mes] = B[c][mes] || {})[doc.id] = limpo;
      else B[c][doc.id] = limpo;
    });
  },
  async apaga(c, id, mes) {
    await manda(pasta(c, mes) + '/' + id, null, () => { if (!MENSAL[c]) delete B[c][id]; else if (B[c][mes]) delete B[c][mes][id]; });
  },
  /* tudo o que f gravar vale junto: ou entra tudo no banco, ou não entra nada (se o banco souber gravar em lote) */
  junto(f) {
    if (B.modo !== 'nuvem' || !B.db.lote) return Promise.resolve().then(f);
    const agora = B.vez.then(async () => {
      const l = B.lote = []; let r;
      try { r = await f(); } finally { B.lote = null; }
      if (l.length) { await poe(l.map(x => [x.p, x.d])); l.forEach(x => x.local()); B.avisa(); }
      return r;
    });
    B.vez = agora.catch(() => {});
    return agora;
  },
  /* reserva o registro por alguns segundos: impede que duas pessoas entreguem a mesma chave */
  async trava(c, id) {
    if (B.modo !== 'nuvem') return true;
    for (const espera of [900, 1400, 1700, 1700, 0]) { /* somadas, passam dos 5 s da reserva: quem chega depois lê o que o outro gravou */
      const r = await tenta(() => B.db.doc(pasta(c) + '/' + id).acquire({ holder: euAqui, ttlMs: 5000 }));
      if (r.acquired) return true;
      await dorme(espera);
    }
    return false;
  },
  async carrega(mes) {
    if (B.mov[mes] && B.ab[mes]) return;
    if (B.modo !== 'nuvem') { B.mov[mes] = B.mov[mes] || {}; B.ab[mes] = B.ab[mes] || {}; return; }
    for (const c of ['mov', 'ab']) if (!B[c][mes]) {
      const s = await tenta(() => B.db.collection(pasta(c, mes)).limit(1000).get());
      B[c][mes] = Object.fromEntries(s.docs.map(d => [d.id, copia(d.data())]));
    }
    B.avisa();
  },

  /* ---------- começar de verdade, cópia de segurança e limpeza ---------- */
  async comecar(viaturas, cfg, passo) {
    if (!B.db) throw new Error('Sem ligação com o banco. Entre com a sua conta e tente de novo.');
    if (viaturas.length) await poe(viaturas.map(v => ['viaturas/' + v.id, copia(v)]), passo);
    await poe([['cfg/geral', copia(cfg)]]); /* por último: só agora a garagem passa a existir */
  },
  async copiaTudo() {
    const o = { feito: R.iso(new Date()), cfg: B.cfg, mov: {}, ab: {} };
    for (const c in COL) if (c !== 'cfg') o[c] = B[c];
    let mes = R.iso(new Date()).slice(0, 7), vazios = 0;
    while (vazios < 6) { await B.carrega(mes); const n = Object.keys(B.mov[mes]).length + Object.keys(B.ab[mes]).length; if (n) { o.mov[mes] = B.mov[mes]; o.ab[mes] = B.ab[mes]; vazios = 0; } else vazios++; mes = R.mesMais(mes, -1); }
    return o;
  },
  async restaura(o, passo) {
    if (!o || !o.cfg || !o.vtr) throw new Error('Este arquivo não é uma cópia da garagem.');
    if (!B.db) throw new Error('Sem ligação com o banco.');
    const l = [];
    for (const c in COL) if (c !== 'cfg') for (const d of Object.values(o[c] || {})) l.push([COL[c] + '/' + d.id, d]);
    for (const c of ['mov', 'ab']) for (const m in o[c] || {}) for (const d of Object.values(o[c][m])) l.push([pasta(c, m) + '/' + d.id, d]);
    if (l.length) await poe(l, passo);
    await poe([['cfg/geral', o.cfg]]);
  },
  async apagaTudo(passo) {
    const o = await B.copiaTudo(), l = [];
    for (const c in COL) if (c !== 'cfg') for (const id in o[c]) l.push([COL[c] + '/' + id, null]);
    for (const c of ['mov', 'ab']) for (const m in o[c]) for (const id in o[c][m]) l.push([pasta(c, m) + '/' + id, null]);
    if (l.length) await poe(l, passo);
    await poe([['cfg/geral', null]]);
  }
};
async function tenta(f) {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) {
      const c = e && e.code;
      if ((c === 'unavailable' && i < 1) || (c === 'resource_exhausted' && i < 4)) { await dorme(400 * 2 ** i + Math.random() * 400); continue; }
      throw new Error((e && e.dito) || {
        quota_exceeded: 'O banco está cheio. Faça uma cópia em Ajustes e apague o que for antigo.', invalid_argument: 'Você está só com permissão de leitura nesta página.',
        resource_exhausted: 'Muita coisa ao mesmo tempo. Espere alguns segundos e tente de novo.',
        ja_na_rua: 'Esta viatura ou este motorista já está em outra saída aberta. Confira o quadro.', sem_permissao: 'O seu acesso não permite gravar isto.',
        sessao: 'A sua entrada venceu. Entre de novo.', recusado: 'O banco recusou este registro. Confira os campos e tente de novo.'
      }[c] || 'Não consegui falar com o banco. Confira a internet e tente de novo.');
    }
  }
}
/* grava ou apaga (doc nulo) um registro: na hora, ou no fim, se estiver dentro de B.junto */
async function manda(p, d, local) {
  if (B.lote) { B.lote.push({ p, d, local }); return; }
  if (B.modo === 'nuvem') await poe([[p, d]]);
  local(); B.avisa();
}
async function poe(l, passo) {
  const db = B.db, fim = l.length; let i = 0, feitos = 0;
  if (db.lote) { for (; i < fim; i += 200) { const parte = l.slice(i, i + 200); await tenta(() => db.lote(parte)); if (passo) passo(Math.min(i + 200, fim), fim); } return; }
  await Promise.all(Array.from({ length: Math.min(4, fim) }, async () => { while (i < fim) { const [p, d] = l[i++]; await tenta(() => d ? db.doc(p).set(d) : db.doc(p).delete()); feitos++; if (passo) passo(feitos, fim); } }));
}
if (typeof module !== 'undefined' && module.exports) module.exports = B; else fora.B = B;
})(typeof window !== 'undefined' ? window : globalThis);
