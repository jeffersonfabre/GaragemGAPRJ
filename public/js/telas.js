/* As telas. Cada uma tem cab() (título e botões) e corpo() (os blocos). */
'use strict';
const mods = v => h([v.marca, v.modelo].filter(Boolean).join(' '));
const verm = (s, baixo) => { const t = baixo ? s.texto.toLowerCase() : s.texto; return s.nivel === 3 ? `<span class="al3">${t}</span>` : t; };
const kpi = (i, n, t, cor = 'c-neutro') => `<div><span class="ci ${cor}">${ic(i)}</span><span><b>${n}</b><small>${t}</small></span></div>`;
const tanqueTxt = (n, alto) => (alto ? 'T' : 't') + (n === 0 ? 'anque vazio' : n === 8 ? 'anque cheio' : 'anque em ' + R.FRACAO[n]);
const linkV = v => `<a class="reg" href="#v${v.g}">${h(v.reg)}</a>`;

/* ================= Quadro ================= */
function vaga(g, v, a, q) {
  if (!v) return `<button class="g vaga${U.filtro || q ? ' longe' : ''}" data-k="g${g}" data-a="folha:vtr:g${g}" aria-label="Vaga ${g}, livre. Cadastrar viatura"><span class="n">${g}</span>${ic('mais')}<span>Cadastrar</span></button>`;
  const res = !v.mov && v.estado === 'ok' ? reservaDe(v.id, a) : null, atr = atrasada(v, a);
  const tipo = v.estado === 'baixada' ? 'baixada' : v.mov ? (atr ? 'atraso' : 'rua') : res ? 'reserva' : 'livre', hj = a.slice(0, 10);
  const passa = { '': true, livre: tipo === 'livre' || tipo === 'reserva', rua: !!v.mov, atraso: atr, baixada: tipo === 'baixada' }[U.filtro];
  const texto = R.norma([v.reg, v.placa, v.marca, v.modelo, R.tipoNome(v.tipo), v.secao, v.mov && v.mov.motNome, v.mov && v.mov.dest].join(' '));
  const longe = !passa || (q && !texto.includes(q) && !texto.replace(/ /g, '').includes(q.replace(/ /g, '')));
  const rev = v.estado === 'ok' ? R.piorRevisao(v, hj, B.cfg) : null, crlv = R.statusDoc(v.crlv, hj, B.cfg.avisoDoc);
  const alerta = !v.mov && v.estado === 'ok' && (crlv.nivel === 3 ? 'licenciamento vencido' : rev && rev.nivel === 3 ? 'revisão vencida' : '');
  const guerra = v.mov ? v.mov.motNome.split(' ').slice(1).join(' ') || v.mov.motNome : '', cb = v.cb == null ? null : v.cb;
  const pe = { livre: cb == null ? '' : `<span class="tq${cb <= 2 ? ' baixo' : ''}"><em style="width:${Math.max(6, cb * 12.5)}%"></em></span>`,
    reserva: res && `<span class="pe">sai ${R.hora(res.ida)}</span>`,
    rua: v.mov && `<span class="pe">até ${v.mov.prev.slice(0, 10) === hj || R.minEntre(a, v.mov.prev) < 720 ? R.hora(v.mov.prev) : R.dBR(v.mov.prev).slice(0, 5)}</span>`,
    atraso: v.mov && `<span class="pe">+${R.duracao(R.minEntre(v.mov.prev, a))}</span>`,
    baixada: v.baixa && `<span class="pe">há ${R.duracao(R.minEntre(v.baixa.desde, a))}</span>` }[tipo] || '';
  const [cls, cor, icone, fala] = { livre: ['livre', 'c-ok', 'chave', 'na garagem' + (cb == null ? '' : ', ' + tanqueTxt(cb))], reserva: ['livre reserva', 'c-rua', 'agenda', 'reservada'], rua: ['rua', 'c-rua', 'rota', 'na rua com ' + (v.mov && v.mov.motNome)],
    atraso: ['rua atraso', 'c-atr', 'relogio', 'atrasada, com ' + (v.mov && v.mov.motNome)], baixada: ['baixada', 'c-bai', 'oficina', 'na oficina'] }[tipo];
  return `<button class="g ${cls} ${cor}${longe ? ' longe' : ''}" data-k="g${g}" data-a="folha:rapida:${v.id}" aria-label="Vaga ${g}, ${h(v.reg)} ${h(v.modelo)}, ${h(fala)}${alerta ? ', ' + alerta : ''}"><span class="n">${g}</span>${ic(icone, 'sg')}${alerta ? ic('alerta', 'av2') : ''}${carro(v)}<b>${h(v.reg)}</b><i>${h(v.mov ? guerra : v.modelo)}</i>${pe}</button>`;
}
function pendencias(a = agora()) {
  const hj = a.slice(0, 10), vs = ativas(), l = [], nomes = (x, n = 3) => x.slice(0, n).join(x.some(y => y.includes(',')) ? '; ' : ', ') + (x.length > n ? ' e mais ' + (x.length - n) : '');
  const poe = (n, nivel, t, d, ir) => { if (n) l.push({ n, nivel, t, d, ir }); };
  const atr = vs.filter(v => atrasada(v, a)).sort((x, y) => x.mov.prev < y.mov.prev ? -1 : 1);
  poe(atr.length, 3, atr.length > 1 ? 'viaturas atrasadas' : 'viatura atrasada', nomes(atr.map(v => `${v.reg} com ${v.mov.motNome}, ${R.duracao(R.minEntre(v.mov.prev, a))}`), 2), 'filtro:atraso');
  const pd = B.todos('ped').filter(p => p.estado === 'pendente');
  poe(pd.length, podeDecidir() ? 2 : 1, (pd.length > 1 ? 'pedidos ' : 'pedido ') + (podeDecidir() ? 'para decidir' : 'com o oficial de dia'), nomes(pd.sort((x, y) => x.ida < y.ida ? -1 : 1).map(p => `${p.dest} ${R.quando(p.ida, a)}`), 2), '#pedidos');
  const rv = vs.map(v => [v, R.piorRevisao(v, hj, B.cfg)]).filter(([, r]) => r && r.nivel === 3);
  poe(rv.length, 3, rv.length > 1 ? 'revisões vencidas' : 'revisão vencida', nomes(rv.map(([v, r]) => `${v.reg}: ${r.n.toLowerCase()}`), 2), '#oficina');
  const cr = vs.map(v => [v, R.statusDoc(v.crlv, hj, B.cfg.avisoDoc)]), cv = cr.filter(x => x[1].nivel === 3), cp1 = cr.filter(x => x[1].nivel === 1);
  poe(cv.length, 3, cv.length > 1 ? 'licenciamentos vencidos' : 'licenciamento vencido', nomes(cv.map(x => x[0].reg)), cv.length === 1 ? '#v' + cv[0][0].g : '#viaturas');
  poe(cp1.length, 1, 'licenciamento' + (cp1.length > 1 ? 's' : '') + ' a vencer', nomes(cp1.map(x => `${x[0].reg}, ${x[1].texto.toLowerCase()}`), 2), '#viaturas');
  const ms = B.todos('mot').filter(m => m.ativo !== false).map(m => [m, R.statusDoc(m.val, hj, B.cfg.avisoDoc)]), mv = ms.filter(x => x[1].nivel === 3), mp = ms.filter(x => x[1].nivel === 1);
  poe(mv.length, 3, 'CNH vencida' + (mv.length > 1 ? 's' : ''), nomes(mv.map(x => R.nomeMot(x[0]))), '#motoristas');
  poe(mp.length, 1, 'CNH a vencer', nomes(mp.map(x => `${R.nomeMot(x[0])}, ${x[1].texto.toLowerCase()}`), 2), '#motoristas');
  const mu = B.todos('mu').filter(m => m.estado === 'identificar');
  poe(mu.length, 3, 'multa' + (mu.length > 1 ? 's' : '') + ' sem condutor', nomes(mu.map(m => `${m.reg}${m.prazo ? ', indicar até ' + R.dBR(m.prazo).slice(0, 5) : ''}`), 2), '#multas');
  const av = B.todos('av').filter(x => x.aberta);
  poe(av.length, 1, av.length > 1 ? 'avarias abertas' : 'avaria aberta', nomes(av.map(x => `${x.reg}: ${x.desc.toLowerCase()}`), 2), '#oficina');
  const sl = B.dosMeses('mov', [hj.slice(0, 7)]).filter(m => m.salto > 0);
  poe(sl.length, 2, 'rodou sem registro no mês', nomes(sl.map(m => `${m.reg}, ${R.num(m.salto)} km`), 2), '#relatorios');
  return l.sort((x, y) => y.nivel - x.nivel);
}
TELAS.quadro = {
  abrindo: () => `<div class="placar" aria-hidden="true">${'<div class="st"><span class="ci"></span><span><b>&nbsp;</b><span>&nbsp;</span></span></div>'.repeat(4)}</div><section class="patio" aria-hidden="true"><div class="quadro">${'<div class="g"></div>'.repeat(40)}</div></section>`,
  cab() {
    const vs = ativas(), bx = vs.filter(v => v.estado === 'baixada').length, t = B.cfg.turno;
    return `<h1>Quadro da garagem</h1><p class="sub">${vs.length ? `${R.plural(vs.length, 'viatura')}, ${R.num((1 - bx / vs.length) * 100)}% em condição de rodar` : 'Nenhuma viatura cadastrada'}</p><button class="lk socel" data-a="folha:turno">${t ? `Graduado: ${h(t.nome)}${t.oficial ? `. Oficial: ${h(t.oficial)}` : ''}` : 'Assumir o serviço de graduado de dia'}</button><div class="acoes sogrande"><button class="b v grava" data-a="folha:pedido">${ic('mais')}Novo pedido</button></div>`;
  },
  corpo() {
    const a = agora(), vs = ativas(), q = R.norma(U.busca.quadro || ''), pos = Object.fromEntries(vs.map(v => [v.g, v])), rua = vs.filter(v => v.mov).sort((x, y) => x.mov.prev < y.mov.prev ? -1 : 1), pd = pendencias(a);
    const c = { livre: vs.filter(v => v.estado === 'ok' && !v.mov).length, rua: rua.length, atraso: rua.filter(v => atrasada(v, a)).length, baixada: vs.filter(v => v.estado === 'baixada').length };
    const st = (id, cor, icone, rot) => `<button class="st ${cor}" data-a="filtro:${id}" aria-pressed="${U.filtro === id}"><span class="ci">${ic(icone)}</span><span><b>${c[id]}</b><span>${rot}</span></span></button>`;
    const prox = B.todos('ped').filter(p => p.estado === 'aprovado').sort((x, y) => x.ida < y.ida ? -1 : 1);
    const linha = v => {
      const m = v.mov, tot = Math.max(1, R.minEntre(m.saida, m.prev)), foi = R.minEntre(m.saida, a), atr = atrasada(v, a);
      return `<div class="r com" data-k="${v.id}">${carro(v)}<div><span class="reg">${h(v.reg)}</span> ${h(m.motNome)}<small>${h(m.dest)}${m.miss ? ', ' + h(m.miss).toLowerCase() : ''}</small><small>${atr ? `<span class="al3">Devia ter voltado ${R.quando(m.prev, a)}</span>` : `Saiu ${R.quando(m.saida, a)}, volta ${R.quando(m.prev, a)}`}</small></div><button class="b v" data-a="folha:retorno:${v.id}">Retorno</button><div class="bar ${atr ? 'n3' : ''}" style="grid-column:1/-1"><i style="width:${Math.min(100, Math.max(3, foi / tot * 100)).toFixed(0)}%"></i></div></div>`;
    };
    return `<div class="placar" role="group" aria-label="Filtrar o quadro">${st('livre', 'c-ok', 'chave', 'na garagem')}${st('rua', 'c-rua', 'rota', 'na rua')}${st('atraso', 'c-atr', 'relogio', c.atraso === 1 ? 'atrasada' : 'atrasadas')}${st('baixada', 'c-bai', 'oficina', 'na oficina')}</div>
    ${vs.length ? `<div class="faixa" aria-hidden="true"><i class="c-ok" style="flex-grow:${c.livre}"></i><i class="c-rua" style="flex-grow:${c.rua - c.atraso}"></i><i class="c-atr" style="flex-grow:${c.atraso}"></i><i class="c-bai" style="flex-grow:${c.baixada}"></i></div>` : ''}
    <section class="patio"><div class="tit"><h2>Vagas</h2><label class="busca">${ic('busca')}<input type="search" id="bq" data-u="busca.quadro" value="${h(U.busca.quadro || '')}" placeholder="Placa, registro, modelo ou motorista" aria-label="Procurar no quadro"></label></div>
    <div class="quadro">${Array.from({ length: Math.max(40, ...vs.map(v => v.g)) }, (_, i) => vaga(i + 1, pos[i + 1], a, q)).join('')}</div>
    <div class="legenda" aria-hidden="true"><span class="c-ok">${ic('chave')}Na garagem</span><span class="c-rua">${ic('agenda')}Reservada</span><span class="c-rua">${ic('rota')}Na rua</span><span class="c-atr">${ic('relogio')}Atrasada</span><span class="c-bai">${ic('oficina')}Na oficina</span><span class="c-bai">${ic('alerta')}Documento ou revisão vencida</span><span><span class="tq"><em style="width:60%"></em></span>Combustível</span></div></section>
    <section><h2>Na rua agora</h2>${rua.length ? `<div class="lado-a-lado">${rua.map(linha).join('')}</div>` : vazio('Todas as viaturas estão na garagem.')}</section>
    <div class="duas"><section><h2>Para resolver</h2>${pd.length ? pd.map(p => p.ir[0] === '#' ? `<a class="pend n${p.nivel}" href="${p.ir}">${miolo(p)}</a>` : `<button class="pend n${p.nivel}" data-a="${p.ir}">${miolo(p)}</button>`).join('') : vazio('Nada pendente.')}</section>
    <section><div class="tit"><h2>Próximas missões</h2></div>${prox.length ? prox.slice(0, 6).map(p => `<div class="r" data-k="${p.id}"><div><span class="reg">${R.quando(p.ida, a)}</span><div>${h(p.dest)}</div><small>${h((B.vtr[p.vtr] || {}).reg)} com ${h(R.nomeMot(B.mot[p.mot]))}</small><small>${h(p.sec)}, pedido ${p.num}</small></div><button class="b v" data-a="folha:saida:ped-${p.id}">Dar saída</button></div>`).join('') : vazio('Nenhum pedido aprovado para os próximos dias.')}</section></div>`;
    function miolo(p) { return `<b>${p.n}</b><span>${p.t}<small>${h(p.d)}</small></span>${ic('seta')}`; }
  }
};

