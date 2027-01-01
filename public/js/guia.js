/* Como usar: o serviço passo a passo, para cada perfil. Os botões de cada passo já abrem a função. */
'use strict';
const GUIA = {
  graduado: {
    nome: 'Graduado de dia', ic: 'chave', faz: 'Entrega e recebe as chaves', titulo: 'O serviço do graduado de dia',
    passos: [
      ['Assuma o serviço', 'Escreva o seu posto e nome e o do oficial de dia. Eles saem em cada registro até a passagem do serviço.', ['folha:turno', 'Quem está de serviço']],
      ['Confira o quadro', 'Cada vaga é uma viatura. Desenho cheio está na garagem; tracejado, na rua. Toque na vaga para ver a situação e o que dá para fazer.', ['#quadro', 'Abrir o quadro']],
      ['Entregue a chave', 'Em Registrar saída, escolha a viatura, o motorista, o destino e a previsão de volta. Faça a vistoria junto com o motorista. Com CNH vencida, categoria que não serve ou freio com problema, a chave não sai. Depois de entregar, a ficha em PDF aparece pronta para imprimir ou mandar ao motorista.', ['folha:saida', 'Registrar saída']],
      ['Receba a chave', 'Na volta, toque na vaga e em Registrar retorno. Digite o hodômetro, marque o tanque e escreva o que o motorista relatar. Cada linha vira uma avaria aberta.'],
      ['Anote abastecimento e pane', 'Abasteceu, registre os litros e o hodômetro: o consumo sai sozinho. Deu pane, baixe a viatura: ela não sai mais até alguém liberar em Oficina.', ['folha:abastecer', 'Abastecer'], ['folha:baixar', 'Baixar viatura']],
      ['Registre os pedidos', 'Quem precisa de viatura para outra hora entra em Pedidos. O oficial de dia aprova e, na hora, você toca em Dar saída: já vem tudo preenchido.', ['folha:pedido', 'Novo pedido']],
      ['Passe o serviço', 'Abra Quem está de serviço e troque o seu nome pelo de quem entra. O sistema resume o que ficou na rua e na oficina e guarda um PDF para assinar.', ['folha:turno', 'Passar o serviço']]
    ]
  },
  oficial: {
    nome: 'Oficial de dia', ic: 'escudo', faz: 'Decide os pedidos e acompanha', titulo: 'O serviço do oficial de dia',
    passos: [
      ['Ponha o seu nome no serviço', 'Em Quem está de serviço, escreva o seu posto e nome em Oficial de dia. É ele que aparece no que você autorizar.', ['folha:turno', 'Quem está de serviço']],
      ['Veja a situação', 'Os números no alto do quadro mostram quantas viaturas estão na garagem, na rua, atrasadas e na oficina. Toque em um número para ver só essas.', ['#quadro', 'Abrir o quadro']],
      ['Decida os pedidos', 'Toque em Decidir. O sistema sugere as viaturas em que cabem todos, que estão livres no horário e que rodaram menos no mês. Escolha a viatura e o motorista e aprove. Para negar, escreva o motivo.', ['#pedidos', 'Ver os pedidos']],
      ['Autorize o que foge da regra', 'Viatura com licenciamento vencido só sai com o nome do oficial que autorizou e o motivo. Os dois ficam gravados na saída.'],
      ['Acompanhe quem está na rua', 'Passou da hora, a vaga fica amarela e a viatura entra em Para resolver, com o motorista e o destino.'],
      ['Olhe o que está vencendo', 'Para resolver também mostra CNH, licenciamento e revisão vencidos, multa sem condutor e viatura que rodou sem registro.'],
      ['Confira a passagem de serviço', 'Em Relatórios, abra Passagens de serviço. Cada uma tem o resumo do serviço e um PDF para assinar. O mapa do mês sai em Excel e em PDF.', ['#relatorios', 'Abrir relatórios']]
    ]
  }
};
const LEITURA = [
  ['livre c-ok', 'chave', 'sedan', '19BP901', 'Cronos', '<span class="tq"><em style="width:75%"></em></span>', 'Na garagem', 'A barra é o tanque. Amarela, tem 1/4 ou menos.'],
  ['livre reserva c-rua', 'agenda', 'van', '21DT012', 'Sprinter', '<span class="pe">sai 14:00</span>', 'Reservada', 'Tem pedido aprovado. Mostra a hora da missão.'],
  ['rua c-rua', 'rota', 'picape', '20CP015', 'Ribeiro', '<span class="pe">até 17:30</span>', 'Na rua', 'Mostra o motorista e a previsão de volta.'],
  ['rua atraso c-atr', 'relogio', 'suv', '22CP018', 'Barreto', '<span class="pe">+1h 20</span>', 'Atrasada', 'Mostra há quanto tempo já devia ter voltado.'],
  ['baixada c-bai', 'oficina', 'micro', '18DT031', 'Volare', '<span class="pe">há 3 dias</span>', 'Na oficina', 'Não sai até alguém liberar em Oficina.']
];
const DUVIDAS = [
  ['Registrei errado', 'Logo depois de gravar aparece Desfazer, por alguns segundos. Se já passou, abra a ficha da viatura, ache a saída e toque em Corrigir. O registro antigo fica guardado, com o motivo.'],
  ['A viatura ou o motorista não pode ser escolhido', 'O motivo aparece ao lado do nome, na própria lista: na rua, baixada, CNH vencida ou categoria que não serve.'],
  ['Esqueci de registrar na hora', 'Registre agora e mude a hora em Hora da saída ou Hora da chegada, no fim da janela.'],
  ['Caiu a internet', 'O aviso aparece no alto da tela e nada é gravado até a conexão voltar. Preencha a Ficha em branco à mão e registre depois, com as horas do papel. Deixe algumas impressas na garagem: sem internet não dá para gerar.', '<button class="b v" data-a="folha:pdf">Imprimir a ficha em branco</button>'],
  ['Outra pessoa está usando ao mesmo tempo', 'Pode. O que uma registra aparece na tela da outra, e a mesma chave não sai duas vezes.']
];
TELAS.ajuda = {
  cab: () => '<h1>Como usar</h1><p class="sub">O serviço passo a passo. Escolha o seu perfil</p>',
  corpo() {
    const p = U.seg.guia || (B.eu && B.eu.papel === 'oficial' ? 'oficial' : 'graduado'), g = GUIA[p];
    const botao = ([a, t]) => a[0] === '#' ? `<a class="b v" href="${a}">${t}</a>` : `<button class="b v grava" data-a="${a}">${t}</button>`;
    return `<div class="perfis" role="group" aria-label="Perfil">${Object.entries(GUIA).map(([id, x]) => `<button class="perfil" data-a="seg:guia:${id}" aria-pressed="${id === p}"><span class="ci c-neutro">${ic(x.ic)}</span><span><b>${x.nome}</b><small>${x.faz}</small></span></button>`).join('')}</div>
    <div class="duas"><section class="guia" data-k="guia-${p}"><h2>${g.titulo}</h2><ol>${g.passos.map(([t, d, ...bs]) => `<li><h3>${t}</h3><p>${d}</p>${bs.length ? `<div class="chips">${bs.map(botao).join('')}</div>` : ''}</li>`).join('')}</ol></section>
    <div><section class="amostras"><h2>Como ler o quadro</h2>${LEITURA.map(([cls, icone, desenho, reg, nome, pe, t, d], i) => `<div><div class="g fixa ${cls}" aria-hidden="true"><span class="n">${i + 1}</span>${ic(icone, 'sg')}<svg class="carro" viewBox="0 0 96 44"><use href="#c-${desenho}"/></svg><b>${reg}</b><i>${nome}</i>${pe}</div><p><b>${t}</b>${d}</p></div>`).join('')}</section>
    <section class="duvidas"><h2>Se acontecer</h2>${[...DUVIDAS, ...(window.Nuvem ? [['Esqueci a senha', 'Peça uma nova ao administrador do sistema.']] : [])].map(([t, d, b]) => `<details><summary>${t}</summary><p>${d}</p>${b ? `<div style="padding-bottom:16px">${b}</div>` : ''}</details>`).join('')}</section>${window.Nuvem && B.eu ? `<section style="padding-bottom:18px"><h2>Treinar</h2><p style="margin-bottom:12px">A demonstração tem viaturas inventadas e não salva nada. Dá para mexer à vontade.</p><a class="b v" href="?demo#quadro" target="_blank" rel="noopener">Abrir a demonstração</a></section>` : ''}</div></div>`;
  }
};
