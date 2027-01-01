/* Entrada do site: quem é a pessoa, o que o perfil dela pode e, para o administrador, quem mais tem acesso.
   Só existe no site. Na página do Claude, quem abre já entrou com a própria conta. */
'use strict';
const PERFIS = {
  graduado: ['Graduado de dia', 'Registra saída, retorno, pedido, oficina e combustível'],
  oficial: ['Oficial de dia', 'Faz o mesmo e decide os pedidos'],
  admin: ['Administrador', 'Faz tudo, muda os ajustes e cria os acessos']
};
const local = e => String(e || '').endsWith(Nuvem.DOMINIO), usuarioDe = e => local(e) ? e.slice(0, -Nuvem.DOMINIO.length).replace(/=(?=[^=]*$)/, '@') : e;
const campoSenha = (n, rot, auto, dica = '') => `<div class="cp"><label for="f-${n}">${rot}</label><span class="senha"><input id="f-${n}" name="${n}" type="password" autocomplete="${auto}" maxlength="72" autocapitalize="none" spellcheck="false"><button type="button" data-a="olho:f-${n}" aria-label="Mostrar a senha" aria-pressed="false">${ic('olho')}</button></span>${dica ? `<small>${dica}</small>` : ''}</div>`;
function confereSenha(d) {
  if (d.nova.length < 8) throw new Error('Use pelo menos 8 letras ou números.');
  if (d.nova !== d.repete) throw new Error('As duas senhas não estão iguais.');
}

const Entrada = {
  passo: '', conta: '', google: false,
  vagas: [['sedan'], ['suv'], ['picape', 1], ['van'], ['ambulancia'], ['micro'], ['sedan', 1], ['furgao'], ['caminhao'], ['moto'], ['bau'], ['onibus', 1]],
  html() {
    const erro = '<p class="erro" role="alert" hidden></p>', bt = t => `<button class="b" id="e-envia">${t}</button>`;
    const passo = {
      entrar: () => `<h1>Entrar</h1><p>Use o acesso que o administrador criou para você.</p>
        ${cp('Usuário ou e-mail', '<input id="f-usuario" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254">')}${campoSenha('senha', 'Senha', 'current-password')}${erro}${bt('Entrar')}
        ${this.google ? '<button type="button" class="b v" data-a="google">Entrar com o Google</button>' : ''}<button type="button" class="lk" data-a="visita">Ver com dados de exemplo</button>`,
      senha: () => `<h1>Crie a sua senha</h1><p>A senha provisória só serve para a primeira entrada.</p>${campoSenha('nova', 'Nova senha', 'new-password', 'Pelo menos 8 letras ou números')}${campoSenha('repete', 'Repita a nova senha', 'new-password')}${erro}${bt('Guardar e entrar')}<button type="button" class="lk" data-a="sair">Sair</button>`,
      semacesso: () => `<h1>Conta sem acesso</h1><p><b>${h(this.conta)}</b> ainda não foi liberada nesta garagem. Peça ao administrador para incluir este e-mail em Ajustes, Acessos.</p>${erro}${bt('Tentar de novo')}<button type="button" class="b v" data-a="sair">Entrar com outra conta</button>`,
      semrede: () => `<h1>Sem conexão</h1><p>O quadro só abre com os dados de agora. Confira a internet e tente de novo.</p>${erro}${bt('Tentar de novo')}<button type="button" class="lk" data-a="sair">Entrar com outra conta</button>`
    }[this.passo]();
    return `<div class="ent-lado" aria-hidden="true"><span class="marca"><span class="simbolo">${simbolo}</span><span>${NOME}<small>Controle de viaturas do ${h(R.PADRAO.om)}</small></span></span><div class="ent-vagas">${this.vagas.map(([d, rua], i) => `<span class="${rua ? 'rua' : ''}"><i>${i + 1}</i><svg class="carro" viewBox="0 0 96 44"><use href="#c-${d}"/></svg></span>`).join('')}</div></div>
      <main class="ent-form"><form novalidate>${passo}</form><footer><img src="img/domdevlabs-logo.webp" width="116" height="96" alt="DomDevLabs"><p>${NOME} versão ${VERSAO}<br>Desenvolvido por DomDevLabs<br><a href="mailto:domdevlabs@gmail.com">domdevlabs@gmail.com</a></p></footer></main>`;
  },
  mostra(passo = 'entrar', erro = '') {
    this.passo = passo; document.body.classList.add('fora');
    const el = $('#entrada'); el.innerHTML = this.html(); this.erro(erro); scrollTo(0, 0);
    const c = $('input', el) || $('#e-envia'); if (c && matchMedia('(pointer: fine)').matches) c.focus();
    if (passo === 'entrar' && !this.google && Nuvem.pronta) Nuvem.googleLigado().then(ok => { if (ok && this.passo === 'entrar' && document.body.classList.contains('fora')) { this.google = true; $('#e-envia').insertAdjacentHTML('afterend', '<button type="button" class="b v" data-a="google">Entrar com o Google</button>'); } });
  },
  some() { document.body.classList.remove('fora'); $('#entrada').innerHTML = ''; this.passo = ''; },
  erro(t) { const e = $('#entrada .erro'); if (e) { e.textContent = t; e.hidden = !t; } },
  async continua() {
    let s, eu;
    try { s = await Nuvem.sessao(); } catch (e) { return this.mostra(e.semRede ? 'semrede' : 'entrar', e.semRede ? '' : e.message); }
    if (!s) return this.mostra();
    if (s.user.user_metadata && s.user.user_metadata.trocar_senha) return this.mostra('senha');
    try { eu = await Nuvem.quemSou(s.user.email); if (eu) await Nuvem.prepara(B.colecoes()); } catch { return this.mostra('semrede'); }
    if (!eu) { this.conta = s.user.email; return this.mostra('semacesso'); }
    B.eu = { ...eu, email: s.user.email }; B.admin = eu.papel === 'admin';
    await B.ligar(Nuvem.db()); Nuvem.liga();
    this.some(); desenha();
  }
};

