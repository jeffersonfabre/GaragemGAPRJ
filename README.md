# GaragemGAPRJ

Controle das viaturas de uma garagem: quem saiu, com quem, para onde, quando volta, o que está na oficina, combustível, multas e o mapa do mês.

Site: https://garagemgaprj.vercel.app

Demonstração, com viaturas inventadas e sem login: https://garagemgaprj.vercel.app/?demo

## Perfis

| Perfil | O que faz |
| --- | --- |
| Graduado de dia | Entrega e recebe as chaves, registra pedidos, oficina, combustível e multas |
| Oficial de dia | Faz o mesmo e decide os pedidos |
| Administrador | Faz tudo, muda os ajustes, cria os acessos e vê o registro de alterações |

Cada saída gera uma ficha em PDF, refeita a partir do registro sempre que alguém pede. Em Relatórios há a **Ficha em branco**, para preencher à mão quando faltar internet.

O botão **Como usar**, no alto da tela, tem o passo a passo de cada perfil.

O que cada perfil não pode é conferido no banco, não só na tela. Ter conta no Supabase não basta: só entra quem o administrador incluiu em Ajustes, Acessos.

## Como está montado

HTML, CSS e JavaScript puros, sem etapa de compilação.

| Pasta | O que tem |
| --- | --- |
| `public/js/regras.js` | Regras da garagem: conferência da saída, revisões, consumo, multas e mapa mensal |
| `public/js/dados.js` e `acoes.js` | Leitura e gravação. Cada ação grava tudo junto, ou não grava nada |
| `public/js/nuvem.js` e `entrada.js` | Supabase, login, conta e acessos |
| `public/js/telas.js`, `folhas.js` e `guia.js` | Telas, janelas e o Como usar |
| `public/js/exemplo.js` | Os dados inventados da demonstração |
| `supabase/garagem.sql` | Tabelas, permissões e funções do banco |
| `supabase/functions/gar-equipe` | Cria usuário e senha para quem entra sem e-mail |
| `testes/` | Testes das regras e das permissões do banco |

## Montar do zero

1. No Supabase, rode `supabase/garagem.sql` no SQL Editor e inclua o primeiro administrador (a última linha do arquivo mostra como).
2. Publique a função: `supabase functions deploy gar-equipe --no-verify-jwt`. Ela mesma confere quem está chamando.
3. Ponha o endereço e a chave pública do projeto em `public/js/config.js` e o endereço também em `vercel.json`, na linha `Content-Security-Policy`.
4. Para o botão do Google aparecer, inclua `https://SEU-SITE/**` em Authentication, URL Configuration, Redirect URLs.
5. Importe o repositório na Vercel. Cada envio para `main` atualiza o site.

Rodar aqui: `npx serve public`. Testes: `cd testes && npm install && npm test`.

## Dados reais

Este repositório é público. Não coloque nele placa, registro, nome ou cópia de segurança da garagem: esses dados ficam só no banco.

## Créditos

Desenvolvido por **DomDevLabs**, domdevlabs@gmail.com.

Ícones [Lucide](https://lucide.dev) (ISC), letra [Barlow](https://github.com/jpt/barlow) (OFL), [supabase-js](https://github.com/supabase/supabase-js) (MIT). Os desenhos das viaturas são próprios.
