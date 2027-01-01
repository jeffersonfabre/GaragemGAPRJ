/* Peças usadas por todas as telas: desenho sem piscar, janela, avisos, navegação. */
'use strict';
const VERSAO = '1.8.0', NOME = 'GaragemGAPRJ';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ic = (n, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const carro = v => `<svg class="carro" viewBox="0 0 96 44" aria-hidden="true"><use href="#c-${v ? R.desenhoDe(v) : 'sedan'}"/></svg>`;
const simbolo = '<img src="img/brasao-gaprj.svg" width="1624" height="1968" alt="">'; /* brasão do GAP-RJ */
const iniciais = n => String(n || '').split(/[\s@.]+/).filter(x => /\p{L}/u.test(x) && !/^(d[aeo]s?|e)$/i.test(x)).slice(-2).map(x => x.match(/\p{L}/u)[0].toUpperCase()).join('');
const agora = () => R.iso(new Date()), hoje = () => agora().slice(0, 10);
const TELAS = {}, FOLHAS = {}, ACOES = {};
const U = { filtro: '', busca: {}, seg: {}, situ: '', tipo: '', mes: '' }; /* o que a pessoa escolheu na tela */

/* ---------- desenho: troca só o que mudou, sem perder foco nem o que está sendo digitado ---------- */
function casa(de, para) {
  if (de.nodeType !== para.nodeType || de.nodeName !== para.nodeName || (de.id || '') !== (para.id || '') || (de.nodeType === 1 && de.getAttribute('data-k') !== para.getAttribute('data-k'))) { de.replaceWith(para); return; }
  if (de.nodeType !== 1) { if (de.nodeValue !== para.nodeValue) de.nodeValue = para.nodeValue; return; }
  for (const a of [...de.attributes]) if (!para.hasAttribute(a.name) && !(a.name === 'open' && de.nodeName === 'DETAILS')) de.removeAttribute(a.name);
  for (const a of para.attributes) if (de.getAttribute(a.name) !== a.value) de.setAttribute(a.name, a.value);
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(de.nodeName)) {
    if (de !== document.activeElement) { if (de.nodeName === 'INPUT') de.value = para.getAttribute('value') || ''; else de.innerHTML = para.innerHTML; }
    return;
  }
  const a = [...de.childNodes], b = [...para.childNodes];
  b.forEach((x, i) => a[i] ? casa(a[i], x) : de.appendChild(x));
  a.slice(b.length).forEach(x => x.remove());
}
function pinta(el, html) {
  if (el._h === html) return;
  el._h = html;
  const m = document.createElement('template'); m.innerHTML = html;
  const novo = el.cloneNode(false); novo.append(m.content);
  casa(el, novo);
}