B.abrir = async () => {
  const q = new URLSearchParams(location.search);
  if (q.has('demo')) return B.exemplo('visita');
  if (!Nuvem.pronta) return Entrada.mostra('entrar', 'A página não carregou inteira. Recarregue.');
  Nuvem.aoSair(() => location.replace(location.pathname));
  if (q.has('error')) { history.replaceState(null, '', location.pathname); return Entrada.mostra('entrar', 'O Google não confirmou a entrada. Tente de novo.'); }
  return Nuvem.temEntrada() || q.has('code') ? Entrada.continua() : Entrada.mostra();
};
$('#entrada').addEventListener('input', () => Entrada.erro(''));
$('#entrada').addEventListener('submit', async ev => {
  ev.preventDefault();
  const b = $('#e-envia'), d = le(ev.target); if (b.getAttribute('aria-busy') === 'true') return;
  b.setAttribute('aria-busy', 'true'); Entrada.erro('');
  try {
    if (Entrada.passo === 'entrar') { if (!d.usuario.trim() || !d.senha) throw new Error('Digite o usuário e a senha.'); await Nuvem.entra(d.usuario, d.senha); }
    if (Entrada.passo === 'senha') { confereSenha(d); await Nuvem.novaSenha(d.nova); location.hash = '#ajuda'; }
    await Entrada.continua();
  } catch (e) { Entrada.erro(e.message); } finally { b.removeAttribute('aria-busy'); }
});

/* ---------- a própria conta ---------- */
FOLHAS.conta = {
  monta() {
    const e = B.eu; if (!e) return null;
    return { titulo: h(e.nome), sub: PERFIS[e.papel][0], corpo: `<dl><dt>${local(e.email) ? 'Usuário' : 'E-mail'}</dt><dd>${h(usuarioDe(e.email))}</dd><dt>Pode</dt><dd>${PERFIS[e.papel][1]}</dd></dl><div class="lista-menu">${local(e.email) ? `<button type="button" data-a="folha:senha">${ic('cadeado')}Trocar a senha</button>` : ''}<a href="#ajuda">${ic('ajuda')}Como usar</a><button type="button" data-a="sair">${ic('sair')}Sair</button></div>` };
  }
};
FOLHAS.senha = {
  monta: () => ({ titulo: 'Trocar a senha', sub: 'Vale na próxima entrada', botao: 'Guardar', corpo: campoSenha('nova', 'Nova senha', 'new-password', 'Pelo menos 8 letras ou números') + campoSenha('repete', 'Repita a nova senha', 'new-password') }),
  async envia(f) { const d = le(f); confereSenha(d); await Nuvem.novaSenha(d.nova); return { msg: 'Senha trocada.' }; }
};

