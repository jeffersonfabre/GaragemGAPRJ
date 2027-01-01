/* Banco e login do site (window.Nuvem), no Supabase.
   Nuvem.db() tem a mesma interface do banco da página do Claude (doc, collection) e mais lote(), que grava vários registros de uma vez: tudo ou nada.
   O que as telas usam fica na memória. As mudanças dos outros chegam na hora pelo Realtime; de tempos em tempos o site também pergunta
   o que mudou, para funcionar em rede que bloqueia conexão permanente. */
(function () {
'use strict';
const { url, chave } = window.CONFIG, DOMINIO = '@garagemgaprj.invalid'; /* quem entra por usuário e senha, sem e-mail */
const comPrazo = (u, o = {}) => fetch(u, { ...o, signal: o.signal || (AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined) });
const sb = window.supabase ? window.supabase.createClient(url, chave, { auth: { flowType: 'pkce', storageKey: 'garagemgaprj' }, global: { fetch: comPrazo } }) : null;

/* resposta com erro vira exceção com um código que B.tenta conhece; frase escrita no banco vai inteira para a tela */
function certo(r) {
  const e = r.error; if (!e) return r;
  const m = String(e.message || ''), c = String(e.code || '');
  const code = c === '23505' ? 'ja_na_rua' : c === '42501' ? 'sem_permissao' : r.status === 401 || /^PGRST30/.test(c) ? 'sessao' : r.status === 429 ? 'resource_exhausted' : !r.status || r.status >= 500 ? 'unavailable' : 'recusado';
  throw Object.assign(new Error(m), { code, dito: c === '42501' && !/permission denied|row-level/.test(m) ? m : '' });
}

/* ---------- memória do que está na tela ---------- */
const PAGINA = 1000;
const memoria = new Map(); /* coleção → código → { d: dados ou null, v: versão } */
const buscas = new Map(); /* coleção → promessa da primeira leitura */
const ouvintes = new Map(), fila = new Set();
let marca = 0, canal = null, noAr = false, caiu = false, relogio = 0, avisar = 0, conferindo = null;
const separa = p => { const s = p.split('/'), id = s.pop(); return [s.filter(x => x !== 'itens').join('/'), id]; };
const foto = (id, d) => ({ id, exists: !!d, data: () => d || undefined, metadata: { fromCache: false, hasPendingWrites: false } });

async function le(colecoes, desde, soVivos) {
  const l = [];
  for (let v = desde; ;) {
    let q = sb.from('gar_registros').select('colecao,id,dados,versao').in('colecao', colecoes).gt('versao', v).order('versao').limit(PAGINA);
    if (soVivos) q = q.not('dados', 'is', null);
    const { data } = certo(await q);
    l.push(...data);
    if (data.length < PAGINA) return l;
    v = data[data.length - 1].versao;
  }
}
/* fica com a versão mais nova, venha ela da busca, do Realtime ou da própria gravação */
function guarda(linhas) {
  for (const x of linhas) {
    const m = memoria.get(x.colecao), v = Number(x.versao); if (!m || (m.has(x.id) && m.get(x.id).v >= v)) continue;
    m.set(x.id, { d: x.dados, v }); fila.add(x.colecao);
  }
  if (fila.size && !avisar) avisar = setTimeout(() => { avisar = 0; const l = [...fila]; fila.clear(); for (const c of l) for (const o of ouvintes.get(c) || []) o.f(); });
}
function traz(colecoes) {
  const novas = colecoes.filter(c => !buscas.has(c));
  if (novas.length) {
    for (const c of novas) memoria.set(c, new Map());
    const p = le(novas, 0, true).then(l => { guarda(l); return Math.max(0, ...l.map(x => Number(x.versao))); });
    for (const c of novas) buscas.set(c, p);
    p.catch(() => { for (const c of novas) { buscas.delete(c); memoria.delete(c); } });
  }
  return Promise.all(colecoes.map(c => buscas.get(c)));
}
function escuta(c, f, erro) {
  const o = { f, erro };
  if (!ouvintes.has(c)) ouvintes.set(c, new Set());
  ouvintes.get(c).add(o);
  traz([c]).then(() => { if (ouvintes.get(c).has(o)) f(); }, () => erro && erro());
  return () => ouvintes.get(c).delete(o);
}
/* pergunta só o que mudou desde a última vez */
function confere() {
  if (!conferindo && memoria.size) conferindo = (async () => {
    try {
      const l = await le([...memoria.keys()], marca);
      guarda(l); for (const x of l) marca = Math.max(marca, Number(x.versao));
      if (caiu) { caiu = false; for (const s of ouvintes.values()) for (const o of s) o.f(); }
    } catch { caiu = true; if (canal) agenda(); for (const s of ouvintes.values()) for (const o of s) if (o.erro) o.erro(); }
  })().finally(() => { conferindo = null; });
  return conferindo;
}
const agenda = () => { clearTimeout(relogio); relogio = setTimeout(async () => { if (!document.hidden) await confere(); if (canal) agenda(); }, noAr && !caiu ? 60000 : 10000); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && canal) confere(); });
addEventListener('online', () => { if (canal) confere(); });

