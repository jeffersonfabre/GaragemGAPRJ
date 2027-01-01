/* As janelas: saída, retorno, oficina, pedidos, cadastros, importação.
   monta(arg) devolve o conteúdo; muda(form) reage ao que se digita; envia(form) grava. */
'use strict';
const nv = v => v == null || v === '' ? null : R.lerNum(v);
const inteiro = v => { const n = nv(v); return n == null ? null : Math.round(n); };
function opcoesVtr(sel, serve) { /* serve(v) devolve '' se pode, ou o motivo de não poder */
  const l = ativas().map(v => [v, serve ? serve(v) : '']), t = v => `${v.g}. ${v.reg} ${v.modelo}`;
  return opt([['', 'Escolha a viatura']], sel) + grupo('Pode', l.filter(x => !x[1]).map(([v]) => [v.id, t(v)]), sel) + grupo('Não pode agora', l.filter(x => x[1]).map(([v, m]) => [v.id, `${t(v)}: ${m}`, v.id !== sel]), sel);
}
function opcoesMot(sel, vtr) {
  const uso = emUso(), hj = hoje();
  const l = B.todos('mot').filter(m => m.ativo !== false).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(m => {
    const outra = uso[m.id], motivo = outra && (!vtr || outra.id !== vtr.id) ? 'na rua com ' + outra.reg : !m.cred ? 'não autorizado' : !m.val ? 'sem validade da CNH' : m.val < hj ? 'CNH vencida' : vtr && !R.cnhServe(m.cat, vtr.cnh) ? 'CNH ' + m.cat + ', precisa de ' + vtr.cnh : '';
    return [m, motivo];
  });
  return opt([['', 'Escolha o motorista']], sel) + grupo('Pode dirigir', l.filter(x => !x[1]).map(([m]) => [m.id, `${R.nomeMot(m)} (${m.cat})`]), sel) + grupo('Não pode agora', l.filter(x => x[1]).map(([m, t]) => [m.id, `${R.nomeMot(m)}: ${t}`, m.id !== sel]), sel);
}
const conferencia = c => c.trava.map(t => `<p class="${t.contorna ? 'a' : 'x'}">${ic('alerta')}<span>${h(t.t)}</span></p>`).join('') + c.alerta.map(t => `<p class="a">${ic('alerta')}<span>${h(t.t)}</span></p>`).join('');

/* ---------- toque na vaga ---------- */
FOLHAS.rapida = {
  monta(id) {
    const v = B.vtr[id]; if (!v) return null;
    const a = agora(), hj = a.slice(0, 10), m = v.mov, r = R.piorRevisao(v, hj, B.cfg), c = R.statusDoc(v.crlv, hj, B.cfg.avisoDoc), res = reservaDe(id, a), avs = avariasDe(id);
    const b = (x, t, k = 'v') => `<button type="button" class="b ${k} grava" data-a="${x}">${t}</button>`;
    const estado = v.estado === 'baixada' ? `<div class="cartaz"><span>${pilula(v)} há ${R.duracao(R.minEntre(v.baixa.desde, a))}</span><span class="reg">${h(v.baixa.motivo)}</span><span>${h(v.baixa.oficina || 'Oficina não informada')}${v.baixa.prev ? ', previsão ' + R.dBR(v.baixa.prev) : ''}</span></div>`
      : m ? `<div class="cartaz"><span>${pilula(v)}</span><span class="reg">${h(m.motNome)}, ${h(m.dest)}</span><span>${m.miss ? h(m.miss) + '. ' : ''}Saiu ${R.quando(m.saida, a)} com ${R.num(m.kmS)} km, volta ${R.quando(m.prev, a)}${atrasada(v, a) ? ` <span class="al3">(${R.duracao(R.minEntre(m.prev, a))} de atraso)</span>` : ''}</span>${ligaCel((B.mot[m.mot] || {}).cel, 'Ligar para ')}</div>`
      : res ? `<div class="cartaz"><span><span class="pil rua">${ic('agenda')}Reservada</span></span><span class="reg">${R.quando(res.ida, a)}, ${h(res.dest)}</span><span>${h(R.nomeMot(B.mot[res.mot]))}, pedido ${res.num}</span></div>` : '';
    const acao = v.estado === 'baixada' ? b('folha:servico:' + id, 'Liberar viatura', '') : m ? b('folha:retorno:' + id, 'Registrar retorno', '') + `<button type="button" class="b v" data-a="folha:pdf:${m.mes}.${m.id}">${ic('texto')}Ficha em PDF</button>` : res ? b('folha:saida:ped-' + res.id, 'Dar saída do pedido', '') + b('folha:saida:' + id, 'Outra saída') : b('folha:saida:' + id, ic('chave') + 'Registrar saída', '');
    return {
      carro: v, titulo: h(v.reg) + ' ' + h(v.modelo), sub: `Vaga ${v.g}, placa ${h(v.placa || 'não informada')}, ${h(R.tipoNome(v.tipo)).toLowerCase()}`,
      corpo: `${estado}<div class="chips" style="display:grid;grid-template-columns:repeat(${m || v.estado === 'baixada' || !res ? 1 : 2},minmax(0,1fr))">${acao}</div>
      <dl><dt>Hodômetro</dt><dd>${R.num(v.km)} km</dd><dt>Tanque</dt><dd>${v.cb == null ? 'não informado' : R.FRACAO[v.cb].toLowerCase()}</dd><dt>Próxima revisão</dt><dd>${r ? (r.nivel === 3 ? `<span class="al3">${h(r.n)}: ${r.texto.toLowerCase()}</span>` : `${h(r.n)}: ${r.texto.toLowerCase()}`) : 'sem plano'}</dd><dt>Licenciamento</dt><dd>${verm(c)}</dd>${avs.length ? `<dt>Avarias</dt><dd>${avs.map(x => h(x.desc)).join('; ')}</dd>` : ''}</dl>
      <div class="chips">${b('folha:abastecer:' + id, 'Abastecer')}${b('folha:avaria:' + id, 'Anotar avaria')}${v.estado === 'ok' && !m ? b('folha:baixar:' + id, 'Baixar') : ''}<a class="b v" href="#v${v.g}">Abrir ficha</a></div>`
    };
  }
};