/* ---------- acessos: só o administrador ---------- */
let acessos = null, buscando = false, entrega = null;
async function buscaAcessos() { buscando = true; try { acessos = await Nuvem.equipe(); } catch (e) { acessos = []; avisa(e.message, null, true); } finally { buscando = false; } desenha(); }
function blocoAcessos() {
  if (!B.eu || !B.admin) return '';
  if (!acessos && !buscando) buscaAcessos();
  return `<section><div class="tit"><h2>Acessos</h2><button class="b" data-a="folha:pessoa">${ic('novapessoa')}Novo acesso</button></div>${!acessos ? vazio('Buscando os acessos…') : acessos.map(p => `<button class="r com" data-k="${h(p.email)}" data-a="folha:pessoa:${h(p.email)}"><span class="av suave">${h(iniciais(p.nome) || '?')}</span><div><b style="font-weight:600">${h(p.nome)}</b><small>${h(usuarioDe(p.email))}</small></div><span class="pil ${p.papel === 'graduado' ? '' : 'rua'}">${PERFIS[p.papel][0]}</span></button>`).join('')}</section>`;
}
const sugere = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ de dia$/, '').trim().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').slice(0, 30);
FOLHAS.pessoa = {
  monta(email) {
    const p = (acessos || []).find(x => x.email === email), eu = p && p.email === B.eu.email, sel = p ? p.papel : 'graduado';
    return {
      titulo: p ? h(p.nome) : 'Novo acesso', sub: p ? h(usuarioDe(p.email)) : 'Pode ser um por pessoa ou um por função', botao: p ? 'Guardar' : 'Criar acesso', antes: p && !eu ? `<button type="button" class="b p" data-a="tiraAcesso:${h(p.email)}">Tirar o acesso</button>` : '',
      corpo: `${cp('Nome', inp('nome', p ? p.nome : '', 'maxlength="80"'), 'Posto e nome de guerra. É o que sai nos registros')}${eu ? '' : cpCel(p && p.celular, 'Com DDD. É para onde vai a senha, pelo WhatsApp')}
      ${p ? '' : cp('Usuário ou e-mail', '<input id="f-usuario" name="usuario" maxlength="200" autocapitalize="none" spellcheck="false" autocomplete="off">', 'É com ele que a pessoa entra. Se for o e-mail, você também pode mandar a senha por lá')}
      ${eu ? '<p><small>O seu próprio perfil só outro administrador muda.</small></p>' : `<fieldset><legend>Perfil</legend>${Object.entries(PERFIS).map(([id, [t, d]]) => `<label class="mk"><input type="radio" name="papel" value="${id}"${id === sel ? ' checked' : ''}><span><b>${t}</b><br><small>${d}</small></span></label>`).join('')}</fieldset>`}
      ${p && !eu ? `<div class="cartaz"><span><b>Senha</b></span><span>${local(p.email) ? 'Esqueceu a senha ou perdeu a provisória? Crie outra e entregue à pessoa. A antiga para de valer.' : 'Esta pessoa ainda não tem senha da garagem. Crie uma provisória: ela passa a entrar com este mesmo e-mail e a senha nova.'}</span><button type="button" class="b v" style="justify-self:start" data-a="outraSenha:${h(p.email)}">${ic('cadeado')}Criar senha provisória</button></div>` : ''}`
    };
  },
  muda(f, email, ev) { if (email || !ev || !f.usuario) return; if (ev.target.name === 'usuario') f.usuario.dataset.meu = '1'; else if (ev.target.name === 'nome' && !f.usuario.dataset.meu) f.usuario.value = sugere(f.nome.value); },
  async envia(f, email) {
    const d = le(f), nome = d.nome.trim(), celular = leCel(d.cel) || null; if (!nome) throw new Error('Informe o nome.');
    if (email) { await Nuvem.muda(email, d.papel ? { nome, papel: d.papel, celular } : { nome }); await buscaAcessos(); if (email === B.eu.email) { B.eu.nome = nome; desenha(); } return { msg: nome + ' atualizado.' }; }
    const u = d.usuario.trim().toLowerCase(); if (!u) throw new Error('Informe o usuário.');
    entrega = { nome, celular, ...await Nuvem.conta('criar', { usuario: u, nome, papel: d.papel, celular }) }; await buscaAcessos();
    return { depois: () => Folha.abre('entrega') };
  }
};
const recado = () => `${entrega.nome}, este é o seu acesso ao ${NOME}, o controle de viaturas do ${R.PADRAO.om}.\n\nEndereço: ${location.origin}\nUsuário: ${entrega.usuario}\nSenha provisória: ${entrega.senha}\n\nNa primeira entrada, o site pede para você criar a sua senha. Depois, para trocar, toque nas suas iniciais, no alto da tela, e em Trocar a senha.`;
/* No celular, wa.me abre o aplicativo. No computador, um site não alcança uma aba que não abriu, e o WhatsApp Web, pelo que outros sistemas relatam, corta a ligação com a aba
   que abrimos (Cross-Origin-Opener-Policy), então cada link vira outra aba. Por isso ali o principal é copiar e colar na conversa já aberta. */