/* ================= Pedidos ================= */
TELAS.pedidos = {
  cab() {
    const n = e => B.todos('ped').filter(p => p.estado === e).length;
    return `<h1>Pedidos de viatura</h1><p class="sub">${n('pendente')} ${podeDecidir() ? 'para decidir' : 'com o oficial de dia'}, ${n('aprovado')} com chave separada</p><div class="acoes"><button class="b grava" data-a="folha:pedido">${ic('mais')}Novo pedido</button></div>`;
  },
  corpo() {
    const a = agora(), s = U.seg.ped || 'pendente', todos = B.todos('ped');
    const l = todos.filter(p => s === 'fim' ? !['pendente', 'aprovado'].includes(p.estado) : p.estado === s).sort((x, y) => (x.ida < y.ida ? -1 : 1) * (s === 'fim' ? -1 : 1)).slice(0, 80);
    const quem = p => `${h(p.sec)}${p.quem ? ' (' + h(p.quem) + ')' : ''}, ${p.pax ? R.plural(p.pax, 'passageiro') : 'sem passageiro'}${p.carga ? ', carga: ' + h(p.carga).toLowerCase() : ''}`;
    return seg('ped', [['pendente', podeDecidir() ? 'Para decidir' : 'Com o oficial'], ['aprovado', 'Aprovados'], ['fim', 'Encerrados']]) + `<section class="lista">${l.map(p => {
      const passou = p.estado === 'pendente' && p.ida < a;
      return `<div class="r com alto" data-k="${p.id}">${B.vtr[p.vtr] ? carro(B.vtr[p.vtr]) : `<span class="ci c-neutro">${ic('pedido')}</span>`}<div><span class="reg">${R.quando(p.ida, a)}, ${h(p.dest)}</span><small>Pedido ${p.num}. ${quem(p)}</small><small>${h(p.fin)}${p.fin ? ', v' : 'V'}olta ${R.quando(p.volta, a)}${passou ? '. <span class="al3">O horário já passou</span>' : ''}</small>${p.estado === 'aprovado' || p.estado === 'atendido' ? `<small>${h((B.vtr[p.vtr] || {}).reg || '')} com ${h(R.nomeMot(B.mot[p.mot]))}</small>` : ''}${p.motivo ? `<small>Motivo: ${h(p.motivo)}</small>` : ''}${p.decidiu && p.estado !== 'pendente' ? `<small>${{ negado: 'Negado', cancelado: 'Cancelado' }[p.estado] || 'Aprovado'} por ${h(p.decidiu)}</small>` : ''}</div>
      <div class="dir">${p.estado === 'pendente' && !podeDecidir() ? `<span class="pil">${ic('relogio')}Esperando</span><button class="lk grava" data-a="folha:pedido:${p.id}">Alterar</button>` : p.estado === 'pendente' ? `<button class="b grava" data-a="folha:decidir:${p.id}">Decidir</button>` : p.estado === 'aprovado' ? `<button class="b grava" data-a="folha:saida:ped-${p.id}">Dar saída</button><button class="lk grava" data-a="folha:decidir:${p.id}">Alterar</button>` : `<span class="pil">${{ negado: 'Negado', cancelado: 'Cancelado', atendido: 'Atendido' }[p.estado]}</span>`}</div></div>`;
    }).join('') || vazio(s === 'pendente' ? 'Nenhum pedido esperando decisão.' : s === 'aprovado' ? 'Nenhum pedido aprovado em aberto.' : 'Nenhum pedido encerrado ainda.')}</section>`;
  }
};

