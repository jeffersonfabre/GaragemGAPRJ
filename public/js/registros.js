/* Registro de alterações: quem mudou o quê, quando, com o antes e o depois. Só o administrador vê, e só o banco escreve. */
'use strict';
const TIPOS_REG = { viaturas: 'Viatura', motoristas: 'Motorista', mov: 'Saída', ab: 'Abastecimento', pedidos: 'Pedido', avarias: 'Avaria', servicos: 'Serviço de oficina', multas: 'Multa', turnos: 'Passagem de serviço', cfg: 'Ajustes', acessos: 'Acesso' };
const CAMPOS = {
  reg: 'Registro', placa: 'Placa', marca: 'Marca', modelo: 'Modelo', tipo: 'Tipo', ano: 'Ano', comb: 'Combustível', cnh: 'CNH exigida', lot: 'Lugares', tanq: 'Tanque (litros)', ref: 'Consumo de referência', km: 'Hodômetro', crlv: 'Licenciamento', g: 'Vaga', secao: 'Seção', obs: 'Observação', plano: 'Revisões', estado: 'Situação', baixa: 'Baixa', cheio: 'Último tanque cheio', mov: 'Saída em andamento', cb: 'Tanque',
  posto: 'Posto', guerra: 'Nome de guerra', nome: 'Nome', cat: 'Categoria da CNH', val: 'Validade da CNH', cred: 'Autorizado a dirigir', bi: 'Boletim', cel: 'Celular', ativo: 'Na relação',
  motNome: 'Motorista', dest: 'Destino', miss: 'Missão', sec: 'Seção', aut: 'Autorizado por', pax: 'Passageiros', paxN: 'Nomes dos passageiros', saida: 'Saída', prev: 'Previsão', kmS: 'Hodômetro na saída', cbS: 'Tanque na saída', ckPb: 'Problemas na vistoria', obsS: 'Observação da saída', lib: 'Liberação', despS: 'Entregou a chave', salto: 'Km sem registro', retorno: 'Chegada', kmR: 'Hodômetro na chegada', cbR: 'Tanque na chegada', obsR: 'Observação da chegada', despR: 'Recebeu a chave', corr: 'Correções',
  data: 'Dia e hora', litros: 'Litros', valor: 'Valor', kml: 'Consumo (km/L)', alerta: 'Alertas', por: 'Anotado por', desc: 'Descrição', quem: 'Informado por', aberta: 'Aberta', fim: 'Resolvida em', itens: 'Itens', oficina: 'Oficina', fechada: 'Concluído em',
  num: 'Número', ida: 'Ida', volta: 'Volta', motivo: 'Motivo', decidiu: 'Decidiu', em: 'Registrado em', quando: 'Dia e hora', local: 'Local', auto: 'Auto de infração', prazo: 'Prazo', oficial: 'Oficial de dia', de: 'De', ate: 'Até', para: 'Passou para', saidas: 'Saídas', retornos: 'Retornos', rua: 'Na rua', baixadas: 'Baixadas',
  om: 'Organização', expediente: 'Fim do expediente', tolerancia: 'Tolerância de atraso (min)', avisoDoc: 'Avisar documento (dias)', avisoKm: 'Avisar revisão (km)', secoes: 'Seções atendidas', destinos: 'Destinos frequentes', checklist: 'Itens da vistoria', turno: 'Quem está de serviço', papel: 'Perfil', email: 'Usuário', desde: 'Desde', dias: 'dias', uKm: 'feita com', uData: 'feita em', n: 'Item', t: 'Quando', o: 'Problema', vtr: 'Viatura', mot: 'Motorista'
};
const INTERNOS = new Set(['id', 'mes', 'ck', 'seq', 'os', 'ped']);
const SITUACOES = { ok: 'Em uso', baixada: 'Baixada', inativa: 'Fora da carga', pendente: 'Pendente', aprovado: 'Aprovado', negado: 'Negado', cancelado: 'Cancelado', atendido: 'Atendido', ...ESTADO_MU };
const pastaDe = c => c.split('/')[0];
function valorReg(k, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return 'vazio';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (Array.isArray(v)) return v.map(x => itemReg(k, x)).join('; ');
  if (typeof v === 'object') return itemReg(k, v);
  if (k === 'mot') return B.mot[v] ? R.nomeMot(B.mot[v]) : 'outro motorista';
  if (k === 'vtr') return B.vtr[v] ? B.vtr[v].reg : 'outra viatura';
  if (/^cb[SR]?$/.test(k)) return R.FRACAO[v] || String(v);
  if (k === 'valor') return R.reais(v);
  if (k === 'cel') return R.cel(v);
  if (k === 'papel') return (PERFIS[v] || [v])[0];
  if (k === 'email') return usuarioDe(v);
  if (k === 'estado') return SITUACOES[v] || v;
  if (k === 'tipo') return R.TIPOS[v] ? R.tipoNome(v) : v;
  if (typeof v === 'number') return k === 'ano' ? String(v) : R.num(v, Number.isInteger(v) ? 0 : 2);
  const s = String(v);
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s) ? R.dBR(s) + ' ' + R.hora(s) : /^\d{4}-\d\d-\d\d$/.test(s) ? R.dBR(s) : s;
}
/* uma linha de lista ou um grupo de campos, em uma frase */
function itemReg(k, x) {
  if (x === null || typeof x !== 'object') return valorReg(k, x);
  if (k === 'checklist') return x.n + (x.c ? ' (impede a saída)' : '');
  if (k === 'plano') return [x.n, x.km ? R.num(x.km) + ' km' : '', x.dias ? x.dias + ' dias' : '', x.uKm != null ? 'feita com ' + R.num(x.uKm) + ' km' : '', x.uData ? 'feita em ' + R.dBR(x.uData) : ''].filter(Boolean).join(', ');
  return Object.entries(x).filter(([c, v]) => !INTERNOS.has(c) && c !== 'mot' && v != null && v !== '').map(([c, v]) => (CAMPOS[c] || c) + ': ' + valorReg(c, v)).join(', ') || 'vazio';
}
/* em lista, mostra só o que entrou e o que saiu */
function soDiferente(k, a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return [valorReg(k, a), valorReg(k, b)];
  const ta = a.map(x => itemReg(k, x)), tb = b.map(x => itemReg(k, x)), x = ta.filter(t => !tb.includes(t)), y = tb.filter(t => !ta.includes(t));
  return x.length || y.length ? [x.join('; ') || 'não tinha', y.join('; ') || 'retirado'] : ['outra ordem', tb.join('; ')];
}
function oQueFoi(l) {
  const c = pastaDe(l.colecao), a = l.antes || {}, d = l.depois || {}, nome = l.nome || (c === 'acessos' ? usuarioDe(l.registro) : ''), alvo = TIPOS_REG[c] + (nome && c !== 'cfg' ? c === 'pedidos' ? nome.replace(/^Pedido/, '') : ' ' + nome : '');
  if (l.acao === 'criou_senha' || (c === 'acessos' && l.acao === 'alterou' && d.email)) return 'Criou senha provisória para ' + nome;
  if (l.acao === 'trocou_senha') return 'Trocou a própria senha';
  if (c === 'mov') return (l.acao === 'criou' ? 'Registrou a saída' : l.acao === 'apagou' ? 'Apagou a saída' : a.retorno == null && d.retorno ? 'Registrou o retorno' : 'Corrigiu a saída') + ' da ' + nome;
  if (c === 'cfg') return l.acao === 'alterou' ? Object.keys({ ...a, ...d }).every(k => k === 'turno' || k === 'seq') ? 'Mudou quem está de serviço' : 'Mudou os Ajustes' : l.acao === 'criou' ? 'Abriu a garagem' : 'Apagou os Ajustes';
  if (c === 'pedidos' && l.acao === 'alterou' && d.estado) return ({ aprovado: 'Aprovou', negado: 'Negou', cancelado: 'Cancelou', atendido: 'Atendeu', pendente: 'Devolveu para análise' }[d.estado] || 'Alterou') + ' ' + alvo;
  return { criou: 'Incluiu', alterou: 'Alterou', apagou: 'Apagou' }[l.acao] + ': ' + alvo;
}
function detalheReg(l) {
  const a = l.antes || {}, d = l.depois || {}, c = pastaDe(l.colecao), todas = Object.keys({ ...a, ...d });
  const ks = todas.filter(k => !INTERNOS.has(k) && !(k === 'mot' && todas.includes('motNome')) && !(k === 'vtr' && todas.includes('reg')) && !(k === 'mov' && c !== 'viaturas'));
  const rot = k => h(c === 'ab' && k === 'posto' ? 'Posto de combustível' : CAMPOS[k] || k);
  if (l.acao === 'alterou') return ks.length ? `<dl class="muda">${ks.map(k => { const [x, y] = soDiferente(k, a[k], d[k]); return x === y ? '' : `<dt>${rot(k)}</dt><dd><span><small>Antes</small>${h(x)}</span><span><small>Depois</small>${h(y)}</span></dd>`; }).join('')}</dl>` : '';
  const o = l.antes || l.depois; if (!o) return '';
  const cheios = ks.filter(k => valorReg(k, o[k]) !== 'vazio');
  return `<details><summary>${l.acao === 'apagou' ? 'Ver o que foi apagado' : 'Ver o que foi incluído'}</summary><dl class="muda so">${cheios.map(k => `<dt>${rot(k)}</dt><dd>${h(valorReg(k, o[k]))}</dd>`).join('')}</dl></details>`;
}

