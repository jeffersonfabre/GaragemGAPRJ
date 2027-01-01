/* Liga tudo. Se a página for atualizada no meio de um preenchimento, a janela volta como estava. */
'use strict';
$('#versao').textContent = 'versão ' + VERSAO;
const letra = () => document.fonts.load('600 16px "Barlow Condensed"').then(l => l.length > 0, () => false).then(ok => document.documentElement.classList.toggle('semletra', !ok));
if (document.fonts) { letra(); document.fonts.addEventListener('loadingdone', letra); }
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ u: U, f: Folha.nome && !['importar', 'comecar', 'restaurar'].includes(Folha.nome) ? { n: Folha.nome, a: Folha.arg, v: $('#folha form') ? le($('#folha form')) : {} } : null }));
async function comeca(antes) {
  if (antes && antes.u) Object.assign(U, antes.u);
  desenha();
  B.ouvintes.add(desenha);
  addEventListener('hashchange', rota);
  await B.abrir();
  rota();
  if (antes && antes.f) Folha.abre(antes.f.n, antes.f.a, antes.f.v);
  setInterval(() => { B.confereMes(); if (!document.hidden) desenha(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { B.confereMes(); desenha(); } });
}
/* Site atualizado com a aba aberta: recarrega sozinho quando a pessoa volta à aba ou está parada, nunca no meio de um preenchimento */
if (window.Nuvem) {
  let mexeu = Date.now(), olhando = false;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { mexeu = Date.now(); }, true);
  const ocupado = () => Folha.nome || [...document.querySelectorAll('input,textarea')].some(x => x === document.activeElement || (x.closest('#entrada') && x.value));
  const atualiza = async parado => {
    if (olhando || document.hidden || ocupado()) return;
    olhando = true;
    try {
      const m = /VERSAO = '([\d.]+)'/.exec(await (await fetch('js/base.js', { cache: 'no-cache' })).text());
      if (!m || m[1] === VERSAO || sessionStorage.getItem('recarreguei') === m[1] || ocupado() || (parado && Date.now() - mexeu < 60000)) return;
      sessionStorage.setItem('recarreguei', m[1]); location.reload();
    } catch { /* sem internet ou sem armazenamento: tenta na próxima */ } finally { olhando = false; }
  };
  document.addEventListener('visibilitychange', () => atualiza(false));
  setInterval(() => atualiza(true), 300000);
}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(comeca); else comeca((window.claude && window.claude.hot && window.claude.hot.data) || {});