const noComputador = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
function botoesZap() {
  const t = encodeURIComponent(recado()), n = entrega.celular ? '55' + entrega.celular : '', fone = n ? 'phone=' + n + '&' : '';
  if (!noComputador()) return `<a class="b" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${t}">${ic('sobe')}Enviar por WhatsApp</a>`;
  return `<button type="button" class="b" data-a="copiaZap">${ic('copiar')}Copiar para o WhatsApp aberto</button><a class="b v" href="whatsapp://send?${fone}text=${t}">${ic('sobe')}Aplicativo do WhatsApp</a><a class="b v" target="_blank" rel="noopener" href="https://web.whatsapp.com/send?${fone}text=${t}">${ic('sobe')}WhatsApp em outra aba</a>`;
}
const contato = () => entrega.celular ? 'a conversa com ' + R.cel(entrega.celular) : 'a conversa da pessoa';
FOLHAS.entrega = {
  monta: () => entrega && ({
    titulo: 'Entregue este acesso', sub: h(entrega.nome), corpo: `<div class="cartaz entrega"><small>Endereço</small><b>${h(location.host)}</b><small>Usuário</small><b>${h(entrega.usuario)}</b><small>Senha provisória</small><b class="cod">${h(entrega.senha)}</b></div><div class="chips">${botoesZap()}${entrega.usuario.includes('@') && entrega.email !== 'enviado' ? `<a class="b v" href="mailto:${encodeURIComponent(entrega.usuario)}?subject=${encodeURIComponent('Seu acesso ao ' + NOME)}&body=${encodeURIComponent(recado())}">${ic('carta')}Enviar por e-mail</a>` : ''}${noComputador() ? '' : `<button type="button" class="b v" data-a="copiaAcesso">${ic('copiar')}Copiar</button>`}</div>${entrega.email === 'enviado' ? `<p role="status">${ic('ok')} E-mail enviado para ${h(entrega.usuario)}.</p>` : entrega.email === 'falhou' ? '<p class="al3" role="status">O e-mail automático não saiu. Use o botão Enviar por e-mail.</p>' : ''}<p>${noComputador() ? `Com o WhatsApp já aberto em uma aba: copie, abra lá ${contato()} e tecle Ctrl + V. ` : entrega.celular ? `O WhatsApp abre na conversa com ${R.cel(entrega.celular)}, com a mensagem pronta. ` : ''}Envie só para a própria pessoa. Na primeira entrada, o site pede que ela crie a senha dela, e a provisória para de valer.</p><p><small>Esta senha não aparece de novo. Se perder, abra o nome da pessoa em Acessos e crie outra.</small></p>`
  })
};

Object.assign(ACOES, {
  entrar: () => Entrada.mostra(),
  visita: () => { Entrada.some(); B.exemplo('visita'); desenha(); },
  google: b => { b.setAttribute('aria-busy', 'true'); Nuvem.google().catch(e => { b.removeAttribute('aria-busy'); Entrada.erro(e.message); }); },
  sair: async () => { await Nuvem.sai(); location.replace(location.pathname); },
  olho: (id, b) => { const c = document.getElementById(id), ver = c.type === 'password'; c.type = ver ? 'text' : 'password'; b.setAttribute('aria-pressed', ver); b.setAttribute('aria-label', ver ? 'Esconder a senha' : 'Mostrar a senha'); b.innerHTML = ic(ver ? 'olhof' : 'olho'); },
  tiraAcesso: (email, b) => roda(async () => {
    const p = acessos.find(x => x.email === email); if (b.dataset.certeza !== '1') { b.dataset.certeza = '1'; b.textContent = 'Toque de novo para tirar'; return null; }
    if (local(email)) await Nuvem.conta('remover', { email }); else await Nuvem.tira(email);
    Folha.fecha(); await buscaAcessos(); return { msg: p.nome + ' não entra mais.' };
  }, b),
  outraSenha: (email, b) => roda(async () => { const p = acessos.find(x => x.email === email), c = b.form && b.form.elements.cel, celular = c ? leCel(c.value) || null : p.celular;
    if (celular !== (p.celular || null)) await Nuvem.muda(email, { celular }); /* o número digitado agora vale, mesmo sem tocar em Guardar */
    entrega = { nome: p.nome, celular, ...await Nuvem.conta(local(email) ? 'senha' : 'converter', { email }) }; await buscaAcessos(); Folha.abre('entrega'); return null; }, b),
  copiaZap: b => roda(async () => { await navigator.clipboard.writeText(recado()); return { msg: `Copiado. Na aba do WhatsApp, abra ${contato()} e tecle Ctrl + V.` }; }, b),
  copiaAcesso: b => roda(async () => { await navigator.clipboard.writeText(recado()); return { msg: 'Acesso copiado.' }; }, b)
});