/* ---------- busca e filtros ---------- */
const PAG_REG = 40;
let hist = null, vezHist = 0;
const filtroReg = () => U.reg || (U.reg = { quem: '', tipo: '', dia: '', rotina: false });
async function buscaHist(mais) {
  const vez = ++vezHist, f = filtroReg(), antes = hist;
  hist = { l: mais ? antes.l : [], pessoas: antes ? antes.pessoas : [], busca: true }; desenha();
  try {
    const [l, pessoas] = await Promise.all([Nuvem.historico({ ...f, abaixo: mais ? antes.l.at(-1).id : 0, max: PAG_REG + 1 }), antes && antes.pessoas.length ? antes.pessoas : pessoasReg()]);
    if (vez === vezHist) hist = { l: [...hist.l, ...l.slice(0, PAG_REG)], mais: l.length > PAG_REG, pessoas };
  } catch (e) { if (vez === vezHist) hist = { ...hist, busca: false, erro: e.message }; }
  if (vez === vezHist) desenha();
}
/* quem tem acesso hoje e quem já teve: o nome mais novo de cada conta */
async function pessoasReg() {
  const [hoje_, ja] = await Promise.all([Nuvem.equipe(), Nuvem.historico({ tipo: 'acessos', rotina: true, max: 1000 })]), o = new Map(hoje_.map(p => [p.email, p.nome]));
  for (const l of ja) { const e = (l.antes && l.antes.email) || l.registro; if (!o.has(e)) o.set(e, (l.nome || usuarioDe(e)) + ' (sem acesso hoje)'); }
  return [...o];
}
const nomeReg = l => l.quem_nome || (l.quem ? usuarioDe(l.quem) : 'Sistema');
TELAS.registros = {
  cab: () => '<h1>Registro de alterações</h1><p class="sub">Quem mudou o quê, e quando. Ninguém altera nem apaga esta lista</p>',
  corpo() {
    const volta = `<p class="volta"><a class="b v" href="#ajustes">Voltar aos Ajustes</a></p>`;
    if (!B.admin) return `<section>${vazio('Só o administrador vê o registro de alterações.')}</section>`;
    if (!B.eu) return `<section>${vazio('Na demonstração nada é anotado. Entre com a sua conta para ver o registro.')}${volta}</section>`;
    if (!hist) { setTimeout(() => { if (!hist) buscaHist(); }); return `<section>${vazio('Buscando o registro…')}</section>`; }
    const f = filtroReg(); let dia = '';
    const linhas = hist.l.map(l => {
      const q = R.iso(new Date(l.quando)), d = q.slice(0, 10), cab = d !== dia ? `<h3 class="dia" data-k="d${d}">${d === hoje() ? 'Hoje' : R.dBR(d)}</h3>` : ''; dia = d;
      return `${cab}<div class="lg" data-k="h${l.id}"><time>${R.hora(q)}</time><div><b>${h(oQueFoi(l))}</b><small>${h(nomeReg(l))}${l.rotina ? ' · anotação automática' : ''}</small>${detalheReg(l)}</div></div>`;
    }).join('');
    return `<section><div class="tri" id="freg">${cp('Quem mudou', selec('quem', opt([['', 'Todos'], ...hist.pessoas], f.quem), 'data-reg="quem"'))}${cp('O que mudou', selec('tipo', opt([['', 'Tudo'], ...Object.entries(TIPOS_REG)], f.tipo), 'data-reg="tipo"'))}${cp('Dia', inp('dia', f.dia, `type="date" max="${hoje()}" data-reg="dia"`))}</div>
    <label class="mk"><input type="checkbox" data-reg="rotina"${f.rotina ? ' checked' : ''}><span>Mostrar também as anotações automáticas<br><small>A viatura muda junto com cada saída e retorno, e o pedido gasta um número</small></span></label>
    ${hist.erro ? `<p class="al3">${h(hist.erro)}</p><button class="b v" data-a="histDeNovo">Tentar de novo</button>` : ''}${linhas || (hist.busca || hist.erro ? '' : vazio(f.quem || f.tipo || f.dia ? 'Nada com esses filtros.' : 'Nenhuma alteração anotada ainda.'))}${hist.busca ? vazio('Buscando…') : hist.mais ? '<button class="b v" style="margin-top:16px" data-a="histMais">Mostrar mais</button>' : ''}</section>${volta}`;
  }
};
const blocoRegistro = () => B.eu ? `<section><h2>Registro de alterações</h2><p class="nota" style="margin-bottom:12px">O que cada usuário incluiu, mudou ou apagou, com o valor de antes e o de depois.</p><a class="b" href="#registros">${ic('relogio')}Ver o registro</a></section>` : '';
Object.assign(ACOES, { histMais: () => buscaHist(true), histDeNovo: () => buscaHist() });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.reg; if (!k) return; filtroReg()[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; buscaHist(); });
addEventListener('hashchange', () => { if (location.hash === '#registros') hist = null; }); /* abre sempre com o que há de mais novo */
