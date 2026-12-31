/* Dados de exemplo: 40 viaturas fictícias, criadas na hora para mostrar o sistema em uso.
   Nunca vão para o banco. Os registros usam ordem 901 a 940 e placas XYZ para não parecerem viatura de verdade. */
(function (fora) {
'use strict';
const R = fora.R || require('./regras.js');

const FROTA = [
  ['P-1', 'Toyota', 'Corolla', 22, 'B'], ['P-2', 'Chevrolet', 'Onix', 21, 'B'], ['P-2', 'Chevrolet', 'Onix', 21, 'B'], ['P-2', 'Fiat', 'Cronos', 22, 'B'],
  ['P-2', 'Fiat', 'Cronos', 22, 'B'], ['P-2', 'Renault', 'Logan', 19, 'B'], ['P-2', 'Renault', 'Logan', 19, 'B'], ['P-2', 'Volkswagen', 'Voyage', 18, 'B'],
  ['P-2', 'Volkswagen', 'Voyage', 18, 'B'], ['P-2', 'Nissan', 'Versa', 23, 'B'], ['P-3', 'Chevrolet', 'Spin', 20, 'B'], ['P-3', 'Chevrolet', 'Spin', 20, 'B'],
  ['P-3', 'Volkswagen', 'Kombi', 13, 'B'], ['P-14', 'Renault', 'Master', 19, 'D'], ['P-14', 'Renault', 'Master', 21, 'D'], ['P-14', 'Mercedes-Benz', 'Sprinter', 20, 'D'],
  ['P-14', 'Mercedes-Benz', 'Sprinter', 22, 'D'], ['P-14', 'Fiat', 'Ducato', 18, 'D'], ['P-5', 'Marcopolo', 'Volare', 17, 'D'], ['P-5', 'Marcopolo', 'Volare', 19, 'D'],
  ['P-5', 'Iveco', 'CityClass', 15, 'D'], ['P-6', 'Mercedes-Benz', 'OF-1721', 16, 'D'], ['P-6', 'Mercedes-Benz', 'OF-1724', 21, 'D'], ['P-11', 'Mitsubishi', 'L200', 18, 'D'],
  ['P-11', 'Mitsubishi', 'L200', 21, 'D'], ['P-11', 'Chevrolet', 'S10', 20, 'D'], ['P-11', 'Chevrolet', 'S10', 22, 'D'], ['P-11', 'Ford', 'Ranger', 19, 'D'],
  ['C-6', 'Fiat', 'Strada', 21, 'B'], ['C-6', 'Volkswagen', 'Saveiro', 17, 'B'], ['C-4', 'Fiat', 'Fiorino', 19, 'B'], ['C-4', 'Fiat', 'Fiorino', 22, 'B'],
  ['C-4', 'Renault', 'Kangoo', 16, 'B'], ['C-1', 'Volkswagen', 'Delivery', 18, 'D'], ['C-1', 'Iveco', 'Daily', 20, 'D'], ['C-5', 'Volkswagen', 'Baú 11.180', 19, 'D'],
  ['C-2', 'Mercedes-Benz', 'Atego', 15, 'D'], ['P-8', 'Honda', 'CG 160', 21, 'B'], ['P-8', 'Honda', 'CG 160', 21, 'B'], ['E-1', 'Fiat', 'Ambulância', 20, 'D']
];
const GENTE = [
  ['S2', 'Moura', 'Lucas Moura Teles', 'B'], ['S2', 'Farias', 'Igor Farias Pontes', 'AB'], ['S1', 'Ribeiro', 'Caio Ribeiro Lobo', 'B'], ['S1', 'Queiroz', 'Davi Queiroz Neri', 'AB'],
  ['CB', 'Nogueira', 'Renan Nogueira Sá', 'D'], ['CB', 'Sampaio', 'Vitor Sampaio Reis', 'AD'], ['CB', 'Teixeira', 'Bruno Teixeira Paz', 'D'], ['3S', 'Paiva', 'Marcelo Paiva Dorta', 'D'],
  ['3S', 'Caldas', 'Hugo Caldas Rios', 'E'], ['2S', 'Arruda', 'Fábio Arruda Leme', 'E'], ['CB', 'Barreto', 'Nilo Barreto Cruz', 'D'], ['S2', 'Pacheco', 'Ruan Pacheco Dias', 'B'],
  ['S2', 'Damasceno', 'Joel Damasceno Lira', 'B'], ['S1', 'Falcão', 'Otávio Falcão Brito', 'D'], ['S1', 'Brandão', 'Túlio Brandão Vaz', 'AD'], ['CB', 'Meireles', 'Sérgio Meireles Luz', 'D'],
  ['CB', 'Assunção', 'Edson Assunção Melo', 'C'], ['3S', 'Rangel', 'Paulo Rangel Couto', 'D'], ['S2', 'Xavier', 'Alan Xavier Prado', 'AB'], ['S1', 'Coelho', 'Diego Coelho Mota', 'D'],
  ['CB', 'Valença', 'Ivan Valença Porto', 'D'], ['S2', 'Siqueira', 'Yuri Siqueira Gama', 'B']
];
const LUGAR = [['HFAG (Galeão)', 9, 90], ['LAQFA', 11, 70], ['PAME-RJ (Caju)', 22, 110], ['Campo dos Afonsos', 62, 200], ['Aeroporto Santos Dumont', 44, 140], ['Aeroporto do Galeão', 14, 75],
  ['Centro do Rio', 40, 170], ['Santa Cruz', 118, 270], ['Correios', 7, 40], ['DETRAN', 28, 130], ['Hospital Central (Rio Comprido)', 36, 160], ['Oficina contratada', 16, 55]];
const MISSAO = ['Entrega de documentos', 'Transporte de militares', 'Busca de material', 'Reunião de contrato', 'Fiscalização de contrato', 'Consulta médica', 'Apoio a evento', 'Buscar passageiro'];
const SECAO = ['Licitações', 'Contratos', 'Almoxarifado', 'Finanças', 'Comando', 'Protocolo', 'Informática', 'Pessoal'];
const USO = { 'P-1': 2, 'P-2': 5, 'P-3': 3, 'P-14': 3, 'P-5': 1.2, 'P-6': .5, 'P-11': 3, 'C-6': 2, 'C-4': 2.5, 'C-1': 1, 'C-5': .8, 'C-2': .4, 'P-8': 2, 'E-1': .8 };
const PRECO = { Flex: 6.18, Diesel: 6.05 };

function criar(quando) {
  const agora = R.iso(quando), hoje = agora.slice(0, 10), minAgora = quando.getHours() * 60 + quando.getMinutes();
  let s = [...hoje].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const al = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const entre = (a, b) => a + al() * (b - a), int = (a, b) => Math.floor(entre(a, b + 1)), um = l => l[int(0, l.length - 1)];
  const cod = (() => { let n = 0; return p => p + 'x' + (++n).toString(36); })();
  const atras = n => R.maisDias(hoje, -n);

  const cfg = JSON.parse(JSON.stringify(R.PADRAO));
  cfg.secoes = SECAO.slice(); cfg.destinos = LUGAR.map(l => l[0]);
  const desp = ['3S Lemos', '2S Vidal', '3S Campos', 'CB Prates'];
  cfg.turno = { nome: desp[0], oficial: '1T Azevedo', desde: minAgora >= 480 ? hoje + 'T08:00' : atras(1) + 'T08:00' };

  const vs = FROTA.map(([tipo, marca, modelo, a, l], i) => {
    const g = i + 1, v = R.novaViatura({ id: 'vx' + g, reg: String(a).padStart(2, '0') + l + tipo[0] + (900 + g), placa: 'XYZ0A' + String(g).padStart(2, '0'), marca, modelo, tipo }, g, cfg);
    v.km = Math.round((26.9 - a) * entre(5200, 9800)); v.crlv = R.maisDias(hoje, int(45, 340)); v.secao = '';
    v._l = v.tanq * entre(.55, .95); v._f = entre(.88, 1.08);
    return v;
  });
  const V = g => vs[g - 1];
  V(8)._f = .58; /* bebe demais: o alerta de consumo pega */
  const ms = GENTE.map(([posto, guerra, nome, cat], i) => ({ id: 'mx' + (i + 1), posto, guerra, nome, cat, val: R.maisDias(hoje, int(120, 1500)), cred: true, ativo: true, bi: 'BI ' + String(int(4, 230)).padStart(3, '0') + '/' + hoje.slice(0, 4) }));
  const M = n => ms.find(m => m.guerra === n);
  M('Paiva').val = atras(9); M('Falcão').val = R.maisDias(hoje, 12); M('Rangel').val = R.maisDias(hoje, 24);

  /* paradas de oficina: [vaga, começou há, terminou há (null = ainda parada), motivo, oficina, valor] */
  const paradas = [
    [13, 12, null, 'Motor superaquecendo', 'Oficina contratada', 0], [21, 26, null, 'Embreagem patinando', 'Oficina contratada', 0], [30, 4, null, 'Barulho na suspensão dianteira', 'Oficina da garagem', 0],
    [37, 9, null, 'Bomba d’água, aguardando peça', 'Oficina contratada', 0], [6, 41, 38, 'Alternador', 'Oficina contratada', 870], [19, 33, 27, 'Freio a ar', 'Oficina contratada', 2340],
    [26, 18, 16, 'Bico injetor', 'Oficina contratada', 1680], [34, 22, 20, 'Pneus dianteiros', 'Oficina da garagem', 2960]
  ];
  const parada = (g, d) => paradas.some(p => p[0] === g && d >= atras(p[1]) && (p[2] == null || d <= atras(p[2])));

  const mov = {}, ab = {}, livre = {};
  const guarda = (o, mes, doc) => { (o[mes] = o[mes] || {})[doc.id] = doc; };
  const oitavos = v => Math.max(1, Math.min(8, Math.round(v._l / v.tanq * 8)));
  const sorteiaV = (d, saida, f) => {
    const c = vs.filter(v => !parada(v.g, d) && (livre[v.id] || '') <= saida && (!f || f(v)));
    let x = al() * c.reduce((t, v) => t + USO[v.tipo], 0);
    return c.find(v => (x -= USO[v.tipo]) <= 0) || c[0];
  };
  const sorteiaM = (v, saida) => um(ms.filter(m => m.guerra !== 'Paiva' && R.cnhServe(m.cat, v.cnh) && (v.cnh !== 'A' || m.cat.startsWith('A')) && (livre[m.id] || '') <= saida));
  function abre(v, m, saida, prev, l) {
    const doc = {
      id: cod('s'), mes: saida.slice(0, 7), vtr: v.id, reg: v.reg, mot: m.id, motNome: R.nomeMot(m), dest: l[0], miss: um(MISSAO), sec: um(SECAO), aut: '', pax: int(0, Math.min(4, v.lot - 1)),
      saida, prev, kmS: v.km, cbS: oitavos(v), ckPb: [], obsS: '', lib: null, despS: um(desp), salto: 0, retorno: null, kmR: null, cbR: null, obsR: '', despR: '', ped: null, corr: []
    };
    guarda(mov, doc.mes, doc);
    return doc;
  }
  function fecha(v, doc, retorno, km) {
    v.km += km; v._l -= km / (v.ref * v._f); if (v._l < v.tanq * .08) v._l = v.tanq * .08;
    Object.assign(doc, { retorno, kmR: v.km, cbR: oitavos(v), despR: um(desp) });
    livre[v.id] = R.maisMin(retorno, 15); livre[doc.mot] = R.maisMin(retorno, 10);
    if (v._l < v.tanq * .4) {
      const cheio = al() > .1, l = Math.round((v.tanq * (cheio ? .97 : .75) - v._l) * 10) / 10;
      const a = { id: cod('a'), mes: retorno.slice(0, 7), vtr: v.id, reg: v.reg, mot: doc.mot, motNome: doc.motNome, data: R.maisMin(retorno, 8), km: v.km, litros: l, valor: Math.round(l * PRECO[v.comb] * entre(.97, 1.03) * 100) / 100, cheio, posto: um(['Posto contratado', 'Bomba da garagem']) };
      const c = R.consumo(v.cheio, a, v); a.kml = c.kml; a.alerta = c.alerta; v.cheio = c.cheio; v._l += l; v.cb = oitavos(v);
      guarda(ab, a.mes, a);
    }
    v.cb = oitavos(v);
  }
  function viagem(d, ini, limite) {
    const saida = d + 'T' + String(Math.floor(ini / 60)).padStart(2, '0') + ':' + String(ini % 60).padStart(2, '0');
    const v = sorteiaV(d, saida); if (!v) return;
    const m = sorteiaM(v, saida); if (!m) return;
    const l = um(limite ? LUGAR.filter(x => x[2] <= 90) : LUGAR), dur = Math.round(l[2] * entre(.8, 1.25)), ret = R.maisMin(saida, dur);
    if (limite && ret >= limite) return;
    fecha(v, abre(v, m, saida, R.maisMin(saida, Math.ceil(l[2] * 1.2 / 30) * 30), l), ret, Math.max(2, Math.round(l[1] * entre(.92, 1.18))));
  }
  for (let n = 64; n >= 1; n--) {
    const d = atras(n), w = R.data(d).getDay(), q = w === 0 || w === 6 ? int(1, 3) : int(12, 18);
    for (const ini of Array.from({ length: q }, () => int(420, 930)).sort((a, b) => a - b)) viagem(d, ini);
  }
  if (minAgora > 540) for (const ini of Array.from({ length: 6 }, () => int(390, Math.min(minAgora - 60, 960))).sort((a, b) => a - b)) viagem(hoje, ini, agora);

  /* na rua agora: duas atrasadas, sete no prazo */
  const jaDa = R.maisMin(agora, -12), livreEm = x => livre[x.id] || '';
  const abertas = [[-38, 'P-2'], [-104, 'P-14'], [22, 'P-2'], [48, 'P-11'], [75, 'P-2'], [96, 'C-4'], [110, 'P-5'], [140, 'P-3'], [185, 'P-2']];
  for (const [falta, tipo] of abertas) {
    const prev = R.maisMin(agora, falta), l = um(LUGAR.slice(0, 11)), quero = R.maisMin(agora, falta < 0 ? falta - int(80, 140) : -int(18, 150));
    const teto = falta < 0 ? R.maisMin(prev, -30) : jaDa, pode = x => livreEm(x) <= teto;
    const cv = vs.filter(x => !x.mov && !parada(x.g, hoje) && x.g !== 9 && x.cnh !== 'A' && pode(x));
    const v = cv.find(x => x.tipo === tipo) || cv[0], ocup = vs.filter(x => x.mov).map(x => x.mov.mot);
    const m = um(ms.filter(x => x.guerra !== 'Paiva' && R.cnhServe(x.cat, v.cnh) && !ocup.includes(x.id) && pode(x)));
    const saida = [quero, livreEm(v), livreEm(m)].sort().pop();
    const doc = abre(v, m, saida, prev, l);
    v.mov = { id: doc.id, mes: doc.mes, mot: m.id, motNome: doc.motNome, dest: doc.dest, miss: doc.miss, sec: doc.sec, saida, prev, kmS: v.km };
  }
  const salt = Object.values(mov[hoje.slice(0, 7)] || mov[Object.keys(mov).pop()]).find(x => x.kmR && x.vtr === 'vx12') || Object.values(mov[Object.keys(mov).pop()]).find(x => x.kmR);
  if (salt) salt.salto = 46;

  /* revisões */
  for (const v of vs) for (const it of v.plano) {
    it.uKm = it.km ? Math.max(0, v.km - Math.round(it.km * entre(.12, .72))) : null;
    it.uData = it.dias ? R.maisDias(hoje, -Math.round(it.dias * entre(.1, .72))) : '';
  }
  const ajusta = (g, i, o) => Object.assign(V(g).plano[i], o);
  ajusta(6, 0, { uKm: V(6).km - 10320 }); ajusta(16, 3, { uData: atras(373) }); ajusta(35, 0, { uKm: V(35).km - 11150 }); ajusta(28, 0, { uKm: V(28).km - 9820 });
  ajusta(3, 0, { uKm: V(3).km - 9310 }); ajusta(24, 1, { uKm: V(24).km - 9360 }); ajusta(32, 0, { uKm: V(32).km - 9180 });
  V(9).crlv = atras(12); V(18).crlv = R.maisDias(hoje, 9); V(27).crlv = R.maisDias(hoje, 22);

  /* oficina */
  const sv = {}, poe = (o, d) => { o[d.id] = d; return d; };
  for (const [g, de, ate, motivo, oficina, valor] of paradas) {
    const v = V(g), d = poe(sv, { id: cod('o'), vtr: v.id, reg: v.reg, tipo: 'corretiva', desc: motivo, itens: [], oficina, aberta: atras(de) + 'T09:10', prev: ate == null ? R.maisDias(hoje, int(2, 9)) : '', fechada: ate == null ? null : atras(ate) + 'T16:20', km: v.km, valor, baixa: true });
    if (ate == null) { v.estado = 'baixada'; v.baixa = { os: d.id, desde: d.aberta, motivo, oficina, prev: d.prev }; }
  }
  [[2, 0, 55, 420], [5, 0, 47, 445], [11, 1, 44, 210], [14, 0, 36, 890], [17, 3, 31, 1290], [22, 0, 29, 1480], [25, 0, 24, 870], [29, 0, 21, 390], [31, 1, 17, 190], [38, 0, 13, 95], [10, 0, 10, 460], [40, 3, 6, 980], [15, 1, 3, 260]].forEach(([g, i, de, valor]) => {
    const v = V(g), it = v.plano[i], d = atras(de); it.uData = it.dias ? d : ''; it.uKm = Math.max(0, v.km - int(90, 900));
    poe(sv, { id: cod('o'), vtr: v.id, reg: v.reg, tipo: 'preventiva', desc: '', itens: [it.n], oficina: um(['Oficina contratada', 'Oficina da garagem']), aberta: d + 'T10:00', prev: '', fechada: d + 'T15:00', km: it.uKm, valor, baixa: false });
  });
  const av = {};
  [[14, 'Ar-condicionado não gela', 11], [20, 'Porta traseira não trava direito', 6], [25, 'Trinca no para-brisa', 15], [11, 'Pneu dianteiro esquerdo no limite', 2], [6, 'Lanterna traseira direita queimada', 1]].forEach(([g, desc, n]) =>
    poe(av, { id: cod('d'), vtr: V(g).id, reg: V(g).reg, desc, data: atras(n) + 'T17:05', quem: um(desp), aberta: true, fim: null }));

  /* multas: a primeira ainda sem condutor, para testar a identificação automática */
  const mu = {}, fechados = Object.values(mov).flatMap(o => Object.values(o)).filter(x => x.kmR && R.minEntre(x.saida, x.retorno) > 80 && x.saida < atras(12));
  const meio = x => R.maisMin(x.saida, Math.round(R.minEntre(x.saida, x.retorno) / 2));
  const [a1, a2, a3] = [fechados[fechados.length - 2], fechados[Math.floor(fechados.length / 2)], fechados[4]];
  poe(mu, { id: cod('u'), auto: 'EX0098812', vtr: a1.vtr, reg: a1.reg, quando: meio(a1), local: 'Av. Brasil, altura do 12.500', desc: 'Velocidade até 20% acima da permitida', valor: 130.16, prazo: R.maisDias(hoje, 11), mot: null, motNome: '', mov: null, estado: 'identificar' });
  poe(mu, { id: cod('u'), auto: 'EX0097140', vtr: a2.vtr, reg: a2.reg, quando: meio(a2), local: 'Linha Vermelha', desc: 'Velocidade até 20% acima da permitida', valor: 130.16, prazo: atras(2), mot: a2.mot, motNome: a2.motNome, mov: a2.id, estado: 'apurando' });
  poe(mu, { id: cod('u'), auto: 'EX0095533', vtr: a3.vtr, reg: a3.reg, quando: meio(a3), local: 'Rua Mariz e Barros', desc: 'Estacionar em local proibido', valor: 130.16, prazo: atras(20), mot: a3.mot, motNome: a3.motNome, mov: a3.id, estado: 'paga' });

  /* pedidos */
  const ped = {}; let n = 238;
  const ano = hoje.slice(0, 4), as = (d, h) => R.maisDias(hoje, d) + 'T' + h;
  const pd = (estado, sec, quem, dest, fin, pax, carga, ida, volta, x = {}) => poe(ped, { id: cod('p'), num: ++n + '/' + ano, sec, quem, dest, fin, pax, carga, ida, volta, estado, vtr: null, mot: null, motivo: '', decidiu: '', em: R.maisMin(agora, -int(60, 900)), mov: null, ...x });
  const livres = vs.filter(v => v.estado === 'ok' && !v.mov && v.g !== 9), pega = t => livres.splice(livres.findIndex(v => v.tipo === t), 1)[0];
  const r1 = pega('P-2'), r2 = pega('P-14'), r3 = pega('C-1');
  const ap = (v, g) => ({ vtr: v.id, mot: M(g).id, decidiu: '2S Vidal' });
  pd('aprovado', 'Comando', '1S Tavares', 'Aeroporto Santos Dumont', 'Buscar passageiro', 1, '', R.maisMin(agora, 95), R.maisMin(agora, 255), ap(r1, 'Siqueira'));
  pd('aprovado', 'Contratos', '2S Moraes', 'PAME-RJ (Caju)', 'Fiscalização de contrato', 7, '', as(1, '08:30'), as(1, '12:00'), ap(r2, 'Barreto'));
  pd('aprovado', 'Almoxarifado', '3S Duarte', 'Campo dos Afonsos', 'Busca de material', 1, 'Material de expediente, 40 caixas', as(1, '09:00'), as(1, '14:00'), ap(r3, 'Assunção'));
  pd('pendente', 'Licitações', '1S Aguiar', 'Centro do Rio', 'Reunião de contrato', 3, '', as(1, '13:00'), as(1, '17:00'));
  pd('pendente', 'Pessoal', 'SO Pires', 'HFAG (Galeão)', 'Consulta médica', 11, '', as(2, '07:30'), as(2, '11:30'));
  pd('pendente', 'Protocolo', 'CB Leite', 'Correios', 'Entrega de documentos', 0, 'Malote', as(1, '10:00'), as(1, '11:00'));
  pd('pendente', 'Informática', '3S Bastos', 'Santa Cruz', 'Busca de material', 1, 'Dois racks de rede', as(3, '08:00'), as(3, '15:00'));
  pd('negado', 'Finanças', '2S Goulart', 'Centro do Rio', 'Entrega de documentos', 1, '', atras(1) + 'T14:00', atras(1) + 'T17:00', { motivo: 'Documento pode ir por malote', decidiu: '1T Azevedo' });
  cfg.seq = { [ano]: n };

  /* passagens de serviço */
  const tu = {}, todos = Object.values(mov).flatMap(o => Object.values(o));
  for (let k = 5; k >= 1; k--) {
    const de = atras(k) + 'T08:00', ate = k === 1 ? cfg.turno.desde : atras(k - 1) + 'T08:00'; if (de >= ate) continue;
    poe(tu, { id: cod('t'), nome: desp[(k + 1) % 4], de, ate, obs: '', saidas: todos.filter(x => x.saida >= de && x.saida < ate).length, retornos: todos.filter(x => x.retorno >= de && x.retorno < ate).length, rua: [], baixadas: [], para: desp[k % 4], oficial: ['1T Azevedo', '2T Sampaio', 'Asp Medeiros'][k % 3] });
  }

  const idx = l => Object.fromEntries(l.map(x => [x.id, x]));
  for (const v of vs) { delete v._l; delete v._f; }
  return { cfg, vtr: idx(vs), mot: idx(ms), ped, av, sv, mu, tu, mov, ab };
}
const Exemplo = { criar };
if (typeof module !== 'undefined' && module.exports) module.exports = Exemplo; else fora.Exemplo = Exemplo;
})(typeof window !== 'undefined' ? window : globalThis);