async function lote(itens) {
  const l = itens.map(([p, d]) => { const [c, id] = separa(p); return { c, id, d }; });
  const { data } = certo(await sb.rpc('gar_gravar', { p_itens: l }));
  guarda(l.map((x, i) => ({ colecao: x.c, id: x.id, dados: x.d, versao: data[i] })));
}
const db = {
  lote,
  doc(p) {
    const [c, id] = separa(p);
    return {
      id, path: p, set: d => lote([[p, d]]), delete: () => lote([[p, null]]),
      async get() { const { data } = certo(await sb.from('gar_registros').select('dados').eq('colecao', c).eq('id', id).maybeSingle()); return foto(id, data && data.dados); },
      async acquire({ holder, ttlMs }) { return { acquired: certo(await sb.rpc('gar_reservar', { p_chave: p, p_dono: holder, p_ms: ttlMs })).data === true }; },
      onSnapshot: (f, erro) => escuta(c, () => { const x = memoria.get(c).get(id); f(foto(id, x && x.d)); }, erro)
    };
  },
  collection(p, o = {}) {
    const [c] = separa(p + '/_');
    const monta = l => {
      if (o.campo) l.sort((a, b) => (a.data()[o.campo] < b.data()[o.campo] ? -1 : 1) * (o.sentido === 'desc' ? -1 : 1));
      return { docs: o.max && o.max < PAGINA ? l.slice(0, o.max) : l, metadata: { fromCache: false, hasPendingWrites: false } };
    };
    return {
      path: p, orderBy: (campo, sentido) => db.collection(p, { ...o, campo, sentido }), limit: max => db.collection(p, { ...o, max }),
      async get() { return monta((await le([c], 0, true)).map(x => foto(x.id, x.dados))); },
      onSnapshot: (f, erro) => escuta(c, () => f(monta([...memoria.get(c)].filter(([, x]) => x.d).map(([id, x]) => foto(id, x.d)))), erro)
    };
  }
};

