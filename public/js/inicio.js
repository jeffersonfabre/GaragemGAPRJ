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
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(comeca); else comeca((window.claude && window.claude.hot && window.claude.hot.data) || {});