/* ---------- navegação ---------- */
let tela = 'quadro', alvo = null;
const MENU = [
  ['Operação', [['quadro', 'Quadro', 'quadro'], ['pedidos', 'Pedidos', 'pedido'], ['viaturas', 'Viaturas', 'carro'], ['motoristas', 'Motoristas', 'gente']]],
  ['Manutenção', [['oficina', 'Oficina', 'oficina'], ['combustivel', 'Combustível', 'bomba'], ['multas', 'Multas', 'auto']]],
  ['Gestão', [['relatorios', 'Relatórios', 'grafico'], ['ajustes', 'Ajustes', 'ajuste']]]
];
const ITENS = MENU.flatMap(g => g[1]);
/* perfis do site: graduado opera, oficial também decide pedidos, admin também ajusta e cuida dos acessos. Sem login (B.eu nulo), pode tudo */
const podeDecidir = () => !B.eu || B.eu.papel !== 'graduado';
const visivel = i => i[0] !== 'ajustes' || B.admin;
function rota() {
  const n = location.hash.slice(1), v = /^v(\d{1,3})$/.exec(n), antes = tela + alvo;
  if (v) { tela = 'ficha'; alvo = +v[1]; } else { tela = TELAS[n] ? n : 'quadro'; alvo = null; }
  if (Folha.nome) Folha.fecha();
  desenha();
  if (antes !== tela + alvo) { scrollTo(0, 0); const t = $('#tela'); t.classList.remove('entra'); void t.offsetWidth; t.classList.add('entra'); }
}
/* número ao lado do item do menu: só o que espera uma decisão */
const esperando = () => ({ pedidos: B.todos('ped').filter(p => p.estado === 'pendente').length, multas: B.todos('mu').filter(m => m.estado === 'identificar').length });
function plantao() {
  const t = B.cfg && B.cfg.turno;
  return `<button class="plantao" data-a="folha:turno">${t ? `<span class="av">${h(iniciais(t.nome))}</span><span><small>Graduado de dia</small>${h(t.nome)}</span>${t.oficial ? `<span class="of"><small>Oficial de dia</small>${h(t.oficial)}</span>` : ''}` : `<span class="av">${ic('pessoa')}</span><span><small>Ninguém de serviço</small>Assumir agora</span>`}</button>`;
}
function desenha() {
  const pronto = B.modo !== 'abrindo', atual = { ficha: 'viaturas', registros: 'ajustes' }[tela] || tela, n = pronto ? esperando() : {}, a = agora();
  const item = ([id, nome, i]) => `<a href="#${id}"${id === atual ? ' aria-current="page"' : ''}>${ic(i)}<span>${nome}</span>${n[id] ? `<span class="nb" aria-label="${n[id]} esperando">${n[id]}</span>` : ''}</a>`;
  const marca = `<a class="marca" href="#quadro" aria-label="${NOME}, ir para o quadro"><span class="simbolo">${simbolo}</span><span class="nome">${NOME}<small>Controle de viaturas</small></span></a>`;
  document.body.classList.toggle('sover', !!B.leitura);
  pinta($('#lado'), `${marca}<button class="b ouro grava" data-a="folha:saida">${ic('chave')}<span class="longo">Registrar saída</span><span class="curto">Saída</span></button><nav aria-label="Telas">${MENU.map(([g, l]) => `<div class="gm"><p>${g}</p>${l.filter(visivel).map(item).join('')}</div>`).join('')}</nav>${pronto ? plantao() : ''}`);
  const dia = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  pinta($('#topo-e'), `<a class="marca" href="#quadro"><span class="simbolo">${simbolo}</span>${NOME}</a><span class="data">${dia[0].toUpperCase() + dia.slice(1)}, ${R.hora(a)}</span>`);
  pinta($('#topo-d'), `<a class="ajuda" href="#ajuda"${tela === 'ajuda' ? ' aria-current="page"' : ''}>${ic('ajuda')}Como usar</a>` + (pronto ? plantao() : '') + (B.eu ? `<button class="av" data-a="folha:conta" aria-label="Sua conta: ${h(B.eu.nome || B.eu.email)}">${h(iniciais(B.eu.nome || B.eu.email) || '?')}</button>` : ''));
  if (!pronto) { pinta($('#cab'), `<h1>Quadro</h1><p class="sub">Abrindo a garagem…</p>`); pinta($('#tela'), TELAS.quadro.abrindo()); return; }
  const t = TELAS[tela];
  pinta($('#tarja'), tarja());
  pinta($('#barra'), [ITENS[0], ITENS[1]].map(item).join('') + `<button class="sai" data-a="folha:saida">${ic('chave')}Saída</button>` + item(ITENS[4]) + `<button data-a="folha:mais"${['viaturas', 'motoristas', 'combustivel', 'multas', 'relatorios', 'ajustes', 'ajuda'].includes(atual) ? ' aria-current="true"' : ''}>${ic('menu')}Mais${n.multas ? `<span class="nb" aria-label="${n.multas} multa esperando">${n.multas}</span>` : ''}</button>`);
  pinta($('#cab'), t.cab());
  pinta($('#tela'), t.corpo());
}
function tarja() {
  if (B.modo !== 'exemplo') return B.leitura ? '<p>Seu acesso é só de consulta: você vê a garagem, mas não registra.</p>' : B.atrasado ? '<p>Sem conexão com o banco. O quadro pode estar desatualizado.</p>' : '';
  if (B.leitura) return '<p><span><b>Dados de exemplo.</b> Nada fica salvo. Só quem tem acesso de edição cadastra as viaturas.</span></p>';
  if (B.motivo === 'vazio' && !B.admin) return '<p><span><b>Dados de exemplo.</b> Nada fica salvo. O administrador ainda não cadastrou as viaturas.</span></p>';
  if (B.motivo === 'vazio') return `<p><span><b>Dados de exemplo.</b> Pode testar à vontade: nada fica salvo.</span><button data-a="folha:comecar">Cadastrar as viaturas do ${h(R.PADRAO.om)}</button></p>`;
  if (B.motivo === 'visita') return '<p><span><b>Demonstração com dados fictícios.</b> Nada fica salvo.</span><button data-a="entrar">Entrar</button></p>';
  return '<p><span><b>Dados de exemplo.</b> ' + (B.motivo === 'sem-conexao' ? 'O banco não respondeu. Recarregue a página para tentar de novo.' : 'Nada fica salvo aqui. Abra com a sua conta para cadastrar as viaturas.') + '</span></p>';
}