/* ---------- saída ---------- */
FOLHAS.saida = {
  monta(arg) {
    const ped = arg.startsWith('ped-') ? B.ped[arg.slice(4)] : null, id = ped ? ped.vtr : arg, v = B.vtr[id];
    if (!B.todos('mot').some(m => m.ativo !== false)) { avisa('Cadastre os motoristas primeiro: sem motorista autorizado, a chave não sai.', null, true); location.hash = '#motoristas'; return null; }
    return {
      titulo: 'Registrar saída', sub: ped ? `Pedido ${ped.num}, ${h(ped.sec)}` : 'A chave só sai com tudo conferido', botao: 'Entregar a chave',
      corpo: `${cp('Viatura', selec('vtr', opcoesVtr(id, x => x.mov ? 'na rua com ' + x.mov.motNome : x.estado === 'baixada' ? 'baixada' : '')))}
      ${cp('Motorista', selec('mot', opcoesMot(ped ? ped.mot : '', v)))}
      ${cp('Destino', inp('dest', ped ? ped.dest : '', 'list="l-dest" maxlength="80"'))}${lista('l-dest', destinos())}
      <div class="par">${cp('Missão', inp('miss', ped ? ped.fin : '', 'list="l-miss" maxlength="80"'))}${cp('Seção atendida', inp('sec', ped ? ped.sec : '', 'list="l-sec" maxlength="40"'))}</div>${lista('l-miss', missoes())}${lista('l-sec', secoes())}
      <div class="gr cp">${cpDH('Previsão de volta', 'prev', ped && ped.volta > agora() ? ped.volta : '')}<div class="chips"><button type="button" data-a="prev:60">1 hora</button><button type="button" data-a="prev:120">2 horas</button><button type="button" data-a="prev:240">4 horas</button><button type="button" data-a="prev:fim">Fim do expediente</button></div></div>
      <div class="par">${cp('Hodômetro na saída', inp('km', v ? v.km : '', numero), '', 'km')}<div>${tanque(v && v.cb != null ? v.cb : 4)}</div></div>
      <fieldset><legend>Vistoria com o motorista</legend><div class="chips" style="margin:6px 0 8px"><button type="button" data-a="tudoOk">Tudo certo</button></div>${B.cfg.checklist.map((x, i) => `<div class="ck"><span>${h(x.n)}</span><div class="op"><label><input type="radio" name="ck${i}" value="ok" aria-label="${h(x.n)}: certo">Certo</label><label class="pb"><input type="radio" name="ck${i}" value="pb" aria-label="${h(x.n)}: problema">Problema</label></div><input name="cko${i}" id="f-cko${i}" placeholder="O que foi?" aria-label="O que há com ${h(x.n)}" hidden></div>`).join('')}</fieldset>
      <div class="conf" id="conf" aria-live="polite"></div>
      <div id="lib" class="cp" hidden>${cp('Oficial que autorizou', inp('libq', (B.eu && B.eu.papel === 'oficial' && B.eu.nome) || (B.cfg.turno && B.cfg.turno.oficial) || '', 'maxlength="60"'))}${cp('Motivo', inp('libm', '', 'maxlength="140"'))}</div>
      <details><summary>Passageiros, autorização e observação</summary><div class="cp" style="gap:16px;padding-top:8px"><div class="par">${cp('Quantos passageiros', inp('pax', ped ? ped.pax : '', numero), 'Sem contar o motorista')}${cp('Ordem ou autorização', inp('aut', ped ? 'Pedido ' + ped.num + (ped.decidiu ? ', ' + ped.decidiu : '') : '', 'maxlength="60"'), 'Se houver')}</div>${cp('Nomes dos passageiros', inp('paxn', '', 'maxlength="300"'), 'Se quiser, separados por vírgula. Saem na ficha')}${cp('Observação', area('obs', ped && ped.carga ? 'Carga: ' + ped.carga : ''))}</div></details>${horaAgora('Hora da saída', 'quando')}`
    };
  },
  dados(f, arg) {
    const d = le(f), pb = [], faltam = [];
    B.cfg.checklist.forEach((x, i) => { if (d['ck' + i] === 'pb') pb.push({ ...x, o: (d['cko' + i] || '').trim() }); else if (!d['ck' + i]) faltam.push(x.n); });
    return { d, pb, faltam, v: B.vtr[d.vtr], m: B.mot[d.mot], kmS: inteiro(d.km) };
  },
  muda(f, arg, ev) {
    const nome = ev && ev.target.name;
    if (nome === 'vtr') { const v = B.vtr[f.vtr.value]; f.km.value = v ? v.km : ''; if (v && v.cb != null) { f.cb.value = v.cb; f.cb.style.setProperty('--p', v.cb * 12.5 + '%'); $('#f-cb-t').textContent = R.FRACAO[v.cb]; } f.mot.innerHTML = opcoesMot(f.mot.value, v); }
    const { d, pb, v, m, kmS } = this.dados(f, arg);
    B.cfg.checklist.forEach((x, i) => { f['cko' + i].hidden = d['ck' + i] !== 'pb'; });
    const c = R.conferirSaida({ vtr: v, mot: m, agora: d.quando || agora(), kmS, combS: +d.cb, problemas: pb, avarias: v ? avariasDe(v.id) : [], emUso: emUso(), cfg: B.cfg });
    pinta($('#conf'), v || m ? conferencia(c) || `<p>${ic('certo')}<span>Viatura e motorista liberados.</span></p>` : '');
    $('#lib').hidden = !c.pedeAutorizacao; $('#f-envia').disabled = !c.libera;
  },
  async envia(f, arg) {
    const { d, pb, faltam, v, m, kmS } = this.dados(f, arg);
    if (!v) throw new Error('Escolha a viatura.'); if (!m) throw new Error('Escolha o motorista.');
    if (!d.dest.trim()) throw new Error('Informe o destino.'); if (kmS == null) throw new Error('Informe o hodômetro.');
    if (faltam.length) throw new Error(faltam.length === B.cfg.checklist.length ? 'Faça a vistoria: toque em Tudo certo ou marque o problema.' : 'Falta conferir: ' + faltam.join(', ') + '.');
    const vago = pb.find(p => !p.o); if (vago) throw new Error('Escreva qual é o problema em ' + vago.n.toLowerCase() + '.');
    const nomes = d.paxn.split(/[,;]/).map(x => x.trim()).filter(Boolean);
    if (inteiro(d.pax) != null && nomes.length > inteiro(d.pax)) throw new Error('Há mais nomes do que a quantidade de passageiros. Confira os dois.');
    const r = await Faz.saida({ vtr: v.id, mot: m.id, dest: d.dest.trim(), miss: d.miss.trim(), sec: d.sec.trim(), aut: d.aut.trim(), pax: inteiro(d.pax) ?? nomes.length, paxN: nomes.join(', '), prev: d.prev, saida: d.quando, kmS, cbS: +d.cb, pb, obs: d.obs.trim(), lib: { quem: d.libq.trim(), motivo: d.libm.trim() }, ped: arg.startsWith('ped-') ? arg.slice(4) : null });
    U.filtro = ''; saiu = { id: r.mov.id, desfaz: r.desfaz };
    return { depois: () => Folha.abre('pdf', r.mov.mes + '.' + r.mov.id) };
  }
};
/* ---------- papel: a ficha da saída, ou a ficha em branco para quando faltar internet ---------- */
let saiu = null, papel = null;
FOLHAS.pdf = {
  monta(arg) {
    papel = null;
    const [mes, id] = arg.split('.'), m = id ? (B.mov[mes] || {})[id] : null, nova = m && saiu && saiu.id === id && !m.retorno, bt = (a, i, t, k = 'v') => `<button type="button" class="b ${k}" data-a="${a}" disabled>${ic(i)}${t}</button>`;
    if (id && !m) return null;
    return {
      titulo: !m ? 'Ficha em branco' : nova ? 'Chave entregue' : 'Ficha da saída', sub: m ? `${h(m.reg)}, ${h(m.motNome)}` : 'Para preencher à mão quando faltar internet', carro: m ? B.vtr[m.vtr] : null,
      antes: nova ? '<button type="button" class="b p" data-a="desfazSaida">Desfazer a saída</button><button type="button" class="b" data-a="fecha">Pronto</button>' : '',
      corpo: `${m ? `<div class="cartaz"><span class="reg">${h(m.dest)}</span><span>Saiu ${R.quando(m.saida, agora())} com ${R.num(m.kmS)} km, ${m.retorno ? 'voltou ' + R.quando(m.retorno, agora()) : 'volta ' + R.quando(m.prev, agora())}</span></div>` : '<p>Deixe algumas cópias impressas na garagem. Uma folha serve para uma saída e a sua volta.</p>'}
      <p id="papel" role="status">Gerando o PDF…</p><div class="chips">${bt('papelImprime', 'texto', 'Abrir para imprimir', '')}${bt('papelBaixa', 'desce', 'Baixar PDF')}${bt('papelEnvia', 'sobe', 'Enviar')}</div>
      <p><small>${m ? 'O motorista leva uma cópia. A ficha continua no sistema: em Relatórios, Saídas, e na ficha da viatura.' : 'Quando a internet voltar, registre a saída e a chegada com as horas que estão no papel.'}</small></p>`
    };
  },
  muda(f, arg, ev) { if (!ev) this.gera(f, arg); },
  async gera(f, arg) {
    try {
      const [mes, id] = arg.split('.'), p = id ? await Arquivos.ficha(B.mov[mes][id]) : await Arquivos.branco(); if (!f.isConnected) return;
      const arq = new File([p.dados], p.nome, { type: 'application/pdf' }); papel = { ...p, arq, url: URL.createObjectURL(arq) };
      $('#papel').textContent = 'PDF pronto.';
      const envia = !!navigator.canShare && navigator.canShare({ files: [arq] });
      $$('[data-a^=papel]', f).forEach(b => { b.disabled = false; if (b.dataset.a === 'papelEnvia') b.hidden = !envia; });
    } catch (e) { if (f.isConnected) { const x = $('#papel'); x.className = 'al3'; x.textContent = (arg.includes('.') ? 'A saída foi registrada, mas o PDF não saiu. ' : '') + (e.message || 'Tente de novo.'); } }
  }
};
Object.assign(ACOES, {
  papelImprime: () => { if (!papel) return; const j = window.open(papel.url, '_blank'); if (!j) { const a = document.createElement('a'); a.href = papel.url; a.download = papel.nome; a.click(); } },
  papelBaixa: b => roda(async () => { await Arquivos.salva(papel.nome, papel.dados); $('#papel').textContent = 'PDF baixado: ' + papel.nome; return null; }, b),
  papelEnvia: () => papel && navigator.share({ files: [papel.arq], title: papel.nome }).catch(e => { if (e.name !== 'AbortError') Folha.erro('Não consegui enviar. Baixe o PDF e mande pelo aplicativo.'); }),
  desfazSaida: async b => { const f = saiu && saiu.desfaz; if (!f) return; const r = await roda(async () => { await f(); return { msg: 'Saída desfeita.' }; }, b); if (r) { saiu = null; Folha.fecha(); avisa(r.msg); } }
});
/* ---------- retorno ---------- */
FOLHAS.retorno = {
  monta(id) {
    const v = B.vtr[id]; if (!v || !v.mov) return null;
    const m = v.mov, a = agora();
    return {
      carro: v, titulo: 'Registrar retorno', sub: `${h(v.reg)} ${h(v.modelo)}, ${h(m.motNome)}`, botao: 'Receber a chave',
      corpo: `<div class="cartaz"><span class="reg">${h(m.dest)}</span><span>Saiu ${R.quando(m.saida, a)} com ${R.num(m.kmS)} km</span></div>
      ${cp('Hodômetro na chegada', inp('km', '', numero + ` placeholder="${m.kmS}"`), '<span id="rodou">Digite o que está no painel</span>', 'km')}
      <div class="chips"><button type="button" data-a="soma:10">+10 km</button><button type="button" data-a="soma:50">+50 km</button><button type="button" data-a="soma:0">Igual à saída</button></div>
      ${tanque(v.cb != null ? v.cb : 4)}<div class="conf" id="conf" aria-live="polite"></div>
      ${cp('Problemas na viatura', area('pbs', '', 'placeholder="Exemplo: farol direito queimado"'), 'Um por linha. Cada um vira uma avaria aberta')}${cp('Observação da missão', inp('obs', '', 'maxlength="200"'))}${horaAgora('Hora da chegada', 'quando')}`
    };
  },
  muda(f, id) {
    const v = B.vtr[id], km = inteiro(f.km.value); if (!v || !v.mov) return;
    if (km == null) { $('#rodou').textContent = 'Digite o que está no painel'; pinta($('#conf'), ''); $('#f-envia').disabled = false; return; }
    const c = R.conferirRetorno(v.mov, km, f.quando.value || agora());
    $('#rodou').textContent = c.trava.length ? '' : `Rodou ${R.num(c.rodou)} km em ${R.duracao(c.min)}`;
    pinta($('#conf'), conferencia(c)); $('#f-envia').disabled = !!c.trava.length;
  },
  envia(f, id) {
    const d = le(f), km = inteiro(d.km); if (km == null) throw new Error('Informe o hodômetro da chegada.');
    return Faz.retorno({ vtr: id, kmR: km, cbR: +d.cb, retorno: d.quando, obs: d.obs.trim(), pb: d.pbs.split('\n').map(x => x.trim()).filter(Boolean).map(n => ({ n })) });
  }
};
FOLHAS.corrigir = {
  monta(arg) {
    const [mes, id] = arg.split('.'), m = (B.mov[mes] || {})[id]; if (!m) return null;
    return { titulo: 'Corrigir saída', sub: `${h(m.reg)}, ${h(m.motNome)}, ${h(m.dest)}`, botao: 'Guardar correção', corpo: `<div class="par">${cp('Hodômetro na saída', inp('kmS', m.kmS, numero))}${cp('Hodômetro na chegada', inp('kmR', m.kmR, numero))}</div><div class="par dt">${cpDH('Saída', 'saida', m.saida)}${cpDH('Chegada', 'retorno', m.retorno)}</div>${cp('Motivo da correção', inp('motivo', '', 'maxlength="140"'), 'Os valores antigos ficam guardados junto do registro')}` };
  },
  envia(f, arg) { const d = le(f), [mes, id] = arg.split('.'); return Faz.corrige(id, mes, { kmS: inteiro(d.kmS), kmR: inteiro(d.kmR), saida: d.saida, retorno: d.retorno, motivo: d.motivo.trim() }); }
};