/* ================= Viaturas ================= */
TELAS.viaturas = {
  cab() {
    const vs = ativas();
    return `<h1>Viaturas</h1><p class="sub">${vs.length} na carga da garagem</p><div class="acoes"><button class="b v grava" data-a="folha:importar:vtr">${ic('sobe')}Importar planilha</button><button class="b grava" data-a="folha:vtr">${ic('mais')}Nova viatura</button></div>`;
  },
  corpo() {
    const hj = hoje(), q = R.norma(U.busca.vtr || '').replace(/ /g, '');
    const l = ativas().filter(v => (!U.situ || U.situ === (v.estado === 'baixada' ? 'baixada' : v.mov ? 'rua' : 'livre')) && (!U.tipo || v.tipo === U.tipo) && (!q || R.norma([v.reg, v.placa, v.marca, v.modelo, v.secao, v.g].join(' ')).replace(/ /g, '').includes(q)));
    const tipos = [...new Set(ativas().map(v => v.tipo))].sort(), info = v => ({ r: R.piorRevisao(v, hj, B.cfg), c: R.statusDoc(v.crlv, hj, B.cfg.avisoDoc) });
    return `<section class="lista"><div class="filtros"><label class="busca">${ic('busca')}<input type="search" id="bv" data-u="busca.vtr" value="${h(U.busca.vtr || '')}" placeholder="Placa, registro ou modelo" aria-label="Procurar viatura"></label>
    <select id="fs" data-u="situ" aria-label="Situação">${opt([['', 'Situação'], ['livre', 'Na garagem'], ['rua', 'Na rua'], ['baixada', 'Baixadas']], U.situ)}</select><select id="ft" data-u="tipo" aria-label="Tipo">${opt([['', 'Tipo'], ...tipos.map(t => [t, t + ' ' + R.tipoNome(t)])], U.tipo)}</select></div>
    <table class="tg"><thead><tr><th colspan="2">Viatura</th><th>Vaga</th><th>Placa</th><th>Tipo</th><th class="d">Hodômetro</th><th>Licenciamento</th><th>Próxima revisão</th><th>Situação</th></tr></thead><tbody>${l.map(v => {
      const { r, c } = info(v);
      return `<tr data-k="${v.id}"><td class="dv">${carro(v)}</td><td>${linkV(v)}<small style="display:block">${mods(v)}</small></td><td>${v.g}</td><td>${h(v.placa)}</td><td>${h(v.tipo)} ${h(R.tipoNome(v.tipo))}</td><td class="d">${R.num(v.km)} km</td><td>${verm(c)}</td><td>${r ? `${verm(r)}<small style="display:block">${h(r.n)}</small>` : ''}</td><td>${pilula(v)}</td></tr>`;
    }).join('')}</tbody></table>
    <div class="lc">${l.map(v => {
      const { r, c } = info(v);
      return `<a class="r com so2" href="#v${v.g}" data-k="${v.id}">${carro(v)}<div><div class="cima"><span class="reg">${h(v.reg)} ${h(v.modelo)}</span>${pilula(v)}</div><small>Vaga ${v.g}, ${h(v.placa)}, ${R.num(v.km)} km</small>${r ? `<small>${h(r.n)}: ${verm(r, 1)}</small>` : ''}${c.nivel === 3 || c.nivel === 1 ? `<small>Licenciamento: ${verm(c, 1)}</small>` : ''}</div></a>`;
    }).join('')}</div>${l.length ? '' : vazio('Nenhuma viatura com esse filtro.')}</section>`;
  }
};
TELAS.ficha = {
  cab() {
    const v = porReg(alvo), volta = `<a class="volta" href="#viaturas">${ic('antes')}Viaturas</a>`; if (!v) return `${volta}<h1>Vaga ${alvo}</h1><p class="sub">Livre</p><div class="acoes"><button class="b grava" data-a="folha:vtr:g${alvo}">Cadastrar viatura</button></div>`;
    const m = v.mov;
    return `${volta}<h1>${h(v.reg)} ${h(v.modelo)}</h1><div class="acoes grava">${v.estado === 'ok' && !m ? `<button class="b v" data-a="folha:baixar:${v.id}">Baixar</button>` : ''}<button class="b v" data-a="folha:vtr:${v.id}">Editar</button><button class="b v" data-a="folha:abastecer:${v.id}">Abastecer</button>${v.estado === 'ok' ? `<button class="b v" data-a="folha:servico:${v.id}">Anotar serviço</button>` : ''}${m ? `<button class="b" data-a="folha:retorno:${v.id}">Registrar retorno</button>` : v.estado === 'baixada' ? `<button class="b" data-a="folha:servico:${v.id}">Liberar viatura</button>` : `<button class="b" data-a="folha:saida:${v.id}">${ic('chave')}Registrar saída</button>`}</div>`;
  },
  corpo() {
    const v = porReg(alvo); if (!v) return '';
    const a = agora(), hj = a.slice(0, 10), meses = mesesVivos(), movs = B.dosMeses('mov', meses).filter(m => m.vtr === v.id).sort((x, y) => x.saida < y.saida ? 1 : -1), abs = B.dosMeses('ab', Object.keys(B.ab)).filter(x => x.vtr === v.id).sort((x, y) => x.data < y.data ? 1 : -1);
    const svs = B.todos('sv').filter(s => s.vtr === v.id).sort((x, y) => x.aberta < y.aberta ? 1 : -1), avs = avariasDe(v.id), mus = B.todos('mu').filter(m => m.vtr === v.id), c = R.statusDoc(v.crlv, hj, B.cfg.avisoDoc), mais = (U.verMov || 0) + 12;
    const kml = abs.filter(x => x.kml), med = kml.length ? kml.reduce((t, x) => t + x.kml, 0) / kml.length : null;
    const m = v.mov, r = R.piorRevisao(v, hj, B.cfg);
    return `<section class="heroi"><div class="piso">${carro(v)}</div><div><div class="quem">${v.placa ? `<span class="placa" aria-label="Placa ${h(v.placa)}"><span>${h(v.placa)}</span></span>` : ''}${pilula(v)}<span>${m ? `com ${h(m.motNome)}, ${h(m.dest)}, volta ${R.quando(m.prev, a)}` : v.estado === 'baixada' ? h(v.baixa.motivo) : `na vaga ${v.g}`}</span></div>
    <div class="fatos"><div><small>Hodômetro</small><b>${R.num(v.km)} km</b></div><div><small>Tanque</small><b>${v.cb == null ? 'Não informado' : R.FRACAO[v.cb]}</b></div><div><small>${r ? h(r.n) : 'Revisões'}</small><b>${r ? verm(r) : 'Sem plano'}</b></div><div><small>Licenciamento</small><b>${verm(c)}</b></div></div></div></section>
    <div class="duas"><div><section><h2>Revisões</h2>${v.plano.map((it, i) => { const s = R.statusItem(it, v.km, hj, B.cfg); return `<div class="r"><div><b style="font-weight:600">${h(it.n)}</b><small>${s.nivel === 3 ? `<span class="al3">${s.texto}</span>` : s.texto}. A cada ${[it.km && R.num(it.km) + ' km', it.dias && R.plural(it.dias, 'dia')].filter(Boolean).join(' ou ')}</small><div class="bar n${s.nivel}"><i style="width:${Math.min(100, s.pct * 100).toFixed(0)}%"></i></div></div><button class="b v" data-a="folha:servico:${v.id}.${i}">Feita</button></div>`; }).join('')}</section>
    <section><h2>Saídas</h2>${movs.slice(0, mais).map(m => linhaMov(m, a)).join('') || vazio('Nenhuma saída registrada nos meses carregados.')}<p>${movs.length > mais ? '<button class="lk" data-a="maisMov">Mostrar mais</button> ' : `<button class="lk" data-a="mesAntes">Buscar meses anteriores a ${R.mesNome(meses[0] || hj)}</button>`}</p></section></div>
    <div><section><div class="tit"><h2>Avarias abertas</h2><button class="lk" data-a="folha:avaria:${v.id}">Anotar avaria</button></div>${avs.map(linhaAv).join('') || vazio('Nenhuma avaria aberta.')}</section>
    <section><h2>Combustível</h2>${med ? `<p class="nota" style="margin-bottom:8px">Média de <b>${R.num(med, 1)} km/L</b>${v.ref ? ', referência ' + R.num(v.ref, 1) : ''}. ${v.cb == null ? '' : tanqueTxt(v.cb, 1) + '.'}</p>` : ''}${abs.slice(0, 6).map(x => linhaAb(x, a)).join('') || vazio('Nenhum abastecimento nos meses carregados.')}</section>
    <section><h2>Oficina</h2>${svs.slice(0, 6).map(s => linhaSv(s, a)).join('') || vazio('Nenhum serviço anotado.')}</section>${mus.length ? `<section><h2>Multas</h2>${mus.map(m => `<a class="r" href="#multas"><div><b>${h(m.desc)}</b><small>${R.dBR(m.quando)}, ${h(m.motNome || 'sem condutor identificado')}</small></div>${ic('seta')}</a>`).join('')}</section>` : ''}
    <section><h2>Cadastro</h2><dl><dt>Vaga</dt><dd>${v.g}</dd><dt>Marca e modelo</dt><dd>${mods(v)}${v.ano ? ', ' + v.ano : ''}</dd><dt>Tipo</dt><dd>${h(v.tipo)} ${h(R.tipoNome(v.tipo))}</dd><dt>CNH exigida</dt><dd>${v.cnh}</dd><dt>Combustível</dt><dd>${h(v.comb)}, tanque de ${R.num(v.tanq)} L</dd><dt>Lugares</dt><dd>${v.lot}, com o motorista</dd>${v.secao ? `<dt>Seção</dt><dd>${h(v.secao)}</dd>` : ''}${v.obs ? `<dt>Observação</dt><dd>${h(v.obs)}</dd>` : ''}</dl></section></div></div>`;
  }
};
const linhaMov = (m, a) => `<div class="r" data-k="${m.id}"><div><b style="font-weight:600">${h(m.dest)}</b> ${h(m.motNome)}<small>${R.quando(m.saida, a)}${m.retorno ? ' a ' + (m.retorno.slice(0, 10) === m.saida.slice(0, 10) ? R.hora(m.retorno) : R.quando(m.retorno, a)) : ', ainda na rua'}. ${R.num(m.kmS)}${m.kmR != null ? ' a ' + R.num(m.kmR) : ''} km</small>${m.salto ? `<small class="al3">Rodou ${R.num(m.salto)} km antes, sem saída registrada</small>` : ''}${m.lib ? `<small>Autorizada por ${h(m.lib.quem)}: ${h(m.lib.motivo)}</small>` : ''}${m.obsR ? `<small>${h(m.obsR)}</small>` : ''}${(m.corr || []).length ? `<small>Corrigida por ${h(m.corr.at(-1).quem)}: ${h(m.corr.at(-1).motivo)}</small>` : ''}</div><div class="dir">${m.kmR != null ? `<b>${R.num(m.kmR - m.kmS)} km</b><br><button class="lk" data-a="folha:corrigir:${m.mes}.${m.id}">Corrigir</button><br>` : ''}<button class="lk" data-a="folha:pdf:${m.mes}.${m.id}">Ficha em PDF</button></div></div>`;
const linhaAv = x => `<div class="r" data-k="${x.id}"><div><b style="font-weight:600">${h(x.desc)}</b><small>${h(x.reg)}, anotada em ${R.dBR(x.data)} por ${h(x.quem)}</small></div><button class="b v" data-a="resolve:${x.id}">Resolvida</button></div>`;
const linhaAb = (x, a) => `<div class="r" data-k="${x.id}"><div><b style="font-weight:600">${R.num(x.litros, 1)} L</b> ${x.valor ? R.reais(x.valor) : ''} <small>${h(x.reg)}, ${R.quando(x.data, a)}, ${R.num(x.km)} km${x.posto ? ', ' + h(x.posto).toLowerCase() : ''}</small>${(x.alerta || []).map(t => `<small class="al3">${h(t)}</small>`).join('')}</div><span class="dir">${x.kml ? R.num(x.kml, 1) + ' km/L' : x.cheio ? '' : '<small>parcial</small>'}</span></div>`;
const linhaSv = (s, a) => `<div class="r" data-k="${s.id}"><div><b style="font-weight:600">${h([...(s.itens || []), s.desc].filter(Boolean).join(', '))}</b><small>${h(s.reg)}, ${s.fechada ? R.dBR(s.fechada) : 'desde ' + R.dBR(s.aberta)}${s.oficina ? ', ' + h(s.oficina).toLowerCase() : ''}</small></div><span class="dir">${s.fechada ? (s.valor ? R.reais(s.valor) : '') : '<span class="pil baixada">Na oficina</span>'}</span></div>`;