/* ---------- avisos ---------- */
let sumir = 0, desfazer = null;
function avisa(txt, desfaz, ruim) {
  const el = $('#avisos'); desfazer = desfaz || null;
  el.innerHTML = `<p class="${ruim ? 'ruim' : ''}"><span>${h(txt)}</span>${desfaz ? '<button data-a="desfaz">Desfazer</button>' : '<button data-a="cala" aria-label="Fechar aviso">Fechar</button>'}</p>`;
  try { el.hidePopover(); el.showPopover(); } catch { /* navegador sem popover: fica fixo na página */ }
  clearTimeout(sumir); sumir = setTimeout(cala, ruim ? 9000 : 7000);
}
function cala() { const el = $('#avisos'); try { el.hidePopover(); } catch { /* idem */ } el.innerHTML = ''; desfazer = null; }
async function roda(f, botao) {
  if (botao) { if (botao.getAttribute('aria-busy') === 'true') return null; botao.setAttribute('aria-busy', 'true'); }
  try { const r = await f(); if (r && r.msg) avisa(r.msg + (r.alerta && r.alerta.length ? ' ' + r.alerta.join(' ') : ''), r.desfaz); return r; } catch (e) { avisa(e.message || 'Algo deu errado.', null, true); return null; } finally { if (botao) botao.removeAttribute('aria-busy'); }
}

/* ---------- janela: um formulário por vez ---------- */
const SO_LER = new Set(['rapida', 'mais', 'conta', 'senha', 'pdf']);
const Folha = {
  nome: null, arg: '',
  abre(nome, arg = '', valores) {
    const f = FOLHAS[nome], dlg = $('#folha'); if (!f) return;
    if (B.leitura && B.modo !== 'exemplo' && !SO_LER.has(nome)) { avisa('Seu acesso é só de consulta. Quem registra é o graduado de dia.', null, true); return; }
    const c = f.monta(arg); if (!c) return;
    this.nome = nome; this.arg = arg; cala();
    dlg.innerHTML = `<form novalidate autocomplete="off"><header>${c.carro ? carro(c.carro) : ''}<div><h2 id="folha-t" tabindex="-1" autofocus>${c.titulo}</h2>${c.sub ? `<p>${c.sub}</p>` : ''}</div><button type="button" class="fx" data-a="fecha" aria-label="Fechar">${ic('x')}</button></header>
      <div class="cf">${c.corpo}</div>${c.botao || c.antes ? `<div class="pe-f"><p class="erro" role="alert" hidden></p><div class="bt">${c.antes || ''}${c.botao ? `<button class="b ${c.cor || ''}" id="f-envia">${c.botao}</button>` : ''}</div></div>` : ''}</form>`;
    const form = $('form', dlg);
    if (valores) repoe(form, valores);
    form.addEventListener('input', ev => { this.erro(''); if (f.muda) f.muda(form, arg, ev); });
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); if (!f.envia) return;
      const b = $('#f-envia'); if (b.getAttribute('aria-busy') === 'true' || b.disabled) return;
      b.setAttribute('aria-busy', 'true'); this.erro('');
      try { conferemDH(form); const r = await f.envia(form, arg); if (r === false) return; this.fecha(); if (r && r.msg) avisa(r.msg + (r.alerta && r.alerta.length ? ' ' + r.alerta.join(' ') : ''), r.desfaz); if (r && r.depois) r.depois(); } catch (e) { this.erro(e.message || 'Algo deu errado.'); } finally { b.removeAttribute('aria-busy'); }
    });
    if (!dlg.open) dlg.showModal();
    if (f.muda) f.muda(form, arg, null);
  },
  fecha() { const d = $('#folha'); this.nome = null; if (d.open) d.close(); d.innerHTML = ''; },
  erro(t) { const e = $('#folha .erro'); if (e) { e.textContent = t; e.hidden = !t; } }
};
function le(form) { const o = {}; for (const [k, v] of new FormData(form)) if (!(v instanceof File)) o[k] = k in o ? [].concat(o[k], v) : v; return o; }
function repoe(form, val) {
  for (const el of form.elements) {
    if (!el.name || !(el.name in val) || el.type === 'file') continue;
    const v = [].concat(val[el.name]);
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = v.includes(el.value); else el.value = v[0];
  }
  $$('[data-dh]', form).forEach(mostraDH);
}