/* ---------- combustível ---------- */
FOLHAS.abastecer = {
  monta(id) {
    const v = B.vtr[id];
    return {
      titulo: 'Registrar abastecimento', sub: v ? `${h(v.reg)} ${h(v.modelo)}, ${h(v.comb).toLowerCase()}` : '', botao: 'Anotar',
      corpo: `${v ? `<input type="hidden" name="vtr" value="${v.id}">` : cp('Viatura', selec('vtr', opcoesVtr('')))}${cp('Hodômetro', inp('km', v ? v.km : '', numero), '', 'km')}<div class="par">${cp('Litros', inp('litros', '', decimal))}${cp('Valor total', inp('valor', '', decimal), 'Em reais')}</div>
      <label class="mk"><input type="checkbox" name="cheio" value="1" checked><span><b>Encheu o tanque</b><br><small>O consumo só é calculado de tanque cheio a tanque cheio</small></span></label><div class="conf" id="conf" aria-live="polite"></div>
      ${cp('Motorista', selec('mot', opt([['', 'Não informar'], ...B.todos('mot').filter(m => m.ativo !== false).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(m => [m.id, R.nomeMot(m)])], v && v.mov ? v.mov.mot : '')))}${cp('Posto', inp('posto', '', 'list="l-posto" maxlength="60"'))}${lista('l-posto', B.dosMeses('ab', Object.keys(B.ab)).map(x => x.posto))}${horaAgora('Data', 'quando')}`
    };
  },
  muda(f, id, ev) {
    const v = B.vtr[f.vtr.value]; if (ev && ev.target.name === 'vtr' && v) f.km.value = v.km;
    const d = le(f), l = nv(d.litros), km = inteiro(d.km);
    if (!v || !l || !km) { pinta($('#conf'), ''); return; }
    const c = R.consumo(v.cheio, { km, litros: l, valor: nv(d.valor) || 0, cheio: !!d.cheio }, v);
    pinta($('#conf'), c.alerta.map(t => `<p class="a">${ic('alerta')}<span>${h(t)}</span></p>`).join('') || (c.kml ? `<p>${ic('ok')}<span>${R.num(c.kml, 1)} km por litro desde o último tanque cheio.</span></p>` : ''));
  },
  envia(f) { const d = le(f); if (!d.vtr) throw new Error('Escolha a viatura.'); return Faz.abastece({ vtr: d.vtr, km: inteiro(d.km), litros: nv(d.litros), valor: nv(d.valor), cheio: !!d.cheio, mot: d.mot, posto: d.posto.trim(), data: d.quando }); }
};

