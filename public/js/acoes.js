/* O que se faz na garagem (window.Faz). Cada função confere, grava e devolve { msg, desfaz }. */
(function (fora) {
'use strict';
const R = fora.R || require('./regras.js'), B = fora.B || require('./dados.js');
const agora = () => R.iso(new Date());
/* Quem fica no registro. Conta de função ("Oficial de dia") não diz quem é a pessoa: aí vale o nome posto no serviço. */
const turno = () => B.cfg.turno || {}, pessoa = () => B.eu && !/^(oficial|graduado)( de dia)?$/i.test(B.eu.nome) ? B.eu.nome : '';
const quem = () => (B.eu && B.eu.papel !== 'graduado' && pessoa()) || turno().nome || pessoa() || 'Graduado de dia';
const quemDecide = () => pessoa() || turno().oficial || (B.eu && B.eu.nome) || quem();
const erro = t => { throw new Error(t); };

async function pega(id) {
  if (!await B.trava('vtr', id)) erro('Outra pessoa está mexendo nesta viatura agora. Tente de novo em alguns segundos.');
  return await B.le('vtr', id) || erro('Esta viatura não existe mais no cadastro.');
}
/* a vistoria como foi feita: a lista pode mudar depois nos Ajustes, e a ficha antiga não pode mudar junto */
const cfgVistoria = pb => B.cfg.checklist.map(x => { const p = (pb || []).find(y => y.n === x.n); return p ? { n: x.n, pb: true, o: p.o || '' } : { n: x.n }; });
async function anotaAvarias(v, lista) {
  const ids = [];
  for (const p of lista || []) {
    const d = { id: R.uid('d'), vtr: v.id, reg: v.reg, desc: p.o ? p.n + ': ' + p.o : p.n, data: agora(), quem: quem(), aberta: true, fim: null };
    await B.grava('av', d); ids.push(d.id);
  }
  return ids;
}
const apagaAvarias = async ids => { for (const id of ids) await B.apaga('av', id); };

const Faz = {
  /* ---------- chave ---------- */
  async saida(d) {
    const v = await pega(d.vtr), m = B.mot[d.mot] || erro('Escolha o motorista.');
    const saida = d.saida || agora(), emUso = {};
    for (const x of B.todos('vtr')) if (x.mov && x.id !== v.id) emUso[x.mov.mot] = x;
    const c = R.conferirSaida({ vtr: v, mot: m, agora: saida, kmS: d.kmS, combS: d.cbS, problemas: d.pb, avarias: [], emUso, cfg: B.cfg });
    if (!c.libera) erro(c.trava.find(t => !t.contorna).t);
    if (c.pedeAutorizacao && !(d.lib && d.lib.quem && d.lib.motivo)) erro('Informe quem autorizou e o motivo.');
    if (d.prev && d.prev <= saida) erro('A previsão de volta precisa ser depois da saída.');
    const mov = {
      id: R.uid('s'), mes: saida.slice(0, 7), vtr: v.id, reg: v.reg, mot: m.id, motNome: R.nomeMot(m), dest: d.dest, miss: d.miss || '', sec: d.sec || '', aut: d.aut || '', pax: d.pax || 0, paxN: d.paxN || '',
      saida, prev: d.prev || R.maisMin(saida, 120), kmS: d.kmS, cbS: d.cbS, ckPb: (d.pb || []).map(p => p.n), ck: cfgVistoria(d.pb), obsS: d.obs || '', lib: c.pedeAutorizacao ? { ...d.lib, t: c.trava.map(t => t.t).join(' ') } : null,
      despS: quem(), salto: Math.max(0, d.kmS - v.km), retorno: null, kmR: null, cbR: null, obsR: '', despR: '', ped: d.ped || null, corr: []
    };
    const novo = { ...v, km: d.kmS, cb: d.cbS, mov: { id: mov.id, mes: mov.mes, mot: m.id, motNome: mov.motNome, dest: mov.dest, miss: mov.miss, sec: mov.sec, saida, prev: mov.prev, kmS: d.kmS } };
    await B.grava('mov', mov, mov.mes);
    try { await B.grava('vtr', novo); } catch (e) { await B.apaga('mov', mov.id, mov.mes).catch(() => {}); throw e; }
    const avs = await anotaAvarias(v, d.pb), ped = d.ped && B.ped[d.ped] ? { ...B.ped[d.ped] } : null;
    if (ped) await B.grava('ped', { ...ped, estado: 'atendido', mov: mov.id });
    return {
      msg: v.reg + ' saiu com ' + mov.motNome + '.', mov, desfaz: async () => {
        const a = await pega(v.id); if (!a.mov || a.mov.id !== mov.id) erro('Esta saída já mudou. Não dá mais para desfazer.');
        await B.grava('vtr', v); await B.apaga('mov', mov.id, mov.mes); await apagaAvarias(avs); if (ped) await B.grava('ped', ped);
      }
    };
  },
  async retorno(d) {
    const v = await pega(d.vtr); if (!v.mov) erro(v.reg + ' já está na garagem.');
    const mov = await B.le('mov', v.mov.id, v.mov.mes) || { ...v.mov, vtr: v.id, reg: v.reg, corr: [] }, chegou = d.retorno || agora();
    const c = R.conferirRetorno(mov, d.kmR, chegou); if (c.trava.length) erro(c.trava[0].t);
    const fim = { ...mov, retorno: chegou, kmR: d.kmR, cbR: d.cbR, obsR: d.obs || '', despR: quem() };
    await B.grava('mov', fim, fim.mes);
    await B.grava('vtr', { ...v, km: Math.max(d.kmR, v.km), cb: d.cbR, mov: null });
    const avs = await anotaAvarias(v, d.pb);
    return {
      msg: v.reg + ' voltou: ' + R.num(c.rodou) + ' km em ' + R.duracao(c.min) + '.', desfaz: async () => {
        const a = await pega(v.id); if (a.mov) erro(v.reg + ' já saiu de novo. Não dá mais para desfazer.');
        await B.grava('vtr', v); await B.grava('mov', mov, mov.mes); await apagaAvarias(avs);
      }
    };
  },
  async corrige(id, mes, d) {
    const mov = await B.le('mov', id, mes) || erro('Saída não encontrada.'), v = await pega(mov.vtr);
    if (!(d.kmR >= d.kmS)) erro('O hodômetro da chegada não pode ser menor que o da saída.');
    if (d.retorno < d.saida) erro('A chegada não pode ser antes da saída.');
    if (!d.motivo) erro('Escreva o motivo da correção.');
    const de = `${R.num(mov.kmS)} a ${R.num(mov.kmR)} km, ${R.dBR(mov.saida)} ${R.hora(mov.saida)} a ${R.hora(mov.retorno)}`;
    await B.grava('mov', { ...mov, kmS: d.kmS, kmR: d.kmR, saida: d.saida, retorno: d.retorno, corr: [...(mov.corr || []), { t: agora(), quem: quem(), de, motivo: d.motivo }] }, mes);
    if (v.km === mov.kmR && !v.mov) await B.grava('vtr', { ...v, km: d.kmR });
    return { msg: 'Saída corrigida. O registro antigo ficou anotado.', desfaz: async () => { await B.grava('mov', mov, mes); await B.grava('vtr', v); } };
  },

  /* ---------- combustível ---------- */
  async abastece(d) {
    const v = await pega(d.vtr);
    if (!(d.litros > 0)) erro('Informe os litros.');
    if (!(d.km > 0)) erro('Informe o hodômetro.');
    const quandoA = d.data || agora(), m = B.mot[d.mot], c = R.consumo(v.cheio, d, v), atrasado = v.cheio && d.km < v.cheio.km;
    const ab = { id: R.uid('a'), mes: quandoA.slice(0, 7), vtr: v.id, reg: v.reg, mot: d.mot || null, motNome: m ? R.nomeMot(m) : '', data: quandoA, km: d.km, litros: d.litros, valor: d.valor || 0, cheio: !!d.cheio, posto: d.posto || '', kml: atrasado ? null : c.kml, alerta: c.alerta, por: quem() };
    await B.grava('ab', ab, ab.mes);
    await B.grava('vtr', { ...v, km: Math.max(v.km, d.km), cheio: atrasado ? v.cheio : c.cheio, cb: d.cheio ? 8 : v.cb });
    return { msg: 'Abastecimento anotado' + (ab.kml ? ': ' + R.num(ab.kml, 1) + ' km/L.' : '.'), alerta: c.alerta, desfaz: async () => { await B.apaga('ab', ab.id, ab.mes); await B.grava('vtr', v); } };
  },

  /* ---------- oficina ---------- */
  async baixa(d) {
    const v = await pega(d.vtr);
    if (v.mov) erro('Registre o retorno da ' + v.reg + ' antes de baixar.');
    if (v.estado === 'baixada') erro(v.reg + ' já está baixada.');
    if (!d.motivo) erro('Escreva o motivo.');
    const os = { id: R.uid('o'), vtr: v.id, reg: v.reg, tipo: 'corretiva', desc: d.motivo, itens: [], oficina: d.oficina || '', aberta: agora(), prev: d.prev || '', fechada: null, km: v.km, valor: 0, baixa: true, por: quem() };
    await B.grava('sv', os);
    await B.grava('vtr', { ...v, estado: 'baixada', baixa: { os: os.id, desde: os.aberta, motivo: d.motivo, oficina: os.oficina, prev: os.prev } });
    return { msg: v.reg + ' baixada.', desfaz: async () => { await B.apaga('sv', os.id); await B.grava('vtr', v); } };
  },
  /* serve para liberar a viatura baixada e para anotar um serviço rápido, sem baixa */
  async servico(d) {
    const v = await pega(d.vtr), baixada = v.estado === 'baixada', fim = d.data || agora();
    const antes = baixada ? B.sv[v.baixa.os] || null : null;
    if (!d.itens.length && !d.desc && !antes) erro('Marque uma revisão ou descreva o serviço.');
    if (antes && fim < antes.aberta) erro('A data não pode ser antes da baixa.');
    const base = antes || { id: R.uid('o'), vtr: v.id, reg: v.reg, aberta: fim, prev: '', baixa: false, desc: '' };
    const os = { ...base, tipo: d.itens.length && !baixada ? 'preventiva' : 'corretiva', itens: d.itens, desc: [baixada ? base.desc : '', d.desc].filter(Boolean).join('. '), oficina: d.oficina || base.oficina || '', fechada: fim, km: d.km || v.km, valor: d.valor || 0, por: quem() };
    const plano = v.plano.map(p => d.itens.includes(p.n) ? { ...p, uKm: p.km ? os.km : null, uData: p.dias ? fim.slice(0, 10) : '' } : p);
    const avs = (d.avs || []).map(id => B.av[id]).filter(Boolean);
    await B.grava('sv', os);
    await B.grava('vtr', { ...v, plano, km: Math.max(v.km, os.km), estado: 'ok', baixa: null });
    for (const a of avs) await B.grava('av', { ...a, aberta: false, fim, os: os.id });
    return {
      msg: baixada ? v.reg + ' liberada.' : 'Serviço anotado na ' + v.reg + '.', desfaz: async () => {
        await B.grava('vtr', v); if (antes) await B.grava('sv', antes); else await B.apaga('sv', os.id); for (const a of avs) await B.grava('av', a);
      }
    };
  },
  async avaria(d) {
    const v = B.vtr[d.vtr]; if (!d.desc) erro('Descreva a avaria.');
    const ids = await anotaAvarias(v, [{ n: d.desc }]);
    return { msg: 'Avaria anotada na ' + v.reg + '.', desfaz: () => apagaAvarias(ids) };
  },
  async resolveAvaria(id) {
    const a = { ...B.av[id] };
    await B.grava('av', { ...a, aberta: false, fim: agora() });
    return { msg: 'Avaria resolvida.', desfaz: () => B.grava('av', a) };
  },

  /* ---------- pedidos ---------- */
  async pedido(d) {
    if (!d.dest) erro('Informe o destino.');
    if (!d.ida || !d.volta) erro('Informe o dia e a hora da ida e da volta.');
    if (d.volta <= d.ida) erro('A volta precisa ser depois da ida.');
    const velho = d.id ? { ...B.ped[d.id] } : null;
    if (velho) { await B.grava('ped', { ...velho, ...d }); return { msg: 'Pedido ' + velho.num + ' alterado.', desfaz: () => B.grava('ped', velho) }; }
    if (!await B.trava('cfg', 'geral')) erro('Outro pedido está sendo gravado agora. Tente de novo.');
    const ano = agora().slice(0, 4), n = ((B.cfg.seq || {})[ano] || 0) + 1;
    await B.grava('cfg', { ...B.cfg, seq: { ...B.cfg.seq, [ano]: n } });
    const p = { ...d, id: R.uid('p'), num: String(n).padStart(3, '0') + '/' + ano, estado: 'pendente', vtr: null, mot: null, motivo: '', decidiu: '', em: agora(), mov: null };
    await B.grava('ped', p);
    return { msg: 'Pedido ' + p.num + ' registrado.', desfaz: () => B.apaga('ped', p.id) };
  },
  async decide(id, d) {
    const p = { ...B.ped[id] };
    if (d.estado === 'aprovado' && (!d.vtr || !d.mot)) erro('Escolha a viatura e o motorista.');
    if (d.estado === 'aprovado') {
      const outro = B.todos('ped').find(x => x.id !== id && x.estado === 'aprovado' && (x.vtr === d.vtr || x.mot === d.mot) && R.cruza(x.ida, x.volta, p.ida, p.volta));
      if (outro) erro((outro.vtr === d.vtr ? 'A viatura' : 'O motorista') + ' já está no pedido ' + outro.num + ' nesse horário.');
    }
    await B.grava('ped', { ...p, estado: d.estado, vtr: d.vtr || null, mot: d.mot || null, motivo: d.motivo || '', decidiu: quemDecide() });
    return { msg: 'Pedido ' + p.num + { aprovado: ' aprovado.', negado: ' negado.', cancelado: ' cancelado.', pendente: ' voltou para análise.' }[d.estado], desfaz: () => B.grava('ped', p) };
  },

  /* ---------- cadastros ---------- */
  async guardaVtr(d) {
    const velho = d.id && B.vtr[d.id] ? await pega(d.id) : null;
    if (!d.reg) erro('Informe o REG FAB.');
    const igual = B.todos('vtr').find(x => x.id !== d.id && x.estado !== 'inativa' && (x.reg === d.reg || (d.placa && x.placa === d.placa)));
    if (igual) erro('A vaga ' + igual.g + ' já tem ' + (igual.reg === d.reg ? 'o registro ' + d.reg : 'a placa ' + d.placa) + '.');
    if (B.todos('vtr').some(x => x.id !== d.id && x.estado !== 'inativa' && x.g === d.g)) erro('A vaga ' + d.g + ' está ocupada.');
    const v = velho ? { ...velho, ...d } : { ...R.novaViatura(d, d.g, B.cfg), ...(d.plano ? { plano: d.plano } : {}) };
    await B.grava('vtr', v);
    return { msg: v.reg + (velho ? ' atualizada.' : ' na vaga ' + v.g + '.'), id: v.id, desfaz: () => velho ? B.grava('vtr', velho) : B.apaga('vtr', v.id) };
  },
  async retiraVtr(id) {
    const v = await pega(id); if (v.mov) erro('Registre o retorno antes de retirar a viatura.');
    await B.grava('vtr', { ...v, estado: 'inativa', baixa: null });
    return { msg: v.reg + ' saiu da carga. O histórico continua guardado.', desfaz: () => B.grava('vtr', v) };
  },
  async guardaMot(d) {
    if (!d.guerra) erro('Informe o nome de guerra.');
    const velho = d.id && B.mot[d.id] ? { ...B.mot[d.id] } : null, m = velho ? { ...velho, ...d } : { ativo: true, ...d, id: R.uid('m') };
    await B.grava('mot', m);
    return { msg: R.nomeMot(m) + (velho ? ' atualizado.' : ' cadastrado.'), desfaz: () => velho ? B.grava('mot', velho) : B.apaga('mot', m.id) };
  },
  async importa(qual, linhas, passo) {
    if (qual === 'mot') { let i = 0; for (const l of linhas) { await B.grava('mot', { ...l, id: R.uid('m'), cred: true, ativo: true }); passo && passo(++i, linhas.length); } return { msg: linhas.length + ' motoristas cadastrados.' }; }
    const usados = new Set(B.todos('vtr').filter(v => v.estado !== 'inativa').map(v => v.g)); let i = 0;
    for (const l of linhas) { await B.grava('vtr', R.novaViatura(l, vagaLivre(usados, l.g), B.cfg)); passo && passo(++i, linhas.length); }
    return { msg: linhas.length + ' viaturas cadastradas.' };
  },

  /* ---------- multas ---------- */
  async multa(d) {
    if (!d.vtr || !d.quando) erro('Informe a viatura, o dia e a hora da infração.');
    const velho = d.id && B.mu[d.id] ? { ...B.mu[d.id] } : null, v = B.vtr[d.vtr], m = B.mot[d.mot];
    const u = { ...(velho || { id: R.uid('u') }), ...d, id: velho ? velho.id : R.uid('u'), reg: v.reg, motNome: m ? R.nomeMot(m) : '' };
    if (!m && u.estado !== 'paga' && u.estado !== 'cancelada') u.estado = 'identificar'; else if (m && u.estado === 'identificar') u.estado = 'apurando';
    await B.grava('mu', u);
    return { msg: 'Multa ' + (velho ? 'atualizada.' : 'registrada.'), desfaz: () => velho ? B.grava('mu', velho) : B.apaga('mu', u.id) };
  },

  /* ---------- quem está de serviço ---------- */
  async assume(d) {
    if (!d.nome) erro('Informe o graduado de dia.');
    const antes = { ...B.cfg }, t = antes.turno, ate = agora(), oficial = d.oficial || ''; let reg = null;
    if (t && t.nome === d.nome) { await B.grava('cfg', { ...antes, turno: { ...t, oficial } }); return { msg: oficial ? 'Oficial de dia: ' + oficial + '.' : 'Serviço atualizado.', desfaz: () => B.grava('cfg', antes) }; }
    if (t) {
      const ms = [...new Set([t.desde.slice(0, 7), ate.slice(0, 7)])]; for (const m of ms) await B.carrega(m);
      const l = B.dosMeses('mov', ms), vs = B.todos('vtr');
      reg = {
        id: R.uid('t'), nome: t.nome, oficial: t.oficial || '', de: t.desde, ate, obs: d.obs || '', para: d.nome, saidas: l.filter(x => x.saida >= t.desde && x.saida < ate).length, retornos: l.filter(x => x.retorno && x.retorno >= t.desde && x.retorno < ate).length,
        rua: vs.filter(v => v.mov).map(v => ({ reg: v.reg, mot: v.mov.motNome, dest: v.mov.dest, prev: v.mov.prev })), baixadas: vs.filter(v => v.estado === 'baixada').map(v => ({ reg: v.reg, motivo: v.baixa.motivo }))
      };
      await B.grava('tu', reg);
    }
    await B.grava('cfg', { ...antes, turno: { nome: d.nome, oficial, desde: ate } });
    return { msg: d.nome + ' assumiu o serviço.', turno: reg, desfaz: async () => { await B.grava('cfg', antes); if (reg) await B.apaga('tu', reg.id); } };
  },
  async ajustes(d) { const a = { ...B.cfg }; await B.grava('cfg', { ...a, ...d }); return { msg: 'Ajustes guardados.', desfaz: () => B.grava('cfg', a) }; }
};
function vagaLivre(usados, pedido) {
  let g = pedido > 0 && !usados.has(pedido) ? pedido : 1;
  while (usados.has(g)) g++;
  usados.add(g);
  return g;
}
/* tudo o que uma ação grava entra junto no banco, ou não entra nada. O desfazer também */
for (const n of Object.keys(Faz)) {
  const f = Faz[n];
  Faz[n] = async (...a) => {
    const r = await B.junto(() => f(...a));
    if (r && r.desfaz) { const volta = r.desfaz; r.desfaz = () => B.junto(volta); }
    return r;
  };
}
Faz.vagaLivre = vagaLivre; Faz.quem = quem;
if (typeof module !== 'undefined' && module.exports) module.exports = Faz; else fora.Faz = Faz;
})(typeof window !== 'undefined' ? window : globalThis);