/* ---------- campos ---------- */
const cp = (rot, ctl, dica, cls = '') => `<label class="cp ${cls}"><span>${rot}</span>${ctl}${dica ? `<small>${dica}</small>` : ''}</label>`;
const inp = (n, v = '', x = '') => `<input id="f-${n}" name="${n}" value="${h(v)}" ${x}>`;
const numero = 'inputmode="numeric" pattern="[0-9.]*"', decimal = 'inputmode="decimal"';
const area = (n, v = '', x = '') => `<textarea id="f-${n}" name="${n}" ${x}>${h(v)}</textarea>`;
const opt = (l, sel) => l.map(([v, t, d]) => `<option value="${h(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}${d ? ' disabled' : ''}>${h(t)}</option>`).join('');
const selec = (n, miolo, x = '') => `<select id="f-${n}" name="${n}" ${x}>${miolo}</select>`;
const cpCel = (v, dica = 'Com DDD') => cp('Celular', inp('cel', R.cel(v), 'type="tel" inputmode="tel" autocomplete="off" maxlength="20"'), dica);
const leCel = t => { const n = R.lerCel(t); if (!n && String(t || '').trim()) throw new Error('Confira o celular: DDD e 9 algarismos, como (21) 98765-4321.'); return n; };
const ligaCel = (n, rot = '') => n ? `<a href="tel:+55${n}">${rot}${R.cel(n)}</a>` : '';
const lista = (id, l) => `<datalist id="${id}">${[...new Set(l.filter(Boolean))].slice(0, 80).map(x => `<option value="${h(x)}">`).join('')}</datalist>`;
const grupo = (t, l, sel) => l.length ? `<optgroup label="${h(t)}">${opt(l, sel)}</optgroup>` : '';
const tanque = (v, rot = 'Combustível') => `<div class="gas"><div class="lin"><b>${rot}</b><output id="f-cb-t">${R.FRACAO[v]}</output></div><input type="range" id="f-cb" name="cb" min="0" max="8" step="1" value="${v}" style="--p:${v * 12.5}%" aria-label="${rot}, em oitavos do tanque"><div class="esc"><span>Vazio</span><span>1/2</span><span>Cheio</span></div></div>`;
document.addEventListener('input', e => { if (e.target.id === 'f-cb') { e.target.style.setProperty('--p', e.target.value * 12.5 + '%'); $('#f-cb-t').textContent = R.FRACAO[e.target.value]; e.target.setAttribute('aria-valuetext', R.FRACAO[e.target.value]); } });
const horaAgora = (rot, n) => `<details><summary>${rot}: agora (mudar)</summary>${diaHora(n, '', rot)}</details>`;

/* ---------- dia e hora: o dia pelo calendário, a hora digitada. O valor que vale é o do campo escondido ---------- */
const diaHora = (n, v, rot, dia = hoje()) => `<span class="dh" data-dh><input type="hidden" id="f-${n}" name="${n}" value="${h(v || '')}"><input type="date" value="${v ? v.slice(0, 10) : dia}" aria-label="${rot}: dia"><input class="hr" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="hh:mm" value="${v ? v.slice(11, 16) : ''}" aria-label="${rot}: hora, 4 números"></span>`;
const cpDH = (rot, ...x) => `<div class="cp"><span>${rot}</span>${diaHora(x[0], x[1], rot, x[2])}</div>`;
let juntando = null;
function juntaDH(el, fim) {
  const [val, dia, hr] = el.children, t = R.lerHora(hr.value, fim), novo = dia.value && t ? dia.value + 'T' + t : '';
  if (fim && t) hr.value = t;
  el.dataset.falta = novo || (!hr.value.trim() && dia.value === dia.defaultValue) ? '' : !hr.value.trim() ? 'Digite a hora.' : !t ? 'Confira a hora: digite 4 números, como 1907.' : 'Escolha o dia.';
  if (val.value !== novo) { val.value = novo; juntando = el; try { val.dispatchEvent(new Event('input', { bubbles: true })); } finally { juntando = null; } }
}
function mostraDH(el) { const [val, dia, hr] = el.children; if (val.value) { dia.value = val.value.slice(0, 10); hr.value = val.value.slice(11, 16); } el.dataset.falta = ''; }
function conferemDH(form) { for (const el of $$('[data-dh]', form)) { juntaDH(el, true); if (el.dataset.falta) { const d = el.closest('details'); if (d) d.open = true; el.children[2].focus(); throw new Error(el.dataset.falta); } } }
/* na captura, para o valor já estar pronto quando a janela reage ao que foi digitado */
document.addEventListener('input', e => {
  const el = e.target.closest && e.target.closest('[data-dh]'); if (!el) return;
  if (e.target.type === 'hidden') { if (juntando !== el) mostraDH(el); return; }
  if (e.target.classList.contains('hr') && !/^delete/.test(e.inputType || '') && e.target.selectionStart === e.target.value.length) e.target.value = R.poeDoisPontos(e.target.value);
  juntaDH(el);
}, true);
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-dh]'); if (el && e.target.type !== 'hidden') juntaDH(el, true); }, true);