/* ---------- oficina ---------- */
const oficinas = () => lista('l-ofi', ['Oficina da garagem', ...B.todos('sv').map(s => s.oficina)]);
FOLHAS.baixar = {
  monta: id => ({ titulo: 'Baixar viatura', sub: B.vtr[id] ? h(B.vtr[id].reg) + ' ' + h(B.vtr[id].modelo) : 'A chave fica presa até a oficina liberar', botao: 'Baixar', corpo: `${B.vtr[id] ? `<input type="hidden" name="vtr" value="${id}">` : cp('Viatura', selec('vtr', opcoesVtr('', v => v.mov ? 'na rua' : v.estado === 'baixada' ? 'já baixada' : '')))}${cp('Motivo', inp('motivo', '', 'maxlength="120"'))}${cp('Oficina', inp('oficina', '', 'list="l-ofi" maxlength="60"'))}${oficinas()}${cp('Previsão de volta', inp('prev', '', 'type="date"'), 'Deixe em branco se ainda não souber')}` }),
  envia(f) { const d = le(f); if (!d.vtr) throw new Error('Escolha a viatura.'); return Faz.baixa({ vtr: d.vtr, motivo: d.motivo.trim(), oficina: d.oficina.trim(), prev: d.prev }); }
};
FOLHAS.servico = {
  monta(arg) {
    const [id, i] = arg.split('.'), v = B.vtr[id], bx = v && v.estado === 'baixada';
    return { titulo: bx ? 'Liberar viatura' : 'Anotar serviço', sub: v ? `${h(v.reg)} ${h(v.modelo)}${bx ? ', ' + h(v.baixa.motivo).toLowerCase() : ''}` : '', botao: bx ? 'Liberar' : 'Anotar', corpo: `${v ? `<input type="hidden" name="vtr" value="${id}">` : cp('Viatura', selec('vtr', opcoesVtr('')))}<div id="itens">${this.itens(v, i)}</div>${cp(bx ? 'O que foi feito' : 'Outro serviço', inp('desc', '', 'maxlength="160"'))}<div class="par">${cp('Hodômetro', inp('km', v ? v.km : '', numero))}${cp('Valor', inp('valor', '', decimal), 'Em reais')}</div>${cp('Oficina', inp('oficina', bx ? v.baixa.oficina : '', 'list="l-ofi" maxlength="60"'))}${oficinas()}${horaAgora('Data', 'quando')}` };
  },
  itens(v, i) {
    if (!v) return ''; const avs = avariasDe(v.id), hj = hoje();
    return `<fieldset><legend>Revisões feitas</legend>${v.plano.map((p, k) => `<label class="mk"><input type="checkbox" name="itens" value="${h(p.n)}"${String(k) === i ? ' checked' : ''}><span>${h(p.n)} <small>${R.statusItem(p, v.km, hj, B.cfg).texto.toLowerCase()}</small></span></label>`).join('')}</fieldset>${avs.length ? `<fieldset style="margin-top:16px"><legend>Avarias resolvidas</legend>${avs.map(x => `<label class="mk"><input type="checkbox" name="avs" value="${x.id}"><span>${h(x.desc)}</span></label>`).join('')}</fieldset>` : ''}`;
  },
  muda(f, arg, ev) { if (ev && ev.target.name === 'vtr') { const v = B.vtr[f.vtr.value]; $('#itens').innerHTML = this.itens(v); f.km.value = v ? v.km : ''; } },
  envia(f) { const d = le(f); if (!d.vtr) throw new Error('Escolha a viatura.'); return Faz.servico({ vtr: d.vtr, itens: [].concat(d.itens || []), avs: [].concat(d.avs || []), desc: d.desc.trim(), km: inteiro(d.km), valor: nv(d.valor), oficina: d.oficina.trim(), data: d.quando }); }
};
FOLHAS.avaria = {
  monta: id => ({ titulo: 'Anotar avaria', sub: B.vtr[id] ? h(B.vtr[id].reg) + ' ' + h(B.vtr[id].modelo) : '', botao: 'Anotar', corpo: `${B.vtr[id] ? `<input type="hidden" name="vtr" value="${id}">` : cp('Viatura', selec('vtr', opcoesVtr('')))}${cp('O que está errado', inp('desc', '', 'maxlength="140"'), 'Se a viatura não pode rodar, use Baixar')}` }),
  envia(f) { const d = le(f); if (!d.vtr) throw new Error('Escolha a viatura.'); return Faz.avaria({ vtr: d.vtr, desc: d.desc.trim() }); }
};

/* ---------- pedidos ---------- */
FOLHAS.pedido = {
  monta(id) {
    const p = B.ped[id] || {};
    return { titulo: p.id ? 'Alterar pedido ' + p.num : 'Novo pedido de viatura', botao: p.id ? 'Guardar' : 'Registrar pedido', corpo: `<div class="par">${cp('Seção', inp('sec', p.sec, 'list="l-sec" maxlength="40"'))}${cp('Quem pede', inp('quem', p.quem, 'maxlength="60"'))}</div>${lista('l-sec', secoes())}${cp('Destino', inp('dest', p.dest, 'list="l-dest" maxlength="80"'))}${lista('l-dest', destinos())}${cp('Missão', inp('fin', p.fin, 'list="l-miss" maxlength="80"'))}${lista('l-miss', missoes())}<div class="par dt">${cpDH('Ida', 'ida', p.ida)}${cpDH('Volta', 'volta', p.volta)}</div><div class="par">${cp('Quantos passageiros', inp('pax', p.pax, numero), 'Sem contar o motorista')}${cp('Carga', inp('carga', p.carga, 'maxlength="100"'), 'Se houver')}</div>` };
  },
  muda(f, id, ev) { if (ev && ev.target.name === 'ida' && f.ida.value && (!f.volta.value || f.volta.value <= f.ida.value)) { f.volta.value = R.maisMin(f.ida.value, 180); avisaMuda(f, 'volta'); } },
  async envia(f, id) { const d = le(f), r = await Faz.pedido({ ...(id && B.ped[id] ? { id } : {}), sec: d.sec.trim(), quem: d.quem.trim(), dest: d.dest.trim(), fin: d.fin.trim(), ida: d.ida, volta: d.volta, pax: inteiro(d.pax) || 0, carga: d.carga.trim() }); U.seg.ped = 'pendente'; return r; }
};
FOLHAS.decidir = {
  monta(id) {
    const p = B.ped[id]; if (!p) return null;
    if (p.estado === 'pendente' && !podeDecidir()) { avisa('Quem aprova ou nega o pedido é o oficial de dia.', null, true); return null; }
    const a = agora(), mes = a.slice(0, 7), s = R.sugerir({ viaturas: ativas(), pedido: p, pedidos: B.todos('ped'), kmMes: kmDoMes(mes), hoje: p.ida.slice(0, 10) }), top = s.filter(x => x.serve).slice(0, 3), resto = s.filter(x => !top.includes(x)), atual = p.vtr || (top[0] && top[0].v.id) || '';
    const linha = x => `<label class="mk"><input type="radio" name="esc" value="${x.v.id}"${x.v.id === atual ? ' checked' : ''}>${carro(x.v)}<span><b>${h(x.v.reg)} ${h(x.v.modelo)}</b><br><small>${x.v.lot} lugares, ${R.num(x.km)} km neste mês${x.v.mov ? ', na rua até ' + R.quando(x.v.mov.prev, a) : ''}</small></span></label>`;
    return {
      titulo: 'Pedido ' + p.num, sub: `${h(p.sec)}${p.quem ? ', ' + h(p.quem) : ''}`, botao: p.estado === 'aprovado' ? 'Guardar' : 'Aprovar', antes: `<button type="button" class="b p" data-a="nega:${id}">${p.estado === 'aprovado' ? 'Cancelar pedido' : 'Negar'}</button>`,
      corpo: `<div class="cartaz"><span class="reg">${h(p.dest)}</span><span>${R.quando(p.ida, a)} a ${R.quando(p.volta, a)}. ${p.pax ? R.plural(p.pax, 'passageiro') : 'Sem passageiro'}${p.carga ? '. Carga: ' + h(p.carga).toLowerCase() : ''}${p.fin ? '. ' + h(p.fin) : ''}</span><button type="button" class="lk" style="justify-self:start" data-a="folha:pedido:${id}">Alterar o pedido</button></div>
      <fieldset><legend>Viatura</legend>${top.length ? `<small>Cabem todos, estão livres no horário e rodaram menos no mês</small>${top.map(linha).join('')}` : `<p class="al3">${s.length ? 'Nenhuma viatura desse tipo está livre no horário.' : 'Nenhuma viatura livre nesse horário.'}</p>`}
      ${resto.length ? `<label class="mk"><input type="radio" name="esc" value="outra"${atual && !top.some(x => x.v.id === atual) ? ' checked' : ''}><span style="flex:1"><b>Outra</b>${selec('outra', opt([['', 'Escolha'], ...resto.map(x => [x.v.id, `${x.v.g}. ${x.v.reg} ${x.v.modelo}, ${x.v.lot} lugares`])], p.vtr))}</span></label>` : ''}</fieldset>
      ${cp('Motorista', selec('mot', this.motoristas(p, B.vtr[atual], p.mot)))}<div id="neg" hidden>${cp('Motivo', inp('motivo', p.motivo, 'maxlength="140"'))}</div>`
    };
  },
  motoristas(p, v, sel) {
    const l = B.todos('mot').filter(m => m.ativo !== false).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(m => {
      const ch = B.todos('ped').find(x => x.id !== p.id && x.estado === 'aprovado' && x.mot === m.id && R.cruza(x.ida, x.volta, p.ida, p.volta));
      return [m, !m.cred ? 'não autorizado' : !m.val || m.val < p.ida.slice(0, 10) ? 'CNH vencida na data' : v && !R.cnhServe(m.cat, v.cnh) ? 'CNH ' + m.cat + ', precisa de ' + v.cnh : ch ? 'no pedido ' + ch.num : ''];
    });
    return opt([['', 'Escolha o motorista']], sel) + grupo('Pode', l.filter(x => !x[1]).map(([m]) => [m.id, `${R.nomeMot(m)} (${m.cat})`]), sel) + grupo('Não pode', l.filter(x => x[1]).map(([m, t]) => [m.id, `${R.nomeMot(m)}: ${t}`, true]), '');
  },
  escolhida: f => { const e = (f.querySelector('[name=esc]:checked') || {}).value; return e === 'outra' ? f.outra.value : e || ''; },
  muda(f, id, ev) {
    if (!ev || !['esc', 'outra'].includes(ev.target.name)) return;
    if (ev.target.name === 'outra') f.querySelector('[name=esc][value=outra]').checked = true;
    f.mot.innerHTML = this.motoristas(B.ped[id], B.vtr[this.escolhida(f)], f.mot.value);
  },
  envia(f, id) { return Faz.decide(id, { estado: 'aprovado', vtr: this.escolhida(f), mot: f.mot.value }); }
};

