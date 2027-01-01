/* Excel, PDF e cópia de segurança (window.Arquivos). As bibliotecas só são baixadas quando alguém pede um arquivo. */
'use strict';
const Arquivos = (() => {
  /* a assinatura garante que o navegador só roda o arquivo original */
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/', postas = {}, ASSINA = {
    'xlsx/0.18.5/xlsx.full.min.js': 'r22gChDnGvBylk90+2e/ycr3RVrDi8DIOkIGNhJlKfuyQM4tIRAI062MaV8sfjQKYVGjOBaZBOA87z+IhZE9DA==',
    'jspdf/2.5.1/jspdf.umd.min.js': 'qZvrmS2ekKPF2mSznTQsxqPgnpkI4DNTlrdUmTzrDgektczlKNRRhy5X5AAOnx5S09ydFYWWNSfcEqDTTHgtNA==',
    'jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js': '2/YdOMV+YNpanLCF5MdQwaoFRVbTmrJ4u4EpqS/USXAQNUDgI5uwYi6J98WVtJKcfe1AbgerygzDFToxAlOGEQ=='
  };
  const poe = u => postas[u] = postas[u] || new Promise((ok, nao) => { const s = document.createElement('script'); s.src = CDN + u; s.integrity = 'sha512-' + ASSINA[u]; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { delete postas[u]; nao(new Error('Não consegui baixar o gerador de arquivos. Confira a internet e tente de novo.')); }; document.head.append(s); });
  const excelLib = async () => { await poe('xlsx/0.18.5/xlsx.full.min.js'); return window.XLSX; };
  let brasao = null; /* vai no alto dos PDFs; se não carregar, o PDF sai sem ele */
  const pegaBrasao = async () => { if (!brasao) try { const r = await fetch('img/brasao-gaprj.png'); if (r.ok) brasao = new Uint8Array(await r.arrayBuffer()); } catch { /* segue sem o brasão */ } };
  async function pdf(deitado) { await pegaBrasao(); await poe('jspdf/2.5.1/jspdf.umd.min.js'); await poe('jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'); return new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: deitado ? 'landscape' : 'portrait' }); }
  const exemplo = () => B.modo !== 'nuvem';

  async function salva(nome, dados) {
    if (!window.claude || !window.claude.use) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dados])); a.download = nome; a.click(); return { msg: 'Arquivo pronto: ' + nome }; }
    const d = await window.claude.use('downloads');
    if (!d) throw new Error('Aqui não dá para baixar arquivos. Abra a página no navegador, em claude.ai.');
    try { await d.save({ filename: nome, data: dados }); return { msg: 'Arquivo pronto: ' + nome }; } catch (e) {
      if (e && e.code === 'declined') return null;
      throw new Error(e && e.code === 'host_unavailable' ? 'Este aplicativo não salva arquivos. Abra a página no navegador.' : 'Não consegui salvar o arquivo. Tente de novo.');
    }
  }

  /* ---------- Excel ---------- */
  function aba(X, livro, nome, titulo, cab, linhas, larg) {
    const topo = [[titulo]]; if (exemplo()) topo.push(['Dados de exemplo, sem valor de registro']);
    const ws = X.utils.aoa_to_sheet([...topo, [], cab, ...linhas]), n = topo.length + 1;
    ws['!cols'] = larg.map(w => ({ wch: w }));
    if (linhas.length) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: n, c: 0 }, e: { r: n + linhas.length, c: cab.length - 1 } }) };
    for (let r = n + 1; r <= n + linhas.length; r++) for (let c = 0; c < cab.length; c++) { const k = ws[X.utils.encode_cell({ r, c })]; if (k && k.t === 'n') k.z = /R\$|Valor/.test(cab[c]) ? '#,##0.00' : /%/.test(cab[c]) ? '0%' : /Litros|Km\/L/.test(cab[c]) ? '#,##0.0' : /Ano|Vaga/.test(cab[c]) ? '0' : '#,##0'; }
    X.utils.book_append_sheet(livro, ws, nome);
  }
  const dh = s => s ? R.dBR(s) + ' ' + R.hora(s) : '';
  async function excel(mes, m) {
    const X = await excelLib(), l = X.utils.book_new(), T = B.cfg.om + ', ' + R.mesNome(mes), n = x => x == null ? '' : x;
    const movs = B.dosMeses('mov', [mes]).sort((a, b) => a.saida < b.saida ? -1 : 1), abs = B.dosMeses('ab', [mes]).sort((a, b) => a.data < b.data ? -1 : 1), svs = B.todos('sv').filter(s => (s.fechada || s.aberta).slice(0, 7) === mes || !s.fechada).sort((a, b) => a.aberta < b.aberta ? -1 : 1);
    const lin = (x, r) => [r[0], r[1], r[2], x.missoes, x.km, x.litros, n(x.kml), x.gComb, x.gMan, x.gTotal, n(x.rkm), x.disp];
    aba(X, l, 'Mapa mensal', 'Mapa mensal de desempenho das viaturas. ' + T, ['Registro', 'Placa', 'Modelo', 'Saídas', 'Km rodados', 'Litros', 'Km/L', 'Combustível R$', 'Oficina R$', 'Total R$', 'R$ por km', '% disponível'], [...m.linhas.map(x => lin(x, [x.v.reg, x.v.placa, x.v.marca + ' ' + x.v.modelo])), lin(m.tot, ['Total', '', ''])], [11, 11, 26, 9, 12, 9, 8, 15, 12, 12, 11, 13]);
    aba(X, l, 'Saídas', 'Saídas e retornos. ' + T, ['Registro', 'Motorista', 'Destino', 'Missão', 'Seção', 'Passageiros', 'Saída', 'Previsão', 'Retorno', 'Km na saída', 'Km na chegada', 'Km rodados', 'Km sem registro', 'Entregou', 'Recebeu', 'Autorização', 'Observação'], movs.map(x => [x.reg, x.motNome, x.dest, x.miss, x.sec, x.pax, dh(x.saida), dh(x.prev), dh(x.retorno), x.kmS, n(x.kmR), x.kmR == null ? '' : x.kmR - x.kmS, x.salto || '', x.despS, x.despR, x.lib ? x.lib.quem + ': ' + x.lib.motivo : x.aut, [x.obsS, x.obsR].filter(Boolean).join('. ')]), [11, 16, 28, 24, 15, 11, 17, 17, 17, 12, 13, 11, 14, 14, 14, 22, 30]);
    aba(X, l, 'Abastecimentos', 'Abastecimentos. ' + T, ['Registro', 'Data', 'Motorista', 'Hodômetro', 'Litros', 'Valor R$', 'Tanque cheio', 'Km/L', 'Posto', 'Conferir'], abs.map(x => [x.reg, dh(x.data), x.motNome, x.km, x.litros, x.valor, x.cheio ? 'sim' : 'não', n(x.kml), x.posto, x.alerta.join(' ')]), [11, 17, 16, 12, 9, 11, 13, 8, 22, 50]);
    aba(X, l, 'Oficina', 'Oficina. ' + T, ['Registro', 'Tipo', 'Serviço', 'Oficina', 'Entrada', 'Conclusão', 'Parou a viatura', 'Hodômetro', 'Valor R$'], svs.map(x => [x.reg, x.tipo, [...(x.itens || []), x.desc].filter(Boolean).join(', '), x.oficina, dh(x.aberta), dh(x.fechada), x.baixa ? 'sim' : 'não', x.km, x.valor]), [11, 12, 40, 22, 17, 17, 14, 12, 11]);
    aba(X, l, 'Condutores', 'Condutores autorizados. ' + B.cfg.om + ', ' + R.dBR(hoje()), ['Posto', 'Nome de guerra', 'Nome completo', 'CNH', 'Validade', 'Publicação'], B.todos('mot').filter(x => x.ativo !== false && x.cred).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(x => [x.posto, x.guerra, x.nome, x.cat, R.dBR(x.val), x.bi]), [8, 18, 30, 7, 12, 18]);
    aba(X, l, 'Viaturas', 'Carga da garagem. ' + B.cfg.om + ', ' + R.dBR(hoje()), ['Vaga', 'Registro', 'Placa', 'Marca', 'Modelo', 'Ano', 'Tipo', 'Combustível', 'Lugares', 'Hodômetro', 'Licenciamento', 'Situação'], ativas().map(v => [v.g, v.reg, v.placa, v.marca, v.modelo, v.ano || '', v.tipo + ' ' + R.tipoNome(v.tipo), v.comb, v.lot, v.km, R.dBR(v.crlv), situacao(v)[1]]), [8, 11, 11, 16, 16, 7, 28, 12, 9, 12, 14, 12]);
    return salva(`${NOME} ${mes}${exemplo() ? ' exemplo' : ''}.xlsx`.replace(/[^\p{L}\d ._-]/gu, ''), new Blob([X.write(l, { type: 'array', bookType: 'xlsx' })]));
  }
  async function lePlanilha(arq) {
    if (/\.(csv|tsv|txt)$/i.test(arq.name)) { const b = await arq.arrayBuffer(); let t = new TextDecoder('utf-8').decode(b); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(b); return R.lerTexto(t); }
    const X = await excelLib(); let w; try { w = X.read(await arq.arrayBuffer(), { cellDates: true }); } catch { throw new Error('Não consegui abrir este arquivo. Salve como .xlsx e tente de novo.'); }
    let melhor = [];
    for (const n of w.SheetNames) { const m = X.utils.sheet_to_json(w.Sheets[n], { header: 1, raw: true, defval: '' }).map(l => l.map(c => c instanceof Date ? new Date(c.getTime() + 43200000) : c)).filter(l => l.some(c => String(c).trim())); if (m.length > melhor.length) melhor = m; }
    /* pula título solto acima do cabeçalho */
    const cab = melhor.findIndex(l => l.filter(c => String(c).trim()).length >= 3);
    return cab > 0 ? melhor.slice(cab) : melhor;
  }

  /* ---------- PDF ---------- */
  const AZUL = [11, 35, 64];
  function topo(d, titulo, sub, limpo) {
    const L = d.internal.pageSize.getWidth(), x = brasao ? 33 : 14;
    d.setFillColor(...AZUL); d.rect(0, 0, L, 22, 'F'); d.setTextColor(255); d.setFont('helvetica', 'bold'); d.setFontSize(16); if (brasao) d.addImage(brasao, 'PNG', 14, 2, 14.9, 18, 'brasao', 'FAST'); d.text(titulo, x, 10.5); d.setFont('helvetica', 'normal'); d.setFontSize(10.5); d.text(sub, x, 17); d.setTextColor(20);
    if (exemplo() && !limpo) { d.setFont('helvetica', 'bold'); d.setFontSize(9); d.setTextColor(255); d.text('DADOS DE EXEMPLO, SEM VALOR DE REGISTRO', L - 14, 17, { align: 'right' }); d.setFont('helvetica', 'normal'); d.setTextColor(20); }
    return 30;
  }
  function pes(d) { const n = d.getNumberOfPages(), L = d.internal.pageSize.getWidth(), A = d.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(8.5); d.setTextColor(110); d.text(`${NOME}, gerado em ${dh(agora())}. Desenvolvido por DomDevLabs, domdevlabs@gmail.com`, 14, A - 7); d.text(i + ' de ' + n, L - 14, A - 7, { align: 'right' }); } }
  const est = { styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 1.8, textColor: 25, lineColor: 205, lineWidth: .1 }, headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [244, 247, 250] }, margin: { left: 14, right: 14, bottom: 14 } };
  const assina = (d, y, nomes) => { const L = d.internal.pageSize.getWidth(), A = d.internal.pageSize.getHeight(); if (y > A - 34) { d.addPage(); y = 30; } const w = (L - 28 - (nomes.length - 1) * 10) / nomes.length; d.setDrawColor(60); d.setFontSize(10); d.setTextColor(20); nomes.forEach((t, i) => { const x = 14 + i * (w + 10); d.line(x, y + 16, x + w, y + 16); d.text(t, x + w / 2, y + 21, { align: 'center' }); }); };
  const nomePdf = t => (t + (exemplo() ? ' exemplo' : '') + '.pdf').replace(/[^\p{L}\d ._-]/gu, '');
  const direita = (...c) => Object.fromEntries(c.map(i => [i, { halign: 'right' }]));

  async function mapa(mes, m) {
    const d = await pdf(true), y = topo(d, 'Mapa mensal de desempenho das viaturas', `${B.cfg.om}, ${R.mesNome(mes)}`), t = m.tot, z = (v, c = 0) => v ? R.num(v, c) : '';
    const L = (n, x) => [...n, x.missoes, R.num(x.km), z(x.litros, 1), z(x.kml, 1), z(x.gComb, 2), z(x.gMan, 2), z(x.gTotal, 2), z(x.rkm, 2), R.num(x.disp * 100) + '%'];
    d.autoTable({ ...est, styles: { ...est.styles, fontSize: 8.8, cellPadding: 1.4 }, startY: y, head: [['Registro', 'Placa', 'Viatura', 'Saídas', 'Km', 'Litros', 'Km/L', 'Combustível R$', 'Oficina R$', 'Total R$', 'R$ por km', 'Disponível']], body: m.linhas.map(x => L([x.v.reg, x.v.placa, x.v.marca + ' ' + x.v.modelo], x)), foot: [L(['Total', '', ''], t)], showFoot: 'lastPage', footStyles: { fillColor: [225, 233, 241], textColor: 20, fontStyle: 'bold' }, columnStyles: direita(3, 4, 5, 6, 7, 8, 9, 10, 11), didParseCell: c => { if (c.section !== 'body' && c.column.index > 2) c.cell.styles.halign = 'right'; } });
    assina(d, d.lastAutoTable.finalY + 6, ['Chefe da seção', 'Agente fiscalizador']); pes(d);
    return salva(nomePdf(`Mapa mensal ${B.cfg.om} ${mes}`), d.output('arraybuffer'));
  }
  async function condutores() {
    const d = await pdf(), y = topo(d, 'Relação de condutores autorizados', `${B.cfg.om}, ${R.dBR(hoje())}`), hj = hoje();
    d.autoTable({ ...est, startY: y, head: [['Posto', 'Nome de guerra', 'Nome completo', 'CNH', 'Validade', 'Publicação']], body: B.todos('mot').filter(x => x.ativo !== false && x.cred).sort((a, b) => a.guerra.localeCompare(b.guerra, 'pt-BR')).map(x => [x.posto, x.guerra, x.nome, x.cat, R.dBR(x.val) + (x.val < hj ? ' (vencida)' : ''), x.bi || '']) });
    assina(d, d.lastAutoTable.finalY + 6, ['Chefe da seção']); pes(d);
    return salva(nomePdf(`Condutores autorizados ${B.cfg.om} ${hj}`), d.output('arraybuffer'));
  }
  async function ficha(m) {
    const d = await pdf(), v = B.vtr[m.vtr] || {}, y = topo(d, 'Ficha de controle de viatura', `${B.cfg.om}, ${m.reg}, ${dh(m.saida)}`);
    d.autoTable({ ...est, startY: y, theme: 'grid', alternateRowStyles: {}, body: [['Viatura', `${m.reg}, ${v.marca || ''} ${v.modelo || ''}, placa ${v.placa || ''}`], ['Motorista', m.motNome], ['Destino', m.dest], ['Missão', m.miss || ''], ['Seção atendida', m.sec || ''], ['Passageiros', String(m.pax || 0)], ['Autorização', m.lib ? `${m.lib.quem}: ${m.lib.motivo}` : m.aut || ''], ['Previsão de volta', dh(m.prev)], ['Vistoria na saída', m.ckPb && m.ckPb.length ? 'Com problema: ' + m.ckPb.join(', ') : 'Sem problema'], ['Observação', m.obsS || '']], columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' } } });
    d.autoTable({ ...est, startY: d.lastAutoTable.finalY + 6, theme: 'grid', alternateRowStyles: {}, head: [['', 'Data e hora', 'Hodômetro', 'Combustível', 'Graduado de dia']], body: [['Saída', dh(m.saida), R.num(m.kmS) + ' km', R.FRACAO[m.cbS], m.despS], ['Chegada', dh(m.retorno), m.kmR != null ? R.num(m.kmR) + ' km' : '', m.cbR != null ? R.FRACAO[m.cbR] : '', m.despR || '']], styles: { ...est.styles, minCellHeight: 10, valign: 'middle' } });
    d.setFontSize(10.5); let k = d.lastAutoTable.finalY + 10; d.text('Alterações observadas na missão:', 14, k); d.setDrawColor(170); for (let i = 1; i <= 5; i++) d.line(14, k + i * 9, 196, k + i * 9);
    assina(d, k + 50, ['Motorista', 'Graduado de dia']); pes(d);
    return { nome: nomePdf(`Ficha ${m.reg} ${m.saida.slice(0, 16).replace('T', ' ').replace(':', 'h')}`), dados: d.output('arraybuffer') };
  }
  /* mesma ordem dos campos da tela, para passar do papel para o sistema sem procurar */
  async function branco() {
    const d = await pdf(), y = topo(d, 'Ficha de saída de viatura', `${B.cfg.om}. Preencher à mão quando faltar internet`, true), g = { ...est, theme: 'grid', alternateRowStyles: {}, styles: { ...est.styles, lineColor: 120, minCellHeight: 8.5, valign: 'middle' } }, rot = { fontStyle: 'bold', cellWidth: 36 }, dia = '___/___/______', hr = '____:____', tq = 'Vazio  1/8  1/4  3/8  1/2  5/8  3/4  7/8  Cheio';
    d.autoTable({ ...g, startY: y - 3, body: [['Viatura (REG FAB)', '', 'Placa', ''], ['Motorista', '', 'Passageiros', ''], ['Destino', { content: '', colSpan: 3 }], ['Missão', '', 'Seção atendida', ''], ['Previsão de volta', `${dia}   ${hr}`, 'Autorização', '']], columnStyles: { 0: rot, 1: { cellWidth: 63 }, 2: { ...rot, cellWidth: 30 } } });
    d.autoTable({ ...g, startY: d.lastAutoTable.finalY + 4, head: [['Vistoria com o motorista', 'Certo', 'Problema', 'O que foi']], body: B.cfg.checklist.map(x => [x.n, '', '', '']), styles: { ...g.styles, minCellHeight: 7 }, columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 16 }, 2: { cellWidth: 20 } }, didDrawCell: c => { if (c.section === 'body' && (c.column.index === 1 || c.column.index === 2)) { d.setDrawColor(60); d.rect(c.cell.x + c.cell.width / 2 - 1.8, c.cell.y + c.cell.height / 2 - 1.8, 3.6, 3.6); } } });
    d.autoTable({ ...g, startY: d.lastAutoTable.finalY + 4, head: [['', 'Saída', 'Chegada']], body: [['Data e hora', `${dia}   ${hr}`, `${dia}   ${hr}`], ['Hodômetro', { content: 'km', styles: { halign: 'right' } }, { content: 'km', styles: { halign: 'right' } }], ['Combustível (circule)', tq, tq], ['Graduado de dia', '', '']], columnStyles: { 0: rot, 1: { cellWidth: 73 }, 2: { cellWidth: 73 } }, didParseCell: c => { if (c.section === 'body' && c.row.index === 2 && c.column.index) c.cell.styles.fontSize = 8.2; } });
    d.setFontSize(10); d.setTextColor(20); let k = d.lastAutoTable.finalY + 7; d.text('Problemas ou alterações na missão:', 14, k); d.setDrawColor(150); for (let i = 1; i <= 3; i++) d.line(14, k + i * 8, 196, k + i * 8);
    assina(d, k + 26, ['Motorista', 'Graduado de dia']);
    k = d.internal.pageSize.getHeight() - 14; d.setFontSize(10); d.text(`Lançado no sistema em ${dia}   ${hr}   por ______________________________`, 14, k);
    pes(d); return { nome: nomePdf(`Ficha em branco ${B.cfg.om}`).replace(' exemplo', ''), dados: d.output('arraybuffer') };
  }
  async function servico(t) {
    for (const m of new Set([t.de.slice(0, 7), t.ate.slice(0, 7)])) await B.carrega(m);
    const d = await pdf(true), y = topo(d, 'Passagem de serviço do graduado de dia', `${B.cfg.om}, ${dh(t.de)} a ${dh(t.ate)}. De ${t.nome} para ${t.para}${t.oficial ? '. Oficial de dia: ' + t.oficial : ''}`);
    const l = B.dosMeses('mov', [...new Set([t.de.slice(0, 7), t.ate.slice(0, 7)])]).filter(m => (m.saida >= t.de && m.saida < t.ate) || (m.retorno && m.retorno >= t.de && m.retorno < t.ate)).sort((a, b) => a.saida < b.saida ? -1 : 1);
    d.autoTable({ ...est, styles: { ...est.styles, cellPadding: 1.2 }, startY: y, head: [['Registro', 'Motorista', 'Destino', 'Saída', 'Chegada', 'Km na saída', 'Km na chegada', 'Rodou']], body: l.map(m => [m.reg, m.motNome, m.dest, dh(m.saida), dh(m.retorno), R.num(m.kmS), m.kmR != null ? R.num(m.kmR) : '', m.kmR != null ? R.num(m.kmR - m.kmS) : '']), columnStyles: direita(5, 6, 7) });
    let k = d.lastAutoTable.finalY + 8; const par = (a, b) => { d.setFontSize(10.5); const x = d.splitTextToSize(a + ': ' + b, d.internal.pageSize.getWidth() - 28); if (k + x.length * 5 > d.internal.pageSize.getHeight() - 16) { d.addPage(); k = 20; } d.text(x, 14, k); k += x.length * 5 + 2; };
    /* resumo e assinaturas ficam na mesma folha: ninguém assina uma folha em branco */
    const resumo = [['Ficaram na rua', t.rua.length ? t.rua.map(x => `${x.reg} com ${x.mot}, ${x.dest}, volta ${dh(x.prev)}`).join('; ') : 'nenhuma'], ['Na oficina', t.baixadas.length ? t.baixadas.map(x => `${x.reg} (${x.motivo.toLowerCase()})`).join('; ') : 'nenhuma'], ['Ocorrências', t.obs || 'sem alteração']];
    d.setFontSize(10.5); const altura = resumo.reduce((s, [a, b]) => s + d.splitTextToSize(a + ': ' + b, d.internal.pageSize.getWidth() - 28).length * 5 + 2, 34);
    if (k + altura > d.internal.pageSize.getHeight()) { d.addPage(); k = 20; }
    resumo.forEach(([a, b]) => par(a, b));
    assina(d, k, [t.nome + ' (sai)', t.para + ' (entra)', ...(t.oficial ? [t.oficial + ' (oficial de dia)'] : [])]); pes(d);
    return salva(nomePdf(`Passagem de serviço ${t.ate.slice(0, 10)}`), d.output('arraybuffer'));
  }
  async function copia() { const o = await B.copiaTudo(); if (exemplo()) o.exemplo = true; return salva(`${NOME} copia ${hoje()}${exemplo() ? ' exemplo' : ''}.json`, JSON.stringify(o)); }
  return { excel, lePlanilha, mapa, condutores, ficha, branco, servico, copia, salva };
})();
