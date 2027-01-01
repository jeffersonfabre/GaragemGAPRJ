/* Regras da garagem. Funções puras: não mexem na tela nem no banco.
   No navegador ficam em window.R; no Node servem para os testes. */
(function (fora) {
'use strict';

/* ---------- Datas: texto em hora local, "AAAA-MM-DD" ou "AAAA-MM-DDTHH:MM" ---------- */
const p2 = n => String(n).padStart(2, '0');
const dia = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const iso = d => dia(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
function data(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '');
  return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
}
const maisMin = (s, n) => iso(new Date(data(s).getTime() + n * 60000));
const maisDias = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return dia(d); };
const minEntre = (a, b) => Math.round((data(b) - data(a)) / 60000);
const diasEntre = (a, b) => Math.round((data(b.slice(0, 10)) - data(a.slice(0, 10))) / 864e5);
const mesMais = (mes, n) => dia(new Date(+mes.slice(0, 4), +mes.slice(5, 7) - 1 + n, 1)).slice(0, 7);

/* ---------- Escrita ---------- */
const num = (n, casas = 0) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const reais = n => 'R$ ' + num(n, 2);
const dBR = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
const hora = s => (s || '').slice(11, 16);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesNome = m => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
function quando(s, agora) {
  if (!s) return '';
  const n = diasEntre(agora, s), h = hora(s);
  const d = n === 0 ? 'hoje' : n === -1 ? 'ontem' : n === 1 ? 'amanhã' : s.slice(8, 10) + '/' + s.slice(5, 7);
  return h ? d + ' ' + h : d;
}
function duracao(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return min + ' min';
  if (min < 1440) return Math.floor(min / 60) + 'h' + (min % 60 ? p2(min % 60) : '');
  const d = Math.floor(min / 1440);
  return d + (d === 1 ? ' dia' : ' dias');
}
const norma = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const FRACAO = ['Vazio', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Cheio'];

/* ---------- Viatura: REG FAB e código de tipo ---------- */
const COMB = { A: 'Etanol', B: 'Flex', C: 'Gasolina', D: 'Diesel', E: 'Elétrico', G: 'GNV', T: 'Flex e GNV', F: 'Outro' };
const GRUPO = { B: 'Contraincêndio', C: 'Carga', E: 'Especializado', P: 'Pessoal' };
/* 2 algarismos do ano + letra do combustível + letra do grupo + 3 algarismos de ordem. Ex.: 10DC003 */
function lerReg(reg, anoAtual) {
  const m = /^(\d{2})([ABCDEFGT])([BCEP])(\d{3})$/.exec(String(reg || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  if (!m) return null;
  let ano = 2000 + +m[1];
  if (ano > (anoAtual || new Date().getFullYear()) + 1) ano -= 100;
  return { reg: m[0], ano, comb: COMB[m[2]], grupo: m[3], ordem: +m[4] };
}
/* código: [nome, CNH mínima, lugares, tanque (L), km/L de referência]. Valores de partida, editáveis em cada viatura. */
const TIPOS = {
  'P-0': ['Representação', 'B', 5, 60, 9], 'P-1': ['Especial', 'B', 5, 60, 9], 'P-2': ['Automóvel de serviço', 'B', 5, 50, 11],
  'P-3': ['Utilitário', 'B', 9, 60, 8.5], 'P-4': ['Jipe', 'B', 5, 70, 8], 'P-5': ['Micro-ônibus', 'D', 30, 120, 5],
  'P-6': ['Ônibus', 'D', 46, 275, 3], 'P-7': ['Caminhão de tropa', 'D', 24, 200, 3.5], 'P-8': ['Motocicleta', 'A', 2, 15, 32],
  'P-9': ['Motocicleta policial', 'A', 2, 20, 20], 'P-10': ['Motocicleta trail', 'A', 2, 13, 26], 'P-11': ['Picape cabine dupla', 'B', 5, 76, 9],
  'P-12': ['Carro de operações', 'B', 5, 60, 9], 'P-13': ['Carro de presos', 'B', 5, 70, 8], 'P-14': ['Van', 'D', 16, 80, 8.5],
  'P-15': ['Carro patrulha', 'B', 5, 60, 9], 'P-16': ['Quadriciclo', 'B', 2, 15, 12], 'P-17': ['Blindado de pessoal', 'D', 10, 150, 3],
  'C-1': ['Caminhão leve', 'C', 3, 150, 5.5], 'C-2': ['Caminhão médio ou pesado', 'C', 3, 275, 3.5], 'C-3': ['Semirreboque', 'E', 0, 0, 0],
  'C-4': ['Furgão leve', 'B', 2, 55, 10], 'C-5': ['Caminhão baú', 'C', 3, 150, 5], 'C-6': ['Picape cabine simples', 'B', 2, 55, 10.5],
  'C-7': ['Caminhão trucado', 'C', 3, 275, 3], 'C-8': ['Baú trucado', 'C', 3, 275, 3], 'C-9': ['Reboque de carga', 'B', 0, 0, 0],
  'E-1': ['Ambulância de remoção', 'B', 5, 75, 8], 'E-2': ['Ambulância UTI', 'B', 5, 80, 8], 'E-3': ['Frigorífico', 'C', 3, 150, 5],
  'E-4': ['Carro-tanque de água', 'C', 3, 275, 3], 'E-5': ['Basculante', 'C', 3, 275, 3], 'E-6': ['Coletor de lixo', 'C', 3, 275, 2],
  'E-7': ['Guincho pesado', 'C', 3, 275, 3], 'E-8': ['Guincho leve', 'C', 3, 150, 5], 'E-9': ['Cavalo mecânico', 'E', 2, 400, 2.5],
  'E-10': ['Empilhadeira', 'B', 1, 50, 0], 'E-11': ['Trator industrial', 'C', 1, 60, 0], 'E-12': ['Trator de rodas', 'B', 1, 60, 0],
  'E-13': ['Trator de esteiras', 'C', 1, 150, 0], 'E-14': ['Microtrator', 'B', 1, 15, 0], 'E-15': ['Caminhão com guindaste', 'C', 3, 275, 3],
  'E-16': ['Caminhão com cesto aéreo', 'C', 3, 150, 4], 'E-17': ['Retroescavadeira', 'C', 1, 150, 0], 'E-18': ['Limpa-pista', 'C', 2, 200, 2],
  'E-19': ['Limpa-fossa', 'C', 3, 275, 3], 'E-20': ['Varredeira', 'C', 2, 150, 2], 'E-21': ['Outro tipo', 'B', 2, 60, 8],
  'E-22': ['Reboque de moto', 'B', 0, 0, 0], 'E-23': ['Reboque de água', 'B', 0, 0, 0], 'E-24': ['Reboque de equinos', 'B', 0, 0, 0],
  'E-25': ['Reboque de cães', 'B', 0, 0, 0], 'B': ['Contraincêndio', 'C', 5, 300, 2.5]
};
const tipoNome = t => TIPOS[t] ? TIPOS[t][0] : 'Tipo não informado';

/* ---------- Desenho de cada viatura no quadro: pelo modelo, quando é conhecido, ou pelo tipo ---------- */
const DESENHO = { 'P-3': 'suv', 'P-4': 'suv', 'P-5': 'micro', 'P-6': 'onibus', 'P-7': 'caminhao', 'P-8': 'moto', 'P-9': 'moto', 'P-10': 'moto', 'P-11': 'picape', 'P-13': 'suv', 'P-14': 'van', 'P-16': 'moto', 'P-17': 'suv',
  'C-1': 'caminhao', 'C-2': 'caminhao', 'C-3': 'reboque', 'C-4': 'furgao', 'C-5': 'bau', 'C-6': 'picape', 'C-7': 'caminhao', 'C-8': 'bau', 'C-9': 'reboque', 'E-1': 'ambulancia', 'E-2': 'ambulancia', 'E-3': 'bau', 'E-4': 'tanque', 'E-5': 'caminhao',
  'E-6': 'bau', 'E-7': 'caminhao', 'E-8': 'caminhao', 'E-9': 'caminhao', 'E-10': 'empilhadeira', 'E-11': 'trator', 'E-12': 'trator', 'E-13': 'trator', 'E-14': 'trator', 'E-15': 'caminhao', 'E-16': 'caminhao', 'E-17': 'trator', 'E-18': 'caminhao',
  'E-19': 'tanque', 'E-20': 'caminhao', 'E-22': 'reboque', 'E-23': 'reboque', 'E-24': 'reboque', 'E-25': 'reboque', B: 'tanque' };
const MODELO = [[/kombi|sprinter|master|ducato|transit|jumper|boxer/, 'van'], [/hilux|ranger|s10|s-10|l200|amarok|frontier|triton|strada|saveiro|toro|montana/, 'picape'], [/spin|doblo|duster|pajero|trailblazer|sw4|renegade|compass|ecosport|marrua|troller|jimny/, 'suv']];
function desenhoDe(v) {
  if (/^P-(0|1|2|3|4|11|12|13|15)$/.test(v.tipo) || v.tipo === 'C-6') { const m = norma(v.modelo), a = MODELO.find(x => x[0].test(m)); if (a) return a[1]; }
  return DESENHO[v.tipo] || 'sedan';
}

/* ---------- CNH: E cobre D, C e B; D cobre C e B; C cobre B. A é à parte. ---------- */
const PESO = { B: 1, C: 2, D: 3, E: 4 };
function cnhServe(cat, exigida) {
  cat = String(cat || '').toUpperCase();
  if (exigida === 'A') return cat.includes('A');
  const maior = Math.max(0, ...[...cat].map(l => PESO[l] || 0));
  return maior >= (PESO[exigida] || 1);
}

/* ---------- Ajustes de partida ---------- */
const PADRAO = {
  om: 'GAP-RJ', expediente: '17:00', tolerancia: 15, avisoDoc: 30, avisoKm: 1000, urgKm: 300, urgDias: 7,
  secoes: [], destinos: [],
  checklist: [
    { n: 'Pneus e estepe', c: 1 }, { n: 'Freios', c: 1 }, { n: 'Faróis, lanternas e setas', c: 1 },
    { n: 'Óleo e água' }, { n: 'Documento (CRLV)' }, { n: 'Macaco, chave de roda e triângulo' },
    { n: 'Lataria e vidros' }, { n: 'Limpeza' }
  ],
  plano: [
    { n: 'Óleo do motor e filtro', km: 10000, dias: 365 }, { n: 'Rodízio e alinhamento', km: 10000, dias: 0 },
    { n: 'Filtro de ar', km: 20000, dias: 730 }, { n: 'Freios', km: 20000, dias: 365 },
    { n: 'Correia dentada', km: 60000, dias: 1460 }, { n: 'Lavagem', km: 0, dias: 15, leve: 1 }
  ],
  seq: {}, turno: null
};

/* ---------- Revisões por km ou por data, o que vencer primeiro ----------
   nivel: 3 vencida, 2 urgente, 1 perto, 0 em dia, -1 sem registro da última vez */
function statusItem(it, km, hoje, cfg) {
  cfg = cfg || PADRAO;
  const temKm = it.km > 0 && it.uKm != null, temData = it.dias > 0 && !!it.uData;
  if (!temKm && !temData) return { nivel: -1, pct: 0, texto: 'Sem registro da última vez' };
  const faltaKm = temKm ? it.uKm + it.km - km : Infinity;
  const faltaDias = temData ? it.dias - diasEntre(it.uData, hoje) : Infinity;
  const pct = Math.max(temKm ? 1 - faltaKm / it.km : 0, temData ? 1 - faltaDias / it.dias : 0);
  const nKm = !temKm ? 0 : faltaKm <= 0 ? 3 : faltaKm <= Math.min(cfg.urgKm, it.km * .1) ? 2 : faltaKm <= Math.min(cfg.avisoKm, it.km * .25) ? 1 : 0;
  const nD = !temData ? 0 : faltaDias <= 0 ? 3 : faltaDias <= Math.min(cfg.urgDias, it.dias * .1) ? 2 : faltaDias <= Math.min(cfg.avisoDoc, it.dias * .25) ? 1 : 0;
  const nivel = Math.max(nKm, nD);
  const porKm = temKm && (!temData || nKm > nD || (nKm === nD && 1 - faltaKm / it.km >= 1 - faltaDias / it.dias));
  const texto = porKm
    ? (faltaKm <= 0 ? 'Vencida há ' + num(-faltaKm) + ' km' : 'Faltam ' + num(faltaKm) + ' km')
    : (faltaDias < 0 ? 'Vencida há ' + plural(-faltaDias, 'dia') : faltaDias === 0 ? 'Vence hoje' : 'Vence em ' + plural(faltaDias, 'dia'));
  return { nivel, pct: Math.max(0, pct), faltaKm, faltaDias, texto };
}
const plural = (n, s) => num(n) + ' ' + s + (n === 1 ? '' : 's');
/* a pior revisão da viatura; itens leves (lavagem) não contam */
function piorRevisao(v, hoje, cfg) {
  let pior = null;
  for (const it of v.plano || []) {
    if (it.leve) continue;
    const s = statusItem(it, v.km, hoje, cfg);
    if (!pior || s.nivel > pior.nivel || (s.nivel === pior.nivel && s.pct > pior.pct)) pior = { ...s, n: it.n };
  }
  return pior;
}
/* documento com validade: 3 vencido, 1 perto, 0 em dia, -1 sem data */
function statusDoc(ate, hoje, aviso) {
  if (!ate) return { nivel: -1, texto: 'Sem data informada' };
  const n = diasEntre(hoje, ate);
  if (n < 0) return { nivel: 3, dias: n, texto: 'Venceu em ' + dBR(ate) };
  if (n <= aviso) return { nivel: 1, dias: n, texto: n === 0 ? 'Vence hoje' : 'Vence em ' + plural(n, 'dia') };
  return { nivel: 0, dias: n, texto: 'Até ' + dBR(ate) };
}

/* ---------- Conferência antes de entregar a chave ----------
   trava impede; trava com contorna:true passa com autorização por escrito; alerta só avisa */
function conferirSaida({ vtr, mot, agora, kmS, combS, problemas, avarias, emUso, cfg }) {
  const trava = [], alerta = [], hoje = agora.slice(0, 10);
  if (vtr) {
    if (vtr.mov) trava.push({ t: vtr.reg + ' já está na rua com ' + vtr.mov.motNome + ', desde ' + quando(vtr.mov.saida, agora) + '.' });
    if (vtr.estado === 'baixada') trava.push({ t: 'Viatura baixada: ' + ((vtr.baixa && vtr.baixa.motivo) || 'em manutenção') + '.' });
    if (vtr.estado === 'inativa') trava.push({ t: 'Viatura fora da carga da garagem.' });
    const crlv = statusDoc(vtr.crlv, hoje, cfg.avisoDoc);
    if (crlv.nivel === 3) trava.push({ t: 'Licenciamento vencido em ' + dBR(vtr.crlv) + '.', contorna: true });
    else if (crlv.nivel === 1) alerta.push({ t: 'Licenciamento: ' + crlv.texto.toLowerCase() + '.' });
    for (const it of vtr.plano || []) {
      if (it.leve) continue;
      const s = statusItem(it, kmS != null ? Math.max(kmS, vtr.km) : vtr.km, hoje, cfg);
      if (s.nivel >= 2) alerta.push({ t: it.n + ': ' + s.texto.toLowerCase() + '.' });
    }
    if (kmS != null && kmS < vtr.km) trava.push({ t: 'O hodômetro não anda para trás: o último registro é ' + num(vtr.km) + ' km.' });
    if (kmS != null && kmS > vtr.km) alerta.push({ t: 'Rodou ' + num(kmS - vtr.km) + ' km sem saída registrada. Fica anotado.', salto: kmS - vtr.km });
    if (combS != null && combS <= 2) alerta.push({ t: 'Combustível em ' + FRACAO[combS].toLowerCase() + ': abasteça antes de missão longa.' });
    for (const a of avarias || []) alerta.push({ t: 'Avaria aberta: ' + a.desc + '.' });
  }
  if (mot) {
    const outra = emUso && emUso[mot.id];
    if (outra) trava.push({ t: nomeMot(mot) + ' já está na rua com a ' + outra.reg + '.' });
    if (mot.ativo === false || !mot.cred) trava.push({ t: nomeMot(mot) + ' não está na relação de condutores autorizados.' });
    const cnh = statusDoc(mot.val, hoje, cfg.avisoDoc);
    if (cnh.nivel === 3) trava.push({ t: 'CNH de ' + nomeMot(mot) + ' vencida em ' + dBR(mot.val) + '.' });
    else if (cnh.nivel === -1) trava.push({ t: 'Falta a validade da CNH de ' + nomeMot(mot) + ' no cadastro.' });
    else if (cnh.nivel === 1) alerta.push({ t: 'CNH de ' + nomeMot(mot) + ': ' + cnh.texto.toLowerCase() + '.' });
    if (vtr && !cnhServe(mot.cat, vtr.cnh)) trava.push({ t: 'A ' + vtr.reg + ' exige CNH ' + vtr.cnh + ' e ' + nomeMot(mot) + ' tem ' + (mot.cat || 'categoria não informada') + '.' });
  }
  for (const p of problemas || []) if (p.c) trava.push({ t: p.n + ' com problema: a viatura não sai. Baixe para a oficina.' });
  return { trava, alerta, libera: !trava.some(x => !x.contorna), pedeAutorizacao: trava.some(x => x.contorna) };
}
const nomeMot = m => m ? (m.posto ? m.posto + ' ' : '') + m.guerra : '';

function conferirRetorno(mov, kmR, quandoR) {
  const trava = [], alerta = [], rodou = kmR - mov.kmS, min = minEntre(mov.saida, quandoR);
  if (!(kmR >= 0)) trava.push({ t: 'Informe o hodômetro da chegada.' });
  else if (rodou < 0) trava.push({ t: 'O hodômetro da chegada é menor que o da saída (' + num(mov.kmS) + ' km).' });
  if (min < 0) trava.push({ t: 'A chegada não pode ser antes da saída (' + dBR(mov.saida) + ' ' + hora(mov.saida) + ').' });
  if (!trava.length) {
    if (rodou > 120 * Math.max(min / 60, .25)) alerta.push({ t: num(rodou) + ' km em ' + duracao(min) + ' é rápido demais. Confira o hodômetro.' });
    else if (rodou === 0) alerta.push({ t: 'Hodômetro igual ao da saída. Confira se a viatura rodou.' });
  }
  return { trava, alerta, rodou, min };
}

/* ---------- Consumo: só fecha a conta de tanque cheio a tanque cheio ----------
   cheio = { km, l }: hodômetro do último tanque cheio e litros parciais desde então */
function consumo(cheio, ab, vtr) {
  const alerta = [];
  let kml = null, novo = cheio || null;
  if (ab.cheio) {
    const l = (cheio ? cheio.l : 0) + ab.litros;
    if (cheio && l > 0 && ab.km > cheio.km) kml = (ab.km - cheio.km) / l;
    novo = { km: ab.km, l: 0 };
  } else if (cheio) novo = { km: cheio.km, l: cheio.l + ab.litros };
  if (vtr) {
    if (vtr.tanq > 0 && ab.litros > vtr.tanq * 1.05) alerta.push(num(ab.litros, 1) + ' L não cabem no tanque de ' + num(vtr.tanq) + ' L.');
    if (ab.km < vtr.km) alerta.push('Hodômetro menor que o último registro (' + num(vtr.km) + ' km).');
    if (kml && vtr.ref > 0 && kml < vtr.ref * .7) alerta.push('Consumo de ' + num(kml, 1) + ' km/L, abaixo do esperado para a viatura (' + num(vtr.ref, 1) + ').');
    if (kml && vtr.ref > 0 && kml > vtr.ref * 1.6) alerta.push('Consumo de ' + num(kml, 1) + ' km/L, alto demais. Falta algum abastecimento?');
  }
  if (ab.litros > 0 && ab.valor > 0) {
    const pl = ab.valor / ab.litros;
    if (pl < 2 || pl > 12) alerta.push('Preço de ' + reais(pl) + ' por litro. Confira litros e valor.');
  }
  return { kml, cheio: novo, alerta };
}

/* ---------- Multa: quem estava com a viatura naquele momento ---------- */
const quemEstava = (movs, vtrId, quandoM) =>
  movs.find(m => m.vtr === vtrId && m.saida <= quandoM && (!m.retorno || m.retorno >= quandoM)) || null;

/* ---------- Pedido: viaturas que atendem ----------
   serve:true é a que combina com o pedido (gente vai em viatura de pessoal, carga em viatura de carga);
   dentro delas, vem antes a que sobra menos lugar e a que rodou menos no mês */
const cruza = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
const CARGA = { 'C-4': 0, 'C-6': 0, 'P-11': 0, 'C-1': 1, 'C-5': 1, 'C-2': 2, 'C-7': 2, 'C-8': 2, 'E-15': 2 };
const GENTE = ['P-2', 'P-3', 'P-4', 'P-5', 'P-6', 'P-11', 'P-14'];
function sugerir({ viaturas, pedido, pedidos, kmMes, hoje }) {
  const lugares = (pedido.pax || 0) + 1;
  return viaturas.filter(v => {
    if (v.estado !== 'ok' || !v.reg || (v.crlv && v.crlv < hoje) || (v.mov && v.mov.prev > pedido.ida) || v.lot < lugares) return false;
    return !pedidos.some(p => p.id !== pedido.id && p.estado === 'aprovado' && p.vtr === v.id && cruza(p.ida, p.volta, pedido.ida, pedido.volta));
  }).map(v => {
    const serve = pedido.carga ? v.tipo in CARGA : GENTE.includes(v.tipo) || (v.tipo === 'P-8' && !pedido.pax);
    return { v, serve, faixa: pedido.carga ? CARGA[v.tipo] || 0 : faixaSobra(v.lot - lugares), km: kmMes[v.id] || 0 };
  }).sort((a, b) => b.serve - a.serve || a.faixa - b.faixa || a.km - b.km || a.v.g - b.v.g);
}
const faixaSobra = s => s <= 4 ? 0 : s <= 14 ? 1 : 2; /* não manda ônibus para levar três pessoas */

/* ---------- Mapa mensal por viatura ---------- */
function mapaMensal({ viaturas, movs, abast, servicos, mes, agora }) {
  const ini = mes + '-01T00:00', prox = mesMais(mes, 1) + '-01T00:00', fim = agora < prox ? agora : prox;
  const total = Math.max(0, minEntre(ini, fim));
  const linhas = viaturas.map(v => {
    const m = movs.filter(x => x.vtr === v.id && x.saida.slice(0, 7) === mes);
    const a = abast.filter(x => x.vtr === v.id && x.data.slice(0, 7) === mes);
    const s = servicos.filter(x => x.vtr === v.id);
    const feitos = s.filter(x => x.fechada && x.fechada.slice(0, 7) === mes);
    const parado = s.filter(x => x.baixa).reduce((t, x) => {
      const i = x.aberta > ini ? x.aberta : ini, f = (x.fechada || agora) < fim ? (x.fechada || agora) : fim;
      return t + (f > i ? minEntre(i, f) : 0);
    }, 0);
    const km = m.reduce((t, x) => t + (x.kmR != null ? x.kmR - x.kmS : 0), 0);
    const litros = a.reduce((t, x) => t + x.litros, 0), gComb = a.reduce((t, x) => t + (x.valor || 0), 0);
    const gMan = feitos.reduce((t, x) => t + (x.valor || 0), 0);
    return {
      v, missoes: m.length, km, litros, kml: litros > 0 && km > 0 ? km / litros : null, gComb, gMan, gTotal: gComb + gMan,
      rkm: km > 0 ? (gComb + gMan) / km : null, disp: total ? Math.max(0, 1 - parado / total) : 1
    };
  });
  const soma = c => linhas.reduce((t, l) => t + l[c], 0);
  const km = soma('km'), litros = soma('litros'), gTotal = soma('gTotal');
  return {
    linhas,
    tot: {
      missoes: soma('missoes'), km, litros, kml: litros > 0 && km > 0 ? km / litros : null, gComb: soma('gComb'), gMan: soma('gMan'),
      gTotal, rkm: km > 0 ? gTotal / km : null, disp: linhas.length ? soma('disp') / linhas.length : 1
    }
  };
}

/* ---------- Leitura de planilha colada ou de arquivo ---------- */
function lerTexto(txt) {
  const linhas = String(txt).replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!linhas.length) return [];
  const conta = c => linhas.slice(0, 5).reduce((t, l) => t + l.split(c).length - 1, 0);
  const sep = conta('\t') ? '\t' : conta(';') ? ';' : conta(',') ? ',' : '\t';
  return linhas.map(l => {
    if (sep === '\t') return l.split('\t').map(c => c.trim());
    const cel = []; let atual = '', aspas = false;
    for (const ch of l) { if (ch === '"') aspas = !aspas; else if (ch === sep && !aspas) { cel.push(atual.trim()); atual = ''; } else atual += ch; }
    cel.push(atual.trim());
    return cel;
  });
}
const lerNum = s => {
  if (typeof s === 'number') return s;
  const t = String(s || '').replace(/[^\d.,]/g, '');
  if (!t) return null;
  const v = /,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}([.,]\d{3})+$/.test(t) ? t.replace(/[.,]/g, '') : t.replace(',', '.');
  return Number.isFinite(+v) ? +v : null;
};
function lerData(s) {
  if (s instanceof Date) return isNaN(s) ? '' : dia(s);
  const t = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return m[0];
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(t);
  if (!m) return '';
  const a = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(a, m[2] - 1, +m[1]);
  return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? dia(d) : '';
}
/* ---------- Celular: guarda só DDD e número, 11 algarismos. Aceita +55, 0 na frente, parênteses e traço ---------- */
function lerCel(t) { const n = String(t ?? '').replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=\d{11}$)/, ''); return /^[1-9]{2}9\d{8}$/.test(n) ? n : ''; }
const cel = n => n ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : '';
const CAMPOS = {
  vtr: {
    g: ['gancho', 'vaga', 'n', 'no', 'numero', 'ordem', 'item'], reg: ['reg fab', 'registro fab', 'reg', 'registro', 'prefixo', 'numero de registro', 'n registro'],
    placa: ['placa'], modelo: ['modelo', 'veiculo', 'viatura', 'marca modelo', 'descricao', 'vtr'], marca: ['marca', 'fabricante'],
    ano: ['ano', 'ano fab', 'ano fabricacao', 'ano modelo'], km: ['km', 'hodometro', 'odometro', 'quilometragem', 'km atual'],
    comb: ['combustivel'], tipo: ['tipo', 'codigo', 'cod', 'classificacao'], lot: ['lotacao', 'lugares', 'capacidade', 'passageiros'],
    secao: ['secao', 'setor', 'detentor', 'responsavel'], crlv: ['crlv', 'licenciamento', 'vencimento crlv', 'validade crlv', 'venc licenciamento'], obs: ['obs', 'observacao', 'observacoes']
  },
  mot: {
    posto: ['posto', 'graduacao', 'posto graduacao', 'posto grad', 'p g', 'pg'], guerra: ['nome de guerra', 'guerra'], nome: ['nome', 'nome completo', 'motorista', 'condutor'],
    cat: ['categoria', 'cat', 'cnh', 'categoria cnh', 'cat cnh', 'cnh categoria'], val: ['validade', 'validade cnh', 'vencimento', 'vencimento cnh', 'venc cnh', 'cnh validade'],
    bi: ['bi', 'boletim', 'boletim interno', 'publicacao'], cel: ['celular', 'cel', 'telefone', 'tel', 'fone', 'contato', 'whatsapp', 'zap', 'telefone celular', 'numero do celular']
  }
};
function casarColunas(matriz, qual) {
  const alvo = CAMPOS[qual], mapa = {}, cab = (matriz[0] || []).map(norma);
  for (const c in alvo) { const i = cab.findIndex((x, k) => alvo[c].includes(x) && !Object.values(mapa).includes(k)); if (i >= 0) mapa[c] = i; }
  const temCab = Object.keys(mapa).length >= 2;
  if (!temCab) { /* sem cabeçalho: reconhece pelo formato do conteúdo */
    for (const c in mapa) delete mapa[c];
    const acha = (c, f) => { const n = Math.max(...matriz.map(l => l.length)); for (let i = 0; i < n; i++) if (!Object.values(mapa).includes(i) && matriz.slice(0, 8).filter(l => l[i] && f(l[i])).length >= Math.min(matriz.length, 8) * .6) { mapa[c] = i; return; } };
    if (qual === 'vtr') {
      acha('reg', x => lerReg(x)); acha('placa', x => /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/i.test(String(x).trim())); acha('tipo', x => TIPOS[String(x).toUpperCase().replace(/\s/g, '')]);
      acha('ano', x => /^(19|20)\d{2}$/.test(String(x).trim())); acha('km', x => lerNum(x) > 100 && !/[a-z]{3}/i.test(x)); acha('modelo', x => /[a-z]{2}/i.test(x));
    } else {
      acha('posto', x => /^(cel|ten|maj|cap|asp|so|[123]s|cb|s[12]|t[12m]|civil|sc|[12][º°o]?\s?ten)$/i.test(String(x).trim())); acha('val', x => lerData(x)); acha('cat', x => /^(a|a?[bcde]|acc)$/i.test(String(x).trim())); acha('guerra', x => /[a-z]{2}/i.test(x)); acha('nome', x => /[a-z]{2}/i.test(x));
    }
  }
  const val = (l, c) => mapa[c] == null ? '' : l[mapa[c]] ?? '';
  const linhas = (temCab ? matriz.slice(1) : matriz).map(l => {
    const o = {};
    if (qual === 'vtr') {
      const r = lerReg(val(l, 'reg')), t = String(val(l, 'tipo')).toUpperCase().replace(/\s/g, '').replace(/^([PCE])(\d)/, '$1-$2');
      o.g = lerNum(val(l, 'g')); o.reg = r ? r.reg : String(val(l, 'reg')).trim().toUpperCase(); o.placa = String(val(l, 'placa')).toUpperCase().replace(/[^A-Z0-9]/g, '');
      o.marca = String(val(l, 'marca')).trim(); o.modelo = String(val(l, 'modelo')).trim(); o.ano = lerNum(val(l, 'ano')) || (r ? r.ano : null); o.km = Math.round(lerNum(val(l, 'km')) || 0);
      o.comb = String(val(l, 'comb')).trim() || (r ? r.comb : ''); o.tipo = TIPOS[t] ? t : ''; o.lot = lerNum(val(l, 'lot')); o.secao = String(val(l, 'secao')).trim();
      o.crlv = lerData(val(l, 'crlv')); o.obs = String(val(l, 'obs')).trim();
    } else {
      o.posto = String(val(l, 'posto')).trim(); o.guerra = String(val(l, 'guerra')).trim(); o.nome = String(val(l, 'nome')).trim(); if (!o.guerra) o.guerra = o.nome;
      o.cat = String(val(l, 'cat')).toUpperCase().replace(/[^A-E]/g, ''); o.val = lerData(val(l, 'val')); o.bi = String(val(l, 'bi')).trim(); o.cel = lerCel(val(l, 'cel')); if (!o.cel && String(val(l, 'cel')).trim()) o.celRuim = String(val(l, 'cel')).trim();
    }
    return o;
  }).filter(o => qual === 'vtr' ? o.reg || o.placa || o.modelo : o.guerra);
  const vistos = {}, avisos = [];
  linhas.forEach((o, i) => {
    const chave = qual === 'vtr' ? o.reg || o.placa : norma(o.posto + ' ' + o.guerra);
    if (chave && vistos[chave]) avisos.push('Linha ' + (i + 1) + ': ' + (qual === 'vtr' ? chave : o.posto + ' ' + o.guerra) + ' aparece mais de uma vez.');
    vistos[chave] = 1;
    if (o.celRuim) { avisos.push(o.posto + ' ' + o.guerra + ': não entendi o celular ' + o.celRuim + '.'); } delete o.celRuim;
    if (qual === 'mot' && !o.val) avisos.push(o.posto + ' ' + o.guerra + ' está sem validade da CNH: não vai poder pegar chave.');
  });
  return { temCab, mapa, linhas, avisos };
}
/* monta uma viatura completa a partir do que veio na planilha ou no formulário */
function novaViatura(o, g, cfg) {
  const r = lerReg(o.reg), t = o.tipo || (r ? { P: 'P-2', C: 'C-1', E: 'E-21', B: 'B' }[r.grupo] : 'P-2'), b = TIPOS[t];
  return {
    id: o.id || uid('v'), g, reg: o.reg || o.placa || 'Vaga ' + g, placa: o.placa || '', marca: o.marca || '', modelo: o.modelo || b[0], ano: o.ano || (r ? r.ano : null),
    comb: o.comb || (r ? r.comb : 'Flex'), tipo: t, cnh: o.cnh || b[1], lot: o.lot || b[2], tanq: o.tanq || b[3], ref: o.ref || b[4], secao: o.secao || '', km: o.km || 0,
    estado: 'ok', baixa: null, crlv: o.crlv || '', plano: cfg.plano.map(p => ({ ...p, uKm: null, uData: '' })), cheio: null, mov: null, obs: o.obs || ''
  };
}
/* ---------- Hora digitada: 1907, 19:07, 19h07 ou 730. Só "19" vale 19:00 depois que a pessoa sai do campo (fim) ---------- */
function lerHora(t, fim) {
  const s = String(t || '').trim().replace(/[hH.,;]/, ':'), m = /^(\d{1,2}):?(\d{2})$/.exec(s) || (fim ? /^(\d{1,2}):?$/.exec(s) : null);
  return m && +m[1] < 24 && +(m[2] || 0) < 60 ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : '';
}
/* põe os dois pontos enquanto se digita */
const poeDoisPontos = t => { const n = /^\d{3,4}$/.test(t) ? t : /^\d{1,2}:\d{3}$/.test(t) ? t.replace(':', '') : ''; if (!n || n.length > 4) return t; const c = +n.slice(0, 2) > 23 ? 1 : 2; return n.slice(0, c) + ':' + n.slice(c); };
let conta = 0;
const uid = p => p + Date.now().toString(36) + (conta++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');

const R = {
  dia, iso, data, maisMin, maisDias, minEntre, diasEntre, mesMais, num, reais, dBR, hora, mesNome, quando, duracao, plural, norma, FRACAO, COMB, GRUPO, TIPOS, tipoNome, desenhoDe,
  lerReg, cnhServe, PADRAO, statusItem, piorRevisao, statusDoc, conferirSaida, conferirRetorno, nomeMot, consumo, quemEstava, cruza, sugerir, mapaMensal,
  lerTexto, lerNum, lerData, lerCel, cel, casarColunas, novaViatura, uid, lerHora, poeDoisPontos
};
if (typeof module !== 'undefined' && module.exports) module.exports = R; else fora.R = R;
})(typeof window !== 'undefined' ? window : globalThis);