/* ---------- cadastros ---------- */
FOLHAS.vtr = {
  monta(arg) {
    const v = B.vtr[arg], g = v ? v.g : /^g\d+$/.test(arg) ? +arg.slice(1) : Faz.vagaLivre(new Set(ativas().map(x => x.g))), x = v || {};
    const plano = v ? v.plano : B.cfg.plano;
    return {
      titulo: v ? 'Editar viatura' : 'Nova viatura', sub: 'Vaga ' + g, carro: v, botao: 'Guardar', antes: v ? `<button type="button" class="b p" data-a="retira:${v.id}">Tirar da carga</button>` : '',
      corpo: `<div class="par">${cp('REG FAB', inp('reg', x.reg, 'maxlength="10" autocapitalize="characters"'), '<span id="lido">Exemplo: 19BP042</span>')}${cp('Placa', inp('placa', x.placa, 'maxlength="8" autocapitalize="characters"'))}</div>
      <div class="cp"><button type="button" class="b v" style="justify-self:start" data-a="buscaPlaca">${ic('busca')}Buscar dados pela placa</button><small id="dplaca" role="status">Grátis, até 5 viaturas por mês. Envia a placa ao serviço fipe.api.br</small></div>
      <div class="par">${cp('Marca', inp('marca', x.marca, 'list="l-marca" maxlength="30" autocomplete="off"'))}${cp('Modelo', inp('modelo', x.modelo, 'list="l-modelo" maxlength="60" autocomplete="off"'), '<span id="dfipe">Escolha a marca e veja os modelos</span>')}</div><datalist id="l-marca"></datalist><datalist id="l-modelo"></datalist>${cp('Tipo', selec('tipo', opt(Object.entries(R.TIPOS).map(([c, t]) => [c, c + ' ' + t[0]]), x.tipo || 'P-2')))}
      <div class="tri">${cp('Ano', inp('ano', x.ano, numero))}${cp('Combustível', selec('comb', opt(Object.values(R.COMB).map(c => [c, c]), x.comb || 'Flex')))}${cp('CNH', selec('cnh', opt(['A', 'B', 'C', 'D', 'E'].map(c => [c, c]), x.cnh || 'B')))}</div>
      <div class="tri">${cp('Lugares', inp('lot', x.lot ?? 5, numero))}${cp('Tanque', inp('tanq', x.tanq ?? 50, numero), 'litros')}${cp('Consumo', inp('ref', x.ref != null ? R.num(x.ref, 1) : '11,0', decimal), 'km por litro')}</div>
      <div class="par">${cp('Hodômetro', inp('km', x.km ?? '', numero))}${cp('Licenciamento até', inp('crlv', x.crlv, 'type="date"'))}</div><div class="par">${cp('Vaga', inp('g', g, numero))}${cp('Seção', inp('secao', x.secao, 'list="l-sec" maxlength="40"'), 'Se for exclusiva')}</div>${lista('l-sec', secoes())}
      <details${v && v.plano.some(p => p.uKm == null && !p.uData) ? ' open' : ''}><summary>Revisões: última vez e prazos</summary>${plano.map((p, i) => `<fieldset style="padding:10px 0;border-top:1px solid var(--line);gap:8px"><legend style="float:left">${h(p.n)}</legend><div class="par" style="clear:both">${p.km || !v ? cp('Feita com', inp('uk' + i, p.uKm ?? '', numero), 'km') : '<span></span>'}${p.dias || !v ? cp('Feita em', inp('ud' + i, p.uData || '', 'type="date"')) : ''}</div><div class="par">${cp('Repetir a cada', inp('pk' + i, p.km || '', numero), 'km')}${cp('ou a cada', inp('pd' + i, p.dias || '', numero), 'dias')}</div></fieldset>`).join('')}</details>${cp('Observação', area('obs', x.obs))}`
    };
  },
  muda(f, arg, ev) {
    const n = ev && ev.target.name, r = R.lerReg(f.reg.value);
    $('#lido').textContent = r ? `${r.ano}, ${r.comb.toLowerCase()}, ${R.GRUPO[r.grupo].toLowerCase()}` : f.reg.value ? 'Fora do padrão do REG FAB' : 'Exemplo: 19BP042';
    if (n === 'reg' && r) { f.ano.value = r.ano; f.comb.value = r.comb; if (f.tipo.value[0] !== r.grupo) { f.tipo.value = { P: 'P-2', C: 'C-1', E: 'E-21', B: 'B' }[r.grupo]; this.tipo(f); } }
    if (n === 'tipo') this.tipo(f);
    if (n === 'modelo') { const c = Fipe.comb(f.modelo.value); if (c && Fipe.tem(f.modelo.value)) f.comb.value = c; }
    if (!n || ['marca', 'tipo', 'reg'].includes(n)) Fipe.sugere(f);
  },
  tipo(f) { const t = R.TIPOS[f.tipo.value]; f.cnh.value = t[1]; f.lot.value = t[2]; f.tanq.value = t[3]; f.ref.value = R.num(t[4], 1); },
  envia(f, arg) {
    const d = le(f), v = B.vtr[arg], base = v ? v.plano : B.cfg.plano, reg = d.reg.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const plano = base.map((p, i) => ({ ...p, uKm: inteiro(d['uk' + i]), uData: d['ud' + i] || '', km: inteiro(d['pk' + i]) || 0, dias: inteiro(d['pd' + i]) || 0 }));
    return Faz.guardaVtr({ ...(v ? { id: v.id } : {}), reg, placa: d.placa.toUpperCase().replace(/[^A-Z0-9]/g, ''), marca: d.marca.trim(), modelo: d.modelo.trim() || R.tipoNome(d.tipo), tipo: d.tipo, ano: inteiro(d.ano), comb: d.comb, cnh: d.cnh, lot: inteiro(d.lot) || 0, tanq: inteiro(d.tanq) || 0, ref: nv(d.ref) || 0, km: inteiro(d.km) || 0, crlv: d.crlv, g: inteiro(d.g) || 1, secao: d.secao.trim(), obs: d.obs.trim(), plano });
  }
};
/* Marcas e modelos da tabela FIPE, pela API gratuita de github.com/deividfortuna/fipe (500 consultas por dia, sem chave).
   Só sugere: sem internet ou sem a API, a pessoa digita. A sugestão manda só o código da marca; a placa só sai no botão Buscar dados pela placa. */