/* ---------- consultas que várias telas usam ---------- */
const ativas = () => B.todos('vtr').filter(v => v.estado !== 'inativa').sort((a, b) => a.g - b.g);
const porReg = g => ativas().find(v => v.g === g);
const emUso = () => Object.fromEntries(B.todos('vtr').filter(v => v.mov).map(v => [v.mov.mot, v]));
const avariasDe = id => B.todos('av').filter(a => a.vtr === id && a.aberta);
const mesesVivos = () => Object.keys(B.mov).sort();
const atrasada = (v, a) => v.mov && R.maisMin(v.mov.prev, B.cfg.tolerancia) < a;
const reservaDe = (id, a) => B.todos('ped').filter(p => p.estado === 'aprovado' && p.vtr === id && p.volta > a && p.ida < R.maisMin(a, 720)).sort((x, y) => x.ida < y.ida ? -1 : 1)[0];
const situacao = (v, a = agora()) => v.estado === 'baixada' ? ['baixada', 'Baixada', 'oficina'] : v.mov ? (atrasada(v, a) ? ['atr', 'Atrasada', 'relogio'] : ['rua', 'Na rua', 'rota']) : ['ok', 'Na garagem', 'chave'];
const pilula = v => { const [c, t, i] = situacao(v); return `<span class="pil ${c}">${ic(i)}${t}</span>`; };
const destinos = () => [...B.cfg.destinos, ...B.dosMeses('mov', mesesVivos()).map(m => m.dest)];
const secoes = () => [...B.cfg.secoes, ...B.todos('ped').map(p => p.sec)];
const missoes = () => B.dosMeses('mov', mesesVivos()).map(m => m.miss);
const kmDoMes = mes => { const o = {}; for (const m of Object.values(B.mov[mes] || {})) if (m.kmR != null) o[m.vtr] = (o[m.vtr] || 0) + m.kmR - m.kmS; return o; };
const vazio = t => `<p class="vazio">${t}</p>`;
const seg = (id, l) => `<div class="seg" role="group">${l.map(([v, t]) => `<button data-a="seg:${id}:${v}" aria-pressed="${(U.seg[id] || l[0][0]) === v}">${t}</button>`).join('')}</div>`;

/* ---------- cliques ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const [nome, ...arg] = b.dataset.a.split(':');
  if (ACOES[nome]) { e.preventDefault(); ACOES[nome](...arg, b); }
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.u; if (!k) return;
  if (k.startsWith('busca.')) U.busca[k.slice(6)] = e.target.value; else U[k] = e.target.value;
  desenha();
});
Object.assign(ACOES, {
  folha: (nome, arg) => Folha.abre(nome, typeof arg === 'string' ? arg : ''),
  fecha: () => Folha.fecha(),
  cala,
  desfaz: async () => { const f = desfazer; cala(); if (f) await roda(async () => { await f(); return { msg: 'Desfeito.' }; }); },
  seg: (id, v) => { U.seg[id] = v; desenha(); },
  filtro: v => { U.filtro = U.filtro === v ? '' : v; desenha(); },
  pula: () => { const t = $('#tela'); t.tabIndex = -1; t.focus(); }
});
$('#folha').addEventListener('cancel', () => { Folha.nome = null; });
$('#folha').addEventListener('click', e => { if (e.target.id === 'folha') Folha.fecha(); });