/* ================= Motoristas ================= */
TELAS.motoristas = {
  cab() {
    const l = B.todos('mot').filter(m => m.ativo !== false);
    return `<h1>Motoristas</h1><p class="sub">${l.filter(m => m.cred && m.val >= hoje()).length} podem dirigir hoje, de ${l.length} cadastrados</p><div class="acoes"><button class="b v grava" data-a="folha:importar:mot">${ic('sobe')}Importar planilha</button><button class="b grava" data-a="folha:mot">${ic('mais')}Novo motorista</button></div>`;
  },
  corpo() {
    const hj = hoje(), uso = emUso(), q = R.norma(U.busca.mot || ''), mes = hj.slice(0, 7), km = {}, n = {};
    for (const m of B.dosMeses('mov', [mes])) { n[m.mot] = (n[m.mot] || 0) + 1; if (m.kmR != null) km[m.mot] = (km[m.mot] || 0) + m.kmR - m.kmS; }
    const l = B.todos('mot').filter(m => m.ativo !== false && (!q || R.norma(R.nomeMot(m) + ' ' + m.nome + ' ' + m.cat).includes(q))).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR'));
    const validade = (m, s, baixo) => s.nivel < 0 ? `<span class="al3">${baixo ? 'falta' : 'Falta'} informar a validade</span>` : s.nivel === 0 && !baixo ? R.dBR(m.val) : s.nivel === 1 && !baixo ? `<span class="pil n1">${s.texto}</span>` : verm(s, baixo);
    const onde = (m, s) => { const v = uso[m.id]; return v ? `<span class="pil rua">${ic('rota')}${h(v.reg)}</span>` : !m.cred ? `<span class="pil n3">${ic('x')}Não autorizado</span>` : s.nivel === 3 || s.nivel < 0 ? `<span class="pil n3">${ic('alerta')}Impedido</span>` : `<span class="pil ok">${ic('ok')}Livre</span>`; };
    if (!B.todos('mot').length) return `<section>${vazio('Nenhum motorista cadastrado. Sem motorista, nenhuma chave sai: cadastre um a um ou importe a planilha da seção.')}</section>`;
    return `<section class="lista"><label class="busca" style="margin-bottom:10px;max-width:460px">${ic('busca')}<input type="search" id="bm" data-u="busca.mot" value="${h(U.busca.mot || '')}" placeholder="Nome ou categoria" aria-label="Procurar motorista"></label>
    <table class="tg"><thead><tr><th colspan="2">Motorista</th><th>CNH</th><th>Validade</th><th>Publicação</th><th class="d">Saídas no mês</th><th class="d">Km no mês</th><th>Agora</th></tr></thead><tbody>${l.map(m => {
      const s = R.statusDoc(m.val, hj, B.cfg.avisoDoc);
      return `<tr data-k="${m.id}"><td class="dv"><span class="av suave">${h(iniciais(R.nomeMot(m)))}</span></td><td><button class="reg" data-a="folha:mot:${m.id}">${h(R.nomeMot(m))}</button><small style="display:block">${h(m.nome)}</small>${m.cel ? `<small style="display:block">${ligaCel(m.cel)}</small>` : ''}</td><td>${h(m.cat)}</td><td>${validade(m, s)}</td><td>${h(m.bi || '')}</td><td class="d">${n[m.id] || 0}</td><td class="d">${R.num(km[m.id] || 0)}</td><td>${onde(m, s)}</td></tr>`;
    }).join('')}</tbody></table>
    <div class="lc">${l.map(m => { const s = R.statusDoc(m.val, hj, B.cfg.avisoDoc); return `<button class="r com" data-a="folha:mot:${m.id}" data-k="${m.id}"><span class="av suave">${h(iniciais(R.nomeMot(m)))}</span><div><span class="reg">${h(R.nomeMot(m))}</span><small>CNH ${h(m.cat)}, ${validade(m, s, 1)}</small>${m.cel ? `<small>${R.cel(m.cel)}</small>` : ''}<small>${n[m.id] ? R.plural(n[m.id], 'saída') + ' e ' + R.num(km[m.id] || 0) + ' km no mês' : 'Sem saída no mês'}</small></div>${onde(m, s)}</button>`; }).join('')}</div>${l.length ? '' : vazio('Ninguém com esse nome.')}</section>`;
  }
};