const Fipe = {
  memo: {}, vez: 0,
  classe: t => /^P-(8|9|10|16)$/.test(t) ? 'motorcycles' : R.TIPOS[t] && /[CDE]/.test(R.TIPOS[t][1]) && t !== 'P-14' ? 'trucks' : 'cars',
  pega(c) {
    const le = async u => { const r = await fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }), l = r.ok ? await r.json() : null; if (!Array.isArray(l)) throw new Error('fipe'); return l; };
    return this.memo[c] = this.memo[c] || le('https://fipe.parallelum.com.br/api/v2/' + c).catch(() => le('/fipe/' + c)).catch(() => { delete this.memo[c]; return []; });
  },
  /* consulta por placa, em fase de teste no serviço: 5 por mês sem chave. Só quando a pessoa toca no botão */
  async placa(p) {
    const vai = u => fetch(u + p, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
    /* primeiro pelo próprio site, que rede e navegador não barram; o endereço de fora é a reserva */
    let r; try { r = await vai('/fipe/plates/').then(x => { if (x.status >= 500) throw new Error('site'); return x; }).catch(() => vai('https://fipe.parallelum.com.br/api/v2/plates/')); } catch (e) { throw new Error(`O serviço de placas não respondeu. Preencha à mão ou tente mais tarde. (versão ${VERSAO}, ${e.name})`); }
    if (r.status === 429) throw new Error('As consultas grátis deste mês acabaram. Preencha à mão.');
    if (r.status === 404 || r.status === 400) throw new Error('Placa não encontrada nessa base. Viatura oficial pode não aparecer. Preencha à mão.');
    const d = r.ok ? await r.json().catch(() => null) : null; if (!d || !(d.brand || d.model)) throw new Error('O serviço de placas está fora do ar. Preencha à mão ou tente mais tarde.');
    const c = R.norma(d.fuel), t = s => String(s || '').trim(), resta = r.headers.get('X-Plate-Quota-Remaining');
    return { marca: this.nome(t(d.brand)), modelo: t(d.model), ano: (/(19|20)\d{2}/.exec(t(d.year)) || [''])[0], cor: t(d.color), resta,
      comb: /eletric/.test(c) ? 'Elétrico' : /diesel/.test(c) ? 'Diesel' : /flex|(alcool|etanol).*gasol|gasol.*(alcool|etanol)/.test(c) ? 'Flex' : /gasol/.test(c) ? 'Gasolina' : /alcool|etanol/.test(c) ? 'Etanol' : '' };
  },
  nome: n => ({ 'GM - Chevrolet': 'Chevrolet', 'VW - VolksWagen': 'Volkswagen', 'Kia Motors': 'Kia' })[n] || (/^[A-Z-]{5,}$/.test(n) ? n.toLowerCase().replace(/(^|-)[a-z]/g, x => x.toUpperCase()) : n),
  apelido: m => ({ vw: 'volkswagen', gm: 'chevrolet', mb: 'mercedes benz', mercedes: 'mercedes benz' })[m] || m,
  comb: m => /\bdie(sel)?\b|diesel/i.test(m) ? 'Diesel' : /flex/i.test(m) ? 'Flex' : '',
  tem: m => [...$('#l-modelo').options].some(o => o.value === m),
  async sugere(f) {
    const vez = ++this.vez, k = this.classe(f.tipo.value), vale = () => f.isConnected && vez === this.vez, poe = (id, l) => { $(id).innerHTML = l.map(x => `<option value="${h(x)}">`).join(''); };
    const diz = t => { $('#dfipe').textContent = t; };
    const marcas = await this.pega(k + '/brands'); if (!vale()) return;
    poe('#l-marca', marcas.map(x => this.nome(x.name)).sort((a, b) => a.localeCompare(b, 'pt-BR')));
    const q = this.apelido(R.norma(f.marca.value)), m = q && marcas.find(x => R.norma(this.nome(x.name)) === q);
    poe('#l-modelo', []); if (!m) return diz(marcas.length ? 'Escolha a marca e veja os modelos' : 'Digite o modelo');
    const l = await this.pega(`${k}/brands/${m.code}/models`); if (!vale()) return;
    poe('#l-modelo', l.map(x => String(x.name).replace(/\s+/g, ' ').trim())); diz(l.length ? R.plural(l.length, 'modelo') + ' na tabela FIPE' : 'Digite o modelo');
  }
};
ACOES.buscaPlaca = b => roda(async () => {
  const f = b.form, p = f.placa.value.toUpperCase().replace(/[^A-Z0-9]/g, ''), diz = $('#dplaca');
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)) throw new Error('Digite a placa: 3 letras e 4 números, ou no modelo Mercosul.');
  diz.textContent = 'Buscando…';
  let d; try { d = await Fipe.placa(p); } catch (e) { if (f.isConnected) diz.textContent = e.message; throw e; }
  if (!f.isConnected) return null;
  for (const [c, v] of [['marca', d.marca.slice(0, 30)], ['modelo', d.modelo.slice(0, 60)], ['ano', d.ano], ['comb', d.comb]]) if (v) f.elements[c].value = v;
  Fipe.sugere(f);
  diz.textContent = `Achei: ${[d.marca, d.modelo, d.ano, d.cor].filter(Boolean).join(', ')}. Confira antes de guardar.${d.resta ? ' Consultas grátis que restam no mês: ' + d.resta + '.' : ''}`;
  return null;
}, b);
FOLHAS.mot = {
  monta(id) {
    const m = B.mot[id] || { cred: true };
    return { titulo: m.id ? 'Editar motorista' : 'Novo motorista', botao: 'Guardar', antes: m.id ? `<button type="button" class="b p" data-a="tiraMot:${m.id}">Tirar da relação</button>` : '', corpo: `<div class="par">${cp('Posto ou graduação', inp('posto', m.posto, 'list="l-posto2" maxlength="12"'))}${cp('Nome de guerra', inp('guerra', m.guerra, 'maxlength="30"'))}</div>${lista('l-posto2', ['S2', 'S1', 'CB', '3S', '2S', '1S', 'SO', 'Asp', '2º Ten', '1º Ten', 'Cap', 'Civil'])}${cp('Nome completo', inp('nome', m.nome, 'maxlength="80"'))}${cpCel(m.cel)}<div class="par">${cp('Categoria da CNH', selec('cat', opt(['A', 'B', 'AB', 'C', 'AC', 'D', 'AD', 'E', 'AE'].map(c => [c, c]), m.cat || 'B')))}${cp('Validade', inp('val', m.val, 'type="date"'))}</div><label class="mk"><input type="checkbox" name="cred" value="1"${m.cred ? ' checked' : ''}><span><b>Autorizado a dirigir viatura</b><br><small>Sem isso, o sistema não entrega a chave</small></span></label>${cp('Publicação em boletim', inp('bi', m.bi, 'maxlength="40"'), 'Exemplo: BI 041, 02/03/2027')}` };
  },
  envia(f, id) { const d = le(f); return Faz.guardaMot({ cel: leCel(d.cel), ...(B.mot[id] ? { id } : {}), posto: d.posto.trim(), guerra: d.guerra.trim(), nome: d.nome.trim(), cat: d.cat, val: d.val, cred: !!d.cred, bi: d.bi.trim() }); }
};
FOLHAS.multa = {
  monta(id) {
    const u = B.mu[id] || {};
    return { titulo: u.id ? 'Multa da ' + h(u.reg) : 'Registrar multa', botao: 'Guardar', corpo: `${cp('Viatura', selec('vtr', opcoesVtr(u.vtr || '')))}${cpDH('Dia e hora da infração', 'quando', u.quando, '')}<div class="conf" id="conf" aria-live="polite"></div>${cp('Condutor', selec('mot', opt([['', 'Ainda não identificado'], ...B.todos('mot').sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(m => [m.id, R.nomeMot(m)])], u.mot)))}<input type="hidden" name="mov" value="${h(u.mov || '')}">${cp('Infração', inp('desc', u.desc, 'maxlength="120"'))}${cp('Local', inp('local', u.local, 'maxlength="120"'))}<div class="par">${cp('Número do auto', inp('auto', u.auto, 'maxlength="30"'))}${cp('Valor', inp('valor', u.valor ? R.num(u.valor, 2) : '', decimal), 'Em reais')}</div><div class="par">${cp('Indicar condutor até', inp('prazo', u.prazo, 'type="date"'))}${cp('Situação', selec('estado', opt(Object.entries(ESTADO_MU), u.estado || 'identificar')))}</div>` };
  },
  async muda(f, id, ev) {
    const v = f.vtr.value, q = f.quando.value; if (!v || !q || q.length < 16) { pinta($('#conf'), ''); return; }
    if (ev && !['vtr', 'quando'].includes(ev.target.name)) return;
    const mes = q.slice(0, 7);
    if (!B.mov[mes] || !B.mov[R.mesMais(mes, -1)]) { pinta($('#conf'), `<p class="espera">${ic('busca')}<span>Procurando no registro de saídas…</span></p>`); try { await B.carrega(mes); await B.carrega(R.mesMais(mes, -1)); } catch { pinta($('#conf'), ''); return; } if (!f.isConnected || f.quando.value !== q || f.vtr.value !== v) return; }
    const m = R.quemEstava(B.dosMeses('mov', [R.mesMais(mes, -1), mes]), v, q);
    pinta($('#conf'), m ? `<p>${ic('ok')}<span>Estava com <b>${h(m.motNome)}</b>: ${h(m.dest)}, ${R.hora(m.saida)} a ${m.retorno ? R.hora(m.retorno) : 'agora'}.</span></p>` : `<p class="a">${ic('alerta')}<span>Nenhuma saída registrada nesse horário. Confira a data ou escolha o condutor.</span></p>`);
    if (m && (ev || !f.mot.value)) { f.mot.value = m.mot; f.mov.value = m.id; if (f.estado.value === 'identificar') f.estado.value = 'apurando'; } else if (!m && ev) { f.mot.value = ''; f.mov.value = ''; if (f.estado.value === 'apurando') f.estado.value = 'identificar'; }
  },
  envia(f, id) { const d = le(f); return Faz.multa({ ...(B.mu[id] ? { id } : {}), vtr: d.vtr, quando: d.quando, mot: d.mot || null, mov: d.mov || null, desc: d.desc.trim(), local: d.local.trim(), auto: d.auto.trim(), valor: nv(d.valor) || 0, prazo: d.prazo, estado: d.estado }); }
};