/* ---------- login ---------- */
const frase = e => {
  const c = String(e.code || ''), m = String(e.message || '');
  if (c === 'invalid_credentials') return 'Usuário ou senha incorretos.';
  if (c === 'email_not_confirmed') return 'Este e-mail ainda não foi confirmado.';
  if (c === 'weak_password') return 'Senha fraca. Use pelo menos 8 letras e números.';
  if (c === 'same_password') return 'Escolha uma senha diferente da atual.';
  if (e.status === 429 || /rate_limit/.test(c)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  if (!e.status || e.status >= 500 || /fetch|network|timed? ?out|abort/i.test(m)) return 'Não consegui falar com o servidor. Confira a internet e tente de novo.';
  return 'Não consegui entrar. Tente de novo.';
};
const login = r => { if (r.error) throw Object.assign(new Error(frase(r.error)), { semRede: !r.error.status || r.error.status >= 500 }); return r.data; };
const semLogin = e => { if (e.dito) return new Error(e.dito); return new Error({ sem_permissao: 'Só o administrador muda os acessos.', ja_na_rua: 'Este acesso já existe.', unavailable: 'Não consegui falar com o servidor. Confira a internet e tente de novo.', sessao: 'A sua entrada venceu. Entre de novo.' }[e.code] || (/pelo menos um administrador/.test(e.message) ? e.message : 'Não consegui salvar. Confira os campos e tente de novo.')); };
const tabela = async f => { try { return certo(await f(sb.from('gar_membros'))).data; } catch (e) { throw semLogin(e); } };

let calado = false; /* saída que não deve recarregar a página */
window.Nuvem = {
  pronta: !!sb, DOMINIO,
  temEntrada: () => { try { return !!localStorage.getItem('garagemgaprj'); } catch { return false; } },
  sessao: async () => login(await sb.auth.getSession()).session,
  /* com e-mail: primeiro a senha criada pela garagem (ana=x.com@...), depois a conta do próprio e-mail, que só vale se estiver liberada aqui.
     Senha certa de outro lugar não entra nem mostra nada: é tratada como senha errada */
  entra: async (usuario, senha) => {
    const u = usuario.trim().toLowerCase(), tenta = email => sb.auth.signInWithPassword({ email, password: senha });
    const r = await tenta(u.replace('@', '=') + DOMINIO);
    if (!u.includes('@') || !r.error || r.error.code !== 'invalid_credentials') return login(r).session;
    const s = login(await tenta(u)).session;
    if (await Nuvem.quemSou(u).catch(() => true)) return s; /* sem resposta: a tela seguinte avisa que está sem conexão */
    calado = true; try { await Nuvem.sai(); } finally { calado = false; }
    throw new Error('Usuário ou senha incorretos.');
  },
  sai: () => sb.auth.signOut({ scope: 'local' }).catch(() => {}),
  aoSair: f => sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && !calado) setTimeout(f); }),
  novaSenha: async s => { const r = login(await sb.auth.updateUser({ password: s, data: { trocar_senha: false } })); await sb.rpc('gar_anota_senha').then(() => {}, () => {}); return r; },
  google: async () => login(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/', queryParams: { prompt: 'select_account' } } })),
  /* O Supabase só devolve a pessoa para endereço liberado no painel dele. Um código inválido não entra em conta nenhuma,
     mas mostra para onde ele devolveria: se for para cá, o botão do Google funciona. */
  async googleLigado() {
    const aqui = location.origin + '/';
    try { if (localStorage.getItem('google') === 'ligado') return true; } catch { /* sem armazenamento: pergunta sempre */ }
    try {
      const r = await comPrazo(url + '/auth/v1/verify?token=conferencia&type=magiclink&redirect_to=' + encodeURIComponent(aqui)), ok = r.ok && r.url === aqui;
      if (ok) try { localStorage.setItem('google', 'ligado'); } catch { /* idem */ }
      return ok;
    } catch { return false; }
  },
  async quemSou(email) { const r = await sb.from('gar_membros').select('nome,papel').eq('email', email.toLowerCase()).maybeSingle(); return certo(r).data; },

  /* deixa tudo lido antes de mostrar o quadro, para ninguém ver dado velho nem de exemplo no lugar do real */
  async prepara(colecoes) { marca = Math.max(...await traz(colecoes)); },
  liga() {
    if (canal) return;
    canal = sb.channel('garagem').on('postgres_changes', { event: '*', schema: 'public', table: 'gar_registros' }, p => { if (p.new && p.new.id) guarda([p.new]); })
      .subscribe(s => { const antes = noAr; noAr = s === 'SUBSCRIBED'; if (noAr && !antes) { confere(); setTimeout(confere, 4000); } if (noAr !== antes) agenda(); });
    agenda();
  },
  desliga() { clearTimeout(relogio); if (canal) sb.removeChannel(canal); canal = null; noAr = caiu = false; marca = 0; memoria.clear(); buscas.clear(); ouvintes.clear(); },
  db: () => db,

  /* ---------- registro de alterações (o banco só entrega ao administrador) ---------- */
  async historico({ quem, tipo, dia, rotina, abaixo, max }) {
    let q = sb.from('gar_historico').select('id,quando,quem,quem_nome,acao,colecao,registro,nome,antes,depois,rotina').order('id', { ascending: false }).limit(max);
    if (quem) q = q.eq('quem', quem);
    if (tipo) q = tipo === 'mov' || tipo === 'ab' ? q.like('colecao', tipo + '/%') : q.eq('colecao', tipo);
    if (dia) { const d = new Date(dia + 'T00:00'), f = new Date(d); f.setDate(f.getDate() + 1); q = q.gte('quando', d.toISOString()).lt('quando', f.toISOString()); }
    if (!rotina) q = q.eq('rotina', false);
    if (abaixo) q = q.lt('id', abaixo);
    try { return certo(await q).data; } catch { throw new Error('Não consegui buscar o registro. Confira a internet e tente de novo.'); }
  },

  /* ---------- acessos (só o administrador) ---------- */
  equipe: () => tabela(t => t.select('email,nome,papel,celular').order('nome')),
  muda: (email, d) => tabela(t => t.update(d).eq('email', email)),
  tira: email => tabela(t => t.delete().eq('email', email)),
  async conta(acao, d) { /* usuário e senha criados pela garagem: função gar-equipe */
    const { data, error } = await sb.functions.invoke('gar-equipe', { body: { acao, ...d } });
    if (error || !data) throw new Error('Não consegui falar com o servidor. Confira a internet e tente de novo.');
    if (data.erro) throw new Error(data.erro);
    return data;
  }
};
})();