/* ================= Oficina ================= */
TELAS.oficina = {
  cab() {
    const b = ativas().filter(v => v.estado === 'baixada').length, d = ativas().length;
    return `<h1>Oficina</h1><p class="sub">${b ? R.plural(b, 'viatura') + (b > 1 ? ' baixadas' : ' baixada') : 'Nenhuma viatura baixada'}${d ? ', disponibilidade de ' + R.num((1 - b / d) * 100) + '%' : ''}</p><div class="acoes grava"><button class="b v" data-a="folha:avaria">Anotar avaria</button><button class="b v" data-a="folha:baixar">Baixar viatura</button><button class="b" data-a="folha:servico">${ic('oficina')}Anotar serviço</button></div>`;
  },
  corpo() {
    const a = agora(), hj = a.slice(0, 10), vs = ativas(), bx = vs.filter(v => v.estado === 'baixada').sort((x, y) => x.baixa.desde < y.baixa.desde ? -1 : 1), av = B.todos('av').filter(x => x.aberta).sort((x, y) => x.data < y.data ? 1 : -1);
    const rev = [], sem = new Set(), lava = [];
    for (const v of vs) v.plano.forEach((it, i) => { const s = R.statusItem(it, v.km, hj, B.cfg); if (it.leve) { if (s.nivel === 3) lava.push(v); } else if (s.nivel < 0) sem.add(v.id); else if (s.nivel > 0) rev.push({ v, it, i, s }); });
    rev.sort((x, y) => y.s.nivel - x.s.nivel || y.s.pct - x.s.pct);
    const sv = B.todos('sv').filter(s => s.fechada).sort((x, y) => x.fechada < y.fechada ? 1 : -1).slice(0, 12);
    return `<div class="duas"><div><section><h2>Baixadas</h2>${bx.map(v => { const atr = v.baixa.prev && v.baixa.prev < hj; return `<div class="r com" data-k="${v.id}">${carro(v)}<div><span class="reg">${h(v.reg)} ${h(v.modelo)}</span><small>${h(v.baixa.motivo)}${v.baixa.oficina ? ', ' + h(v.baixa.oficina).toLowerCase() : ''}</small><small>Parada há ${R.duracao(R.minEntre(v.baixa.desde, a))}${v.baixa.prev ? `, <span class="${atr ? 'al3' : ''}">previsão ${R.dBR(v.baixa.prev)}</span>` : ', sem previsão'}</small></div><button class="b v" data-a="folha:servico:${v.id}">Liberar</button></div>`; }).join('') || vazio('Nenhuma viatura parada na oficina.')}</section>
    <section><h2>Revisões vencendo</h2>${rev.map(({ v, it, i, s }) => `<div class="r com" data-k="${v.id}${i}">${carro(v)}<div><span class="reg">${h(v.reg)} ${h(v.modelo)}</span><small>${h(it.n)}: ${s.nivel === 3 ? `<span class="al3">${s.texto.toLowerCase()}</span>` : s.texto.toLowerCase()}</small><div class="bar n${s.nivel}"><i style="width:${Math.min(100, s.pct * 100).toFixed(0)}%"></i></div></div><button class="b v" data-a="folha:servico:${v.id}.${i}">Feita</button></div>`).join('') || vazio('Nenhuma revisão perto de vencer.')}${sem.size ? `<p class="vazio">${R.plural(sem.size, 'viatura')} sem a data ou o km da última revisão. Abra a ficha, toque em Editar e preencha para o aviso funcionar.</p>` : ''}</section></div>
    <div><section><h2>Avarias abertas</h2>${av.map(linhaAv).join('') || vazio('Nenhuma avaria aberta.')}</section>${lava.length ? `<section><h2>Para lavar</h2><div class="chips" style="margin-top:8px">${lava.map(v => `<button data-a="folha:servico:${v.id}.${v.plano.findIndex(p => p.leve)}">${h(v.reg)}</button>`).join('')}</div></section>` : ''}
    <section><h2>Últimos serviços</h2>${sv.map(s => linhaSv(s, a)).join('') || vazio('Nenhum serviço anotado.')}</section></div></div>`;
  }
};