/* ---------- quem está de serviço ---------- */
FOLHAS.turno = {
  monta() {
    const t = B.cfg.turno, a = agora(), vs = ativas(), rua = vs.filter(v => v.mov), bx = vs.filter(v => v.estado === 'baixada'), pd = B.todos('ped').filter(p => p.estado === 'aprovado').length;
    const ms = t ? B.dosMeses('mov', mesesVivos()).filter(m => m.saida >= t.desde).length : 0, eu = B.eu && B.eu.papel !== 'admin' ? B.eu : null, meu = eu && !/ de dia$/i.test(eu.nome) ? eu.nome : '';
    return {
      titulo: 'Quem está de serviço', sub: t ? `Serviço aberto ${R.quando(t.desde, a)}` : 'Os nomes ficam em cada saída e retorno', botao: 'Assumir o serviço',
      corpo: `${cp('Graduado de dia', inp('nome', t ? t.nome : eu && eu.papel === 'graduado' ? meu : '', 'list="l-desp" maxlength="40"'), t ? 'Para passar o serviço, escreva o nome de quem entra' : 'Posto e nome de guerra')}${lista('l-desp', B.todos('tu').flatMap(x => [x.nome, x.para]))}
      ${cp('Oficial de dia', inp('oficial', (eu && eu.papel === 'oficial' && meu) || (t && t.oficial) || '', 'list="l-of" maxlength="40"'), 'Posto e nome de guerra')}${lista('l-of', B.todos('tu').map(x => x.oficial))}
      ${t ? `<div id="passa" class="cp" style="gap:16px" hidden><div class="cartaz"><span class="reg">${ms} ${ms === 1 ? 'saída' : 'saídas'} no serviço de ${h(t.nome)}</span><span>${rua.length ? R.plural(rua.length, 'viatura') + ' na rua: ' + rua.map(v => `${h(v.reg)} (${h(v.mov.motNome)})`).join(', ') : 'Nenhuma viatura na rua'}</span><span>${bx.length ? R.plural(bx.length, 'viatura') + ' na oficina: ' + bx.map(v => h(v.reg)).join(', ') : 'Nenhuma viatura na oficina'}</span><span>${pd ? R.plural(pd, 'missão').replace('missãos', 'missões') + ' com chave separada' : 'Nenhuma missão programada'}</span></div>${cp('Ocorrências do serviço', area('obs'))}<p><small>A passagem fica guardada em Relatórios, com PDF para assinar.</small></p></div>` : ''}`
    };
  },
  muda(f) {
    const t = B.cfg.turno, passa = !!t && !!f.nome.value.trim() && f.nome.value.trim() !== t.nome;
    if ($('#passa')) $('#passa').hidden = !passa;
    $('#f-envia').textContent = !t ? 'Assumir o serviço' : passa ? 'Passar o serviço' : 'Guardar';
  },
  envia(f) { const d = le(f); return Faz.assume({ nome: d.nome.trim(), oficial: d.oficial.trim(), obs: (d.obs || '').trim() }); }
};