/* ================= Combustível ================= */
TELAS.combustivel = {
  cab: () => `<h1>Combustível</h1><p class="sub">${R.mesNome(hoje())}</p><div class="acoes"><button class="b grava" data-a="folha:abastecer">${ic('bomba')}Registrar abastecimento</button></div>`,
  corpo() {
    const a = agora(), mes = a.slice(0, 7), l = B.dosMeses('ab', [mes]), todos = B.dosMeses('ab', Object.keys(B.ab)), L = l.reduce((t, x) => t + x.litros, 0), V = l.reduce((t, x) => t + x.valor, 0), km = Object.values(kmDoMes(mes)).reduce((t, x) => t + x, 0);
    const con = ativas().map(v => { const k = todos.filter(x => x.vtr === v.id && x.kml); return k.length && v.ref ? { v, m: k.reduce((t, x) => t + x.kml, 0) / k.length, n: k.length } : null; }).filter(Boolean).sort((x, y) => x.m / x.v.ref - y.m / y.v.ref);
    const conf = l.filter(x => x.alerta.length).length;
    return `<div class="kpi">${kpi('bomba', R.num(L) + ' L', 'em ' + R.plural(l.length, 'abastecimento'))}${kpi('dinheiro', R.num(V), 'reais no mês')}${kpi('painel', L ? R.num(V / L, 2) : '0', 'reais por litro, em média')}${kpi('rota', R.num(km), 'km rodados no mês')}${kpi('alerta', conf, 'para conferir', conf ? 'c-atr' : 'c-ok')}</div>
    <div class="duas"><section><h2>Últimos abastecimentos</h2>${todos.sort((x, y) => x.data < y.data ? 1 : -1).slice(0, 25).map(x => linhaAb(x, a)).join('') || vazio('Nenhum abastecimento registrado.')}</section>
    <section><h2>Consumo de tanque a tanque</h2><p class="nota">Do pior para o melhor, em relação ao esperado de cada viatura.</p>${con.slice(0, 16).map(c => { const p = c.m / c.v.ref; return `<a class="r com" href="#v${c.v.g}" data-k="${c.v.id}">${carro(c.v)}<div><span class="reg">${h(c.v.reg)} ${h(c.v.modelo)}</span><div class="bar ${p < .7 ? 'n3' : p < .85 ? 'n2' : ''}"><i style="width:${Math.min(100, p * 100).toFixed(0)}%"></i></div></div><span class="dir">${R.num(c.m, 1)} km/L<small>esperado ${R.num(c.v.ref, 1)}</small></span></a>`; }).join('') || vazio('A conta aparece a partir do segundo tanque cheio da mesma viatura.')}</section></div>`;
  }
};

/* ================= Multas ================= */
const ESTADO_MU = { identificar: 'Sem condutor', apurando: 'Em apuração', recurso: 'Em recurso', paga: 'Paga', cancelada: 'Cancelada' };
TELAS.multas = {
  cab: () => `<h1>Multas</h1><p class="sub">Informe o dia e a hora: o registro de saídas mostra quem estava com a viatura</p><div class="acoes"><button class="b grava" data-a="folha:multa">${ic('mais')}Registrar multa</button></div>`,
  corpo() {
    const hj = hoje(), l = B.todos('mu').sort((x, y) => (x.estado === 'identificar' ? 0 : 1) - (y.estado === 'identificar' ? 0 : 1) || (x.quando < y.quando ? 1 : -1));
    return `<section class="lista">${l.map(u => {
      const sug = u.estado === 'identificar' ? R.quemEstava(B.dosMeses('mov', mesesVivos()), u.vtr, u.quando) : null, venc = u.prazo && u.prazo < hj;
      return `<div class="r com alto" data-k="${u.id}">${carro(B.vtr[u.vtr])}<div><span class="reg">${h(u.reg)}, ${R.dBR(u.quando)} às ${R.hora(u.quando)}</span><small>${h(u.desc)}${u.local ? '. ' + h(u.local) : ''}</small><small>${u.auto ? 'Auto ' + h(u.auto) + '. ' : ''}${u.valor ? R.reais(u.valor) + '. ' : ''}${u.motNome ? 'Condutor: ' + h(u.motNome) : ''}</small>${u.estado === 'identificar' ? `<p style="margin-top:6px">${sug ? `Pelo registro de saídas, estava com <b>${h(sug.motNome)}</b> (${h(sug.dest)}, ${R.hora(sug.saida)} a ${sug.retorno ? R.hora(sug.retorno) : 'agora'}).` : 'Nenhuma saída registrada nesse horário nos meses carregados.'}${u.prazo ? ` <span class="${venc ? 'al3' : ''}">Indicar até ${R.dBR(u.prazo)}.</span>` : ''}</p>` : ''}</div>
      <div class="dir"><span class="pil ${u.estado === 'identificar' ? 'n3' : u.estado === 'paga' || u.estado === 'cancelada' ? '' : 'n1'}">${ESTADO_MU[u.estado]}</span>${sug ? `<button class="b grava" data-a="confirmaMu:${u.id}:${sug.mot}:${sug.id}">Confirmar</button>` : ''}<button class="lk" data-a="folha:multa:${u.id}">Abrir</button></div></div>`;
    }).join('') || vazio('Nenhuma multa registrada.')}</section>`;
  }
};

/* ================= Relatórios ================= */
/* km e saídas de cada dia do mês. Passar o dedo ou o mouse em um dia mostra os números dele. */
function porDia(mes) {
  const n = new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate(), d = Array.from({ length: n }, (_, i) => ({ dia: i + 1, km: 0, n: 0, sem: new Date(+mes.slice(0, 4), +mes.slice(5) - 1, i + 1).getDay() }));
  for (const m of B.dosMeses('mov', [mes])) if (m.saida.slice(0, 7) === mes) { const x = d[+m.saida.slice(8, 10) - 1]; x.n++; if (m.kmR != null) x.km += m.kmR - m.kmS; }
  return d;
}
function graficoDias(mes) {
  const d = porDia(mes), max = Math.max(...d.map(x => x.km)); if (!max) return '';
  const passo = [20, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000].find(p => max / p <= 4) || 20000, topo = Math.ceil(max / passo) * passo, linhas = Array.from({ length: Math.round(topo / passo) }, (_, i) => (i + 1) * passo);
  const maior = d.reduce((a, b) => b.km > a.km ? b : a), x = d[(U.dia || 0) - 1] || maior, SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  return `<section class="graf"><div class="tit"><h2>Km rodados por dia</h2><p aria-live="polite">${x === maior ? 'Dia de maior uso, ' : ''}${SEM[x.sem]}, ${String(x.dia).padStart(2, '0')}/${mes.slice(5)}: <b>${R.num(x.km)} km</b> em ${R.plural(x.n, 'saída')}</p></div>
  <div class="plot" tabindex="0" data-grafico role="group" aria-label="Km rodados por dia em ${R.mesNome(mes)}. Use as setas para ir de um dia a outro.">${linhas.map(l => `<span class="gl" style="bottom:${(l / topo * 100).toFixed(2)}%"><em>${R.num(l)}</em></span>`).join('')}<ol>${d.map(y => `<li data-dia="${y.dia}" class="${y.sem % 6 === 0 ? 'fds' : ''}${y === x ? ' vez' : ''}"><i style="height:${(y.km / topo * 100).toFixed(2)}%"></i><span>${y.dia === 1 || y.dia % 5 === 0 && y.dia < d.length - 1 || y.dia === d.length ? y.dia : ''}</span></li>`).join('')}</ol></div></section>`;
}
document.addEventListener('pointerover', e => { const l = e.target.closest && e.target.closest('[data-dia]'); if (l && U.dia !== +l.dataset.dia) { U.dia = +l.dataset.dia; desenha(); } });
document.addEventListener('click', e => { const l = e.target.closest('[data-dia]'); if (l) { U.dia = +l.dataset.dia; desenha(); } });
document.addEventListener('keydown', e => { if (!e.target.dataset || e.target.dataset.grafico === undefined || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const n = e.target.querySelectorAll('[data-dia]').length, atual = U.dia || +e.target.querySelector('.vez').dataset.dia; U.dia = Math.min(n, Math.max(1, atual + (e.key === 'ArrowRight' ? 1 : -1))); desenha(); });
const mesRel = () => U.mes || hoje().slice(0, 7);
const dadosMapa = mes => R.mapaMensal({ viaturas: B.todos('vtr').filter(v => v.estado !== 'inativa' || B.dosMeses('mov', [mes]).some(m => m.vtr === v.id)).sort((a, b) => a.g - b.g), movs: B.dosMeses('mov', [mes]), abast: B.dosMeses('ab', [mes]), servicos: B.todos('sv'), mes, agora: agora() });
TELAS.relatorios = {
  cab() {
    const m = mesRel();
    return `<h1>Relatórios</h1><p class="sub">Mapa mensal, saídas, condutores e passagens de serviço</p><div class="acoes"><div class="mes"><button data-a="mes:-1" aria-label="Mês anterior">${ic('antes')}</button><b>${R.mesNome(m)}</b><button data-a="mes:1" aria-label="Mês seguinte"${m >= hoje().slice(0, 7) ? ' disabled' : ''}>${ic('seta')}</button></div><button class="b v" data-a="folha:pdf">${ic('texto')}Ficha em branco</button><button class="b" data-a="excel">${ic('desce')}Excel do mês</button></div>`;
  },
  corpo() {
    const mes = mesRel(), s = U.seg.rel || 'mapa', a = agora(), abas = seg('rel', [['mapa', 'Mapa mensal'], ['saidas', 'Saídas'], ['cond', 'Condutores'], ['serv', 'Passagens de serviço']]);
    if (!B.mov[mes] || !B.ab[mes]) return abas + `<section>${vazio('Buscando os registros do mês…')}</section>`;
    if (s === 'saidas') {
      const q = R.norma(U.busca.rel || ''), l = B.dosMeses('mov', [mes]).filter(m => !q || R.norma([m.reg, m.motNome, m.dest, m.miss, m.sec].join(' ')).includes(q)).sort((x, y) => x.saida < y.saida ? 1 : -1), por = {};
      for (const m of l) { const k = m.sec || 'Sem seção'; por[k] = por[k] || { n: 0, km: 0 }; por[k].n++; por[k].km += m.kmR != null ? m.kmR - m.kmS : 0; }
      const max = Math.max(1, ...Object.values(por).map(x => x.km));
      return abas + `<div class="duas"><section class="lista"><label class="busca" style="margin-bottom:10px">${ic('busca')}<input type="search" id="br" data-u="busca.rel" value="${h(U.busca.rel || '')}" placeholder="Viatura, motorista, destino ou seção" aria-label="Procurar saída"></label>${l.slice(0, U.todasSai ? 9999 : 40).map(m => linhaMov({ ...m, dest: m.reg + ', ' + m.dest }, a)).join('') || vazio('Nenhuma saída neste mês.')}${l.length > 40 && !U.todasSai ? `<button class="lk" data-a="todasSai">Mostrar as ${l.length} saídas</button>` : ''}</section>
      <section><h2>Quem usou, em km</h2>${Object.entries(por).sort((x, y) => y[1].km - x[1].km).map(([k, x]) => `<div class="r"><div>${h(k)}<div class="bar"><i style="width:${(x.km / max * 100).toFixed(0)}%"></i></div></div><span class="dir">${R.num(x.km)} km<small>${x.n} ${x.n === 1 ? 'saída' : 'saídas'}</small></span></div>`).join('')}</section></div>`;
    }
    if (s === 'cond') {
      const l = B.todos('mot').filter(m => m.ativo !== false && m.cred).sort((x, y) => x.guerra.localeCompare(y.guerra, 'pt-BR'));
      return abas + `<section><div class="tit"><h2>Condutores autorizados</h2><button class="b v" data-a="pdfCond">${ic('desce')}PDF</button></div><table class="tg" style="margin-top:8px"><thead><tr><th>Condutor</th><th>Nome completo</th><th>CNH</th><th>Validade</th><th>Publicação</th></tr></thead><tbody>${l.map(m => { const d = R.statusDoc(m.val, a.slice(0, 10), B.cfg.avisoDoc); return `<tr><td><b class="cd" style="font-size:18px">${h(R.nomeMot(m))}</b></td><td>${h(m.nome)}</td><td>${h(m.cat)}</td><td>${d.nivel === 3 ? verm(d) : R.dBR(m.val)}</td><td>${h(m.bi || '')}</td></tr>`; }).join('')}</tbody></table><div class="lc">${l.map(m => `<div class="r"><div><span class="reg">${h(R.nomeMot(m))}</span><small>${h(m.nome)}</small><small>CNH ${h(m.cat)}, ${verm(R.statusDoc(m.val, a.slice(0, 10), B.cfg.avisoDoc), 1)}${m.bi ? ', ' + h(m.bi) : ''}</small></div></div>`).join('')}</div>${l.length ? '' : vazio('Nenhum condutor autorizado no cadastro.')}</section>`;
    }
    if (s === 'serv') {
      const l = B.todos('tu').sort((x, y) => x.ate < y.ate ? 1 : -1);
      return abas + `<section>${l.map(t => `<div class="r" data-k="${t.id}"><div><b style="font-weight:600">${h(t.nome)}</b> passou para ${h(t.para)}${t.oficial ? `<small>Oficial de dia: ${h(t.oficial)}</small>` : ''}<small>${R.quando(t.de, a)} a ${R.quando(t.ate, a)}. ${t.saidas} saídas, ${t.retornos} retornos${t.rua.length ? ', ' + t.rua.length + ' na rua' : ''}</small>${t.obs ? `<small>${h(t.obs)}</small>` : ''}</div><button class="b v" data-a="pdfServ:${t.id}">${ic('desce')}PDF</button></div>`).join('') || vazio('Nenhuma passagem de serviço ainda.')}</section>`;
    }
    const m = dadosMapa(mes), t = m.tot, max = Math.max(1, ...m.linhas.map(l => l.km)), disp = l => l.disp < .995 ? `<span class="al3">${R.num(l.disp * 100)}%</span>` : '100%';
    return abas + `<div class="kpi">${kpi('rota', R.num(t.km), 'km em ' + R.num(t.missoes) + ' saídas')}${kpi('dinheiro', R.num(t.gTotal), 'reais, ' + R.num(t.gComb) + ' de combustível e ' + R.num(t.gMan) + ' de oficina')}${kpi('painel', t.rkm ? R.num(t.rkm, 2) : '0', 'reais por km')}${kpi('bomba', t.kml ? R.num(t.kml, 1) : '0', 'km por litro')}${kpi('certo', R.num(t.disp * 100) + '%', 'da frota disponível', 'c-ok')}</div>
    ${graficoDias(mes)}<section><div class="tit"><h2>Desempenho por viatura</h2><button class="b v" data-a="pdfMapa">${ic('desce')}PDF</button></div><table class="tg" style="margin-top:8px"><thead><tr><th>Viatura</th><th class="d">Saídas</th><th class="d" style="width:20%">Km</th><th class="d">Litros</th><th class="d">Km/L</th><th class="d">Combustível</th><th class="d">Oficina</th><th class="d">R$ por km</th><th class="d">Disponível</th></tr></thead><tbody>${m.linhas.map(l => `<tr data-k="${l.v.id}"><td>${linkV(l.v)}<small style="display:block">${h(l.v.modelo)}</small></td><td class="d">${l.missoes}</td><td class="d">${R.num(l.km)}<div class="bar" style="margin-top:3px;height:5px"><i style="width:${(l.km / max * 100).toFixed(0)}%;margin-left:auto"></i></div></td><td class="d">${l.litros ? R.num(l.litros, 1) : ''}</td><td class="d">${l.kml ? R.num(l.kml, 1) : ''}</td><td class="d">${l.gComb ? R.reais(l.gComb) : ''}</td><td class="d">${l.gMan ? R.reais(l.gMan) : ''}</td><td class="d">${l.rkm ? R.num(l.rkm, 2) : ''}</td><td class="d">${disp(l)}</td></tr>`).join('')}</tbody></table>
    <div class="lc">${m.linhas.slice().sort((x, y) => y.km - x.km).map(l => `<a class="r com" href="#v${l.v.g}" data-k="${l.v.id}">${carro(l.v)}<div><span class="reg">${h(l.v.reg)} ${h(l.v.modelo)}</span><div class="bar"><i style="width:${(l.km / max * 100).toFixed(0)}%"></i></div><small>${[R.plural(l.missoes, 'saída'), l.kml && R.num(l.kml, 1) + ' km/L', l.gTotal && R.reais(l.gTotal), l.rkm && R.num(l.rkm, 2) + ' por km'].filter(Boolean).join(', ')}</small></div><span class="dir">${R.num(l.km)} km<small>${disp(l)} do mês</small></span></a>`).join('')}</div></section>`;
  }
};

/* ================= Ajustes ================= */
const FONTES = [
  ['SSV, Pirassununga', 'https://github.com/icaronutri/ssv-sistema-viaturas', 'O quadro de chaves digital, com quem retirou e a missão.'],
  ['SIGVTR, 20º BPM', 'https://github.com/checklist-vtr/sigvtr-web', 'Serviço por turno, hodômetro conferido na volta e avarias que só somem quando resolvidas.'],
  ['Viaturas do 17º RC Mec', 'https://github.com/anemona-hirose/tcc-mnt', 'Painel de disponibilidade e baixa para manutenção.'],
  ['Controle de viaturas CPA-7', 'https://github.com/03galassi/controle-viaturas-cpa7', 'Barra de quanto falta para a próxima troca de óleo.'],
  ['Frota Pública, UFS', 'https://github.com/marcosdosea/FrotaPublica', 'Revisão por quilômetro e por data para cada item da viatura.'],
  ['SGF, Prefeitura de Fortaleza', 'https://github.com/fcoedilson/sgf', 'Pedido, autorização e atendimento, e a multa ligada ao motorista.'],
  ['ROTA, FSPH', 'https://github.com/FSPH-SQD19/GestaoDeFrota-FSPH', 'Pneus, freios e luzes com problema impedem a saída.'],
  ['LubeLogger', 'https://github.com/hargata/lubelog', 'Consumo medido só entre tanques cheios.']
];
const NORMAS = [
  ['RISAER (RCA 34-1), arts. 83 a 87', 'https://www2.fab.mil.br/eear/images/cfc/cfc_cm_risaer.pdf', 'O que cabe ao Motorista-de-Dia e ao Despachante-de-Dia, que aqui é o graduado de dia.'],
  ['ICA 75-6/2011', 'https://pt.scribd.com/document/850360987/viaturas-da-fab', 'Formação do REG FAB e códigos de tipo, como P-2 e C-1. A norma foi substituída: confira os códigos em uso.'],
  ['Regimento do GAP-AF, art. 78', 'https://www.sislaer.fab.mil.br/TerminalWebCENDOC/VisualizadorHtml?codigoArquivo=39075&tipoMidia=0', 'Atribuições da Seção de Transporte de Superfície: CNH, licenciamento, multas, revisões e lavagem.'],
  ['IN SLTI/MP 3/2008', 'https://sites.unipampa.edu.br/frota/files/2012/09/3_-_2008-Veiculos_Oficiais_Anexos13.pdf', 'Dados mínimos de cada saída e colunas do mapa mensal de desempenho.']
];
TELAS.ajustes = {
  cab: () => '<h1>Ajustes</h1><p class="sub">Listas, prazos, cópia de segurança e de onde veio cada parte</p>',
  corpo() {
    if (!B.admin) return `<section>${vazio('Só o administrador muda os ajustes.')}</section>`;
    const c = B.cfg, real = B.modo === 'nuvem', fonte = l => l.map(([n, u, t]) => `<div class="r"><div><a href="${u}" target="_blank" rel="noopener"><b>${n}</b></a><small>${t}</small></div></div>`).join('');
    return `<div class="duas"><section><h2>Funcionamento</h2><form id="aj" novalidate style="display:grid;gap:16px;margin-top:10px">
    <div class="par">${cp('Organização', inp('om', c.om))}${cp('Fim do expediente', inp('expediente', c.expediente, 'type="time"'))}</div>
    <div class="tri">${cp('Tolerância de atraso', inp('tolerancia', c.tolerancia, numero), 'minutos')}${cp('Avisar documento', inp('avisoDoc', c.avisoDoc, numero), 'dias antes')}${cp('Avisar revisão', inp('avisoKm', c.avisoKm, numero), 'km antes')}</div>
    ${cp('Seções atendidas', area('secoes', c.secoes.join('\n'), 'rows="5"'), 'Uma por linha')}${cp('Destinos frequentes', area('destinos', c.destinos.join('\n'), 'rows="6"'), 'Um por linha')}
    ${cp('Itens da vistoria de saída', area('checklist', c.checklist.map(x => (x.c ? '* ' : '') + x.n).join('\n'), 'rows="8"'), 'Um por linha. Com * na frente, o problema impede a saída')}
    ${cp('Revisões de cada viatura nova', area('plano', c.plano.map(p => `${p.n}; ${p.km}; ${p.dias}`).join('\n'), 'rows="6"'), 'Item; km; dias. São prazos de partida: ajuste pelo manual de cada viatura, em Editar')}
    <div><button class="b" type="button" data-a="guardaAj">Guardar ajustes</button></div></form></section>
    <div>${typeof blocoAcessos === 'function' ? blocoAcessos() : ''}${typeof blocoRegistro === 'function' ? blocoRegistro() : ''}<section><h2>Cópia de segurança</h2><p class="nota" style="margin-bottom:12px">Guarda tudo em um arquivo: viaturas, motoristas, saídas, oficina e multas.</p><div class="chips" style="margin-bottom:14px"><button class="b" data-a="copia">${ic('desce')}Baixar cópia</button>${B.db ? '<button class="b v" data-a="folha:restaurar">Restaurar uma cópia</button>' : ''}${real ? '<button class="b p" data-a="folha:apagar">Apagar tudo</button>' : ''}</div></section>
    <section><h2>Sistemas estudados</h2><p class="nota">As funções foram refeitas do zero. Nenhum código foi copiado.</p>${fonte(FONTES)}</section><section><h2>Normas consultadas</h2>${fonte(NORMAS)}</section></div></div>`;
  }
};

/* ================= Botões das telas ================= */
Object.assign(ACOES, {
  maisMov: () => { U.verMov = (U.verMov || 0) + 20; desenha(); },
  mesAntes: b => roda(async () => { const m = R.mesMais(mesesVivos()[0] || hoje().slice(0, 7), -1); await B.carrega(m); U.verMov = (U.verMov || 0) + 20; desenha(); return Object.keys(B.mov[m]).length ? null : { msg: 'Nada registrado em ' + R.mesNome(m) + '.' }; }, b),
  todasSai: () => { U.todasSai = true; desenha(); },
  resolve: (id, b) => roda(() => Faz.resolveAvaria(id), b),
  confirmaMu: (id, mot, mov, b) => roda(() => Faz.multa({ ...B.mu[id], mot, mov, estado: 'apurando' }), b),
  mes: (n, b) => { U.mes = R.mesMais(mesRel(), +n); U.todasSai = false; U.dia = 0; desenha(); roda(() => B.carrega(U.mes), b); },
  excel: b => roda(() => Arquivos.excel(mesRel(), dadosMapa(mesRel())), b),
  pdfMapa: b => roda(() => Arquivos.mapa(mesRel(), dadosMapa(mesRel())), b),
  pdfCond: b => roda(() => Arquivos.condutores(), b),
  pdfServ: (id, b) => roda(() => Arquivos.servico(B.tu[id]), b),
  copia: b => roda(() => Arquivos.copia(), b),
  guardaAj: b => roda(() => {
    const f = le($('#aj')), ls = t => t.split('\n').map(x => x.trim()).filter(Boolean);
    return Faz.ajustes({
      om: f.om.trim() || R.PADRAO.om, expediente: f.expediente || '17:00', tolerancia: +f.tolerancia || 0, avisoDoc: +f.avisoDoc || 30, avisoKm: +f.avisoKm || 1000, secoes: ls(f.secoes), destinos: ls(f.destinos),
      checklist: ls(f.checklist).map(x => x.startsWith('*') ? { n: x.slice(1).trim(), c: 1 } : { n: x }).filter(x => x.n),
      plano: ls(f.plano).map(x => x.split(';').map(y => y.trim())).filter(x => x[0]).map(x => ({ n: x[0], km: R.lerNum(x[1]) || 0, dias: R.lerNum(x[2]) || 0, ...(/^lava/i.test(x[0]) ? { leve: 1 } : {}) }))
    });
  }, b)
});