/* ---------- planilha: importar e começar ---------- */
const COLUNAS = { vtr: 'REG FAB, placa, modelo, ano, km, tipo, lugares, licenciamento', mot: 'posto, nome de guerra, nome completo, categoria, validade da CNH, celular, boletim' };
let lido = null;
FOLHAS.importar = {
  monta(qual, comeca) {
    lido = null;
    return {
      titulo: qual === 'mot' ? 'Importar motoristas' : 'Importar viaturas', botao: 'Importar', corpo: `<p>Copie as linhas da sua planilha, com o cabeçalho, e cole aqui. Reconheço estas colunas, em qualquer ordem: ${COLUNAS[qual]}.</p>${cp('Linhas da planilha', area('txt', '', 'rows="6" spellcheck="false" style="white-space:pre;overflow-x:auto"'))}
      <label class="b v" style="position:relative;overflow:hidden">${ic('sobe')}Ou escolha o arquivo do Excel<input type="file" name="arq" accept=".xlsx,.xls,.csv,.tsv,.txt" style="position:absolute;inset:0;opacity:0;min-height:0"></label><div id="previa"></div>`
    };
  },
  async muda(f, qual, ev) {
    if (!ev) { $('#f-envia').disabled = true; return; }
    let mz = null;
    if (ev.target.name === 'arq') { const arq = f.arq.files[0]; if (!arq) return; $('#previa').innerHTML = '<p>Lendo o arquivo…</p>'; try { mz = await Arquivos.lePlanilha(arq); } catch (e) { $('#previa').innerHTML = `<p class="al3">${h(e.message)}</p>`; return; } } else mz = R.lerTexto(f.txt.value);
    lido = mz.length ? R.casarColunas(mz, qual === 'mot' ? 'mot' : 'vtr') : null;
    const l = lido ? lido.linhas : [], b = $('#f-envia');
    b.disabled = !l.length; b.textContent = l.length ? `Importar ${l.length}` : 'Importar';
    $('#previa').innerHTML = !lido ? '' : !l.length ? '<p class="al3">Não reconheci as colunas. Copie também a linha do cabeçalho.</p>' : `<h3>${qual === 'mot' ? R.plural(l.length, 'motorista') : R.plural(l.length, 'viatura')}</h3>${lido.avisos.slice(0, 5).map(t => `<p class="al3" style="margin-top:6px">${h(t)}</p>`).join('')}<div class="scroll" style="margin-top:8px"><table><thead><tr>${(qual === 'mot' ? ['Motorista', 'CNH', 'Validade'] : ['Registro', 'Placa', 'Modelo', 'Km', 'Licenciamento']).map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${l.slice(0, 50).map(o => `<tr>${(qual === 'mot' ? [o.posto + ' ' + o.guerra, o.cat, R.dBR(o.val)] : [o.reg, o.placa, o.modelo, R.num(o.km), R.dBR(o.crlv)]).map(c => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  },
  envia(f, qual) { const b = $('#f-envia'); return Faz.importa(qual, lido.linhas, (n, t) => { b.textContent = n + ' de ' + t; }); }
};
FOLHAS.comecar = {
  monta() {
    const c = FOLHAS.importar.monta('vtr');
    return { titulo: 'Cadastrar as viaturas', sub: 'Os dados de exemplo somem e o que você cadastrar passa a ser salvo', botao: 'Começar com 40 vagas livres', corpo: c.corpo + '<p><small>Sem planilha agora? Comece com as 40 vagas livres e toque em cada uma para cadastrar.</small></p>' };
  },
  async muda(f, a, ev) { await FOLHAS.importar.muda(f, 'vtr', ev); const b = $('#f-envia'); if (!b) return; b.disabled = false; b.textContent = lido && lido.linhas.length ? 'Começar com ' + R.plural(lido.linhas.length, 'viatura') : 'Começar com 40 vagas livres'; },
  async envia() {
    const b = $('#f-envia'), cfg = JSON.parse(JSON.stringify(R.PADRAO)), usados = new Set(), l = lido ? lido.linhas : [];
    cfg.secoes = [...new Set(l.map(x => x.secao).filter(Boolean))];
    await B.comecar(l.map(x => R.novaViatura(x, Faz.vagaLivre(usados, x.g), cfg)), cfg, (n, t) => { b.textContent = n + ' de ' + t; });
    location.hash = '#quadro';
    return { msg: l.length ? R.plural(l.length, 'viatura') + ' no quadro. Agora cadastre os motoristas.' : 'Garagem pronta. Toque em uma vaga para cadastrar a viatura.' };
  }
};
FOLHAS.restaurar = {
  monta: () => ({ titulo: 'Restaurar uma cópia', sub: 'Registros com o mesmo código são substituídos pelos da cópia', botao: 'Restaurar', corpo: `<label class="b v" style="position:relative;overflow:hidden"><span id="nomearq">Escolha o arquivo da cópia</span><input type="file" name="arq" accept=".json" style="position:absolute;inset:0;opacity:0;min-height:0"></label>` }),
  muda(f) { if (f.arq.files[0]) $('#nomearq').textContent = f.arq.files[0].name; },
  async envia(f) { const a = f.arq.files[0], b = $('#f-envia'); if (!a) throw new Error('Escolha o arquivo.'); let o; try { o = JSON.parse(await a.text()); } catch { throw new Error('Este arquivo não é uma cópia da garagem.'); } if (o.exemplo) throw new Error('Esta cópia é dos dados de exemplo.'); await B.restaura(o, (n, t) => { b.textContent = n + ' de ' + t; }); return { msg: 'Cópia restaurada.' }; }
};
FOLHAS.apagar = {
  monta: () => ({ titulo: 'Apagar tudo', sub: 'Viaturas, motoristas, saídas, oficina e multas. Não dá para desfazer', botao: 'Apagar tudo', cor: 'p', corpo: `<p>Baixe uma cópia antes, em Ajustes.</p>${cp('Digite APAGAR para confirmar', inp('ok', '', 'autocapitalize="characters"'))}` }),
  async envia(f) { if (f.ok.value.trim().toUpperCase() !== 'APAGAR') throw new Error('Digite APAGAR para confirmar.'); const b = $('#f-envia'); await B.apagaTudo((n, t) => { b.textContent = n + ' de ' + t; }); location.hash = '#quadro'; return { msg: 'Tudo apagado.' }; }
};
FOLHAS.mais = { monta: () => ({ titulo: 'Mais', corpo: `<div class="lista-menu">${ITENS.filter(m => visivel(m) && !['quadro', 'pedidos', 'oficina'].includes(m[0])).map(([id, n, i]) => `<a href="#${id}">${ic(i)}${n}${esperando()[id] ? `<span class="nb">${esperando()[id]}</span>` : ''}</a>`).join('')}<button type="button" data-a="folha:turno">${ic('pessoa')}Quem está de serviço</button><a href="#ajuda">${ic('ajuda')}Como usar</a></div>` }) };

/* ---------- botões dentro das janelas ---------- */
const formAberto = () => $('#folha form'), avisaMuda = (f, n) => f[n].dispatchEvent(new Event('input', { bubbles: true }));
Object.assign(ACOES, {
  prev: v => { const f = formAberto(), a = f.quando.value || agora(); f.prev.value = v === 'fim' ? (R.hora(a) < B.cfg.expediente ? a.slice(0, 10) : R.maisDias(a, 1)) + 'T' + B.cfg.expediente : R.maisMin(a, +v); avisaMuda(f, 'prev'); },
  soma: n => { const f = formAberto(), v = B.vtr[Folha.arg]; f.km.value = (+n && inteiro(f.km.value) >= v.mov.kmS ? inteiro(f.km.value) : v.mov.kmS) + +n; avisaMuda(f, 'km'); },
  tudoOk: () => { const f = formAberto(); B.cfg.checklist.forEach((x, i) => { f.querySelector(`[name=ck${i}][value=ok]`).checked = true; }); avisaMuda(f, 'km'); },
  nega: async (id, b) => {
    const f = formAberto(), c = $('#neg');
    if (c.hidden) { c.hidden = false; f.motivo.focus(); return; }
    if (!f.motivo.value.trim()) return Folha.erro('Escreva o motivo.');
    const r = await roda(() => Faz.decide(id, { estado: B.ped[id].estado === 'aprovado' ? 'cancelado' : 'negado', motivo: f.motivo.value.trim() }), b); if (r) { Folha.fecha(); avisa(r.msg, r.desfaz); }
  },
  retira: async (id, b) => { const r = await roda(() => Faz.retiraVtr(id), b); if (r) { Folha.fecha(); location.hash = '#viaturas'; avisa(r.msg, r.desfaz); } },
  tiraMot: async (id, b) => { if (emUso()[id]) return Folha.erro('Este motorista está na rua. Registre o retorno antes.'); const r = await roda(async () => { const x = await Faz.guardaMot({ id, ativo: false }); return { ...x, msg: R.nomeMot(B.mot[id]) + ' saiu da relação.' }; }, b); if (r) { Folha.fecha(); avisa(r.msg, r.desfaz); } }
});
