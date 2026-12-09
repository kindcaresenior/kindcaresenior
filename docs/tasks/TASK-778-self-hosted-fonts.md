# TASK-778 — Fontes servidas pela própria instalação

**Status:** Em andamento — decisões tomadas (09/12/2026).
**Branch:** `feature/TASK-778-self-hosted-fonts`
**Referências:** `web/src/style.css`, [`web/src/assets/fonts/README.md`](../../web/src/assets/fonts/README.md) (origem dos arquivos e como gerá-los de novo), [TASK-754b](completed/TASK-754b-privacy-page.md) (seção 9.3 da Política de Privacidade).

## Contexto

`web/src/style.css` importa duas fontes do Google Fonts:

- **Nunito Sans** (400, 600, 700 e 400 itálico), a fonte do texto (`--font-sans`);
- **Material Symbols Outlined** (eixos `opsz`, `wght`, `FILL`, `GRAD` fixos em 24/400/0/0), os ícones da interface, com o `@import` dentro de `layer(base)` para não vencer as utilitárias do Tailwind.

A cada página aberta, inclusive as públicas, o navegador pede essas fontes ao Google, que recebe o endereço IP e dados técnicos do visitante e pode tratá-los fora do Brasil. A Política de Privacidade (TASK-754b, seção 9.3) precisa informar isso enquanto as fontes vierem do Google. A instalação também fica sem fontes e sem ícones numa rede sem acesso ao Google.

Servir os arquivos pela própria instalação elimina o envio ao Google e a dependência externa.

## Decisões (09/12/2026)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Onde ficam os arquivos | **A** — `web/src/assets/fonts/`, referenciados por `@font-face` no `style.css`: o Vite inclui os arquivos no build com hash no nome. |
| D2 | De onde vêm os arquivos | **A, com geração própria** — `.woff2` no repositório, gerados das fontes variáveis originais (Nunito Sans 3.101 e Material Symbols Outlined 2.987, as mesmas versões servidas pelo Google), com os eixos fixados nos valores de hoje. Licenças ao lado. Nenhuma dependência nova no projeto. |
| D3 | Ícones | **A** — fonte Material Symbols Outlined completa, com `FILL=0`, `GRAD=0`, `opsz=24` e `wght=400` fixos (391 KB). Funciona com qualquer nome de ícone, inclusive os montados em tempo de execução. |
| D4 | Itálico | **Manter** — o itálico não é usado hoje, mas fica disponível para uso futuro; o navegador só baixa o arquivo quando algum texto o usa. |

## Escopo

- Trocar os dois `@import url("https://fonts.googleapis.com/…")` por `@font-face` locais com `font-display: swap`, mantendo os nomes de família (`"Nunito Sans"`, `"Material Symbols Outlined"`).
- **Pesos iguais aos de hoje:** um arquivo estático por peso (400, 600, 700 e 400 itálico), cada `@font-face` com um único valor de `font-weight`. Não usar arquivo variável nem faixa de pesos: os trechos com `font-medium` (500, 80 usos), `font-extrabold` (800) e `font-black` (900) continuam aparecendo como 400 e 700, como hoje.
- **`FILL` fixo em 0:** a classe `.fill-icon` (20 usos) continua sem efeito, como com o Google Fonts. Ícones preenchidos ficam fora do escopo (mudança de design).
- Completar a classe `.material-symbols-outlined` que já existe no `@layer base` do `style.css` com o que vinha do CSS do Google (`font-size: 24px`, `overflow-wrap: normal`, `-webkit-font-smoothing: antialiased`), sem duplicá-la, e remover o comentário sobre o `layer(base)` do `@import`.
- Teste que garante que `index.html` e `src/` não citam `fonts.googleapis.com` nem `fonts.gstatic.com` (busca pelos domínios, não pela palavra "Google"), e que os `@font-face` apontam para arquivos locais que existem.
- Registrar em `web/src/assets/fonts/README.md` a origem de cada arquivo, os eixos fixados e como gerá-los de novo.
- Licenças: incluir os arquivos de licença das fontes e citá-las no `README.md` (seção de licença, componentes de terceiros).
- Política de Privacidade (a TASK-754b já está na `develop`), em pt-BR e en:
  - remover o item 9.3 e a frase do 6.6 que remete a ele ("Para as fontes e os ícones das páginas, veja a seção 9."); o 9.4 vira 9.3;
  - remover `googlePrivacy` do `LEGAL_LINKS` e ajustar o `PrivacyView.test.ts`;
  - atualizar o rascunho `docs/tasks/assets/TASK-754b-privacy-draft.md`;
  - manter `PRIVACY_REVISION` em 09/12/2026: o texto que citava o Google Fonts entrou na `develop` no mesmo dia, sem versão publicada no meio. Se ele tiver sido publicado em alguma instalação, atualizar a data.
- Conferir no navegador a landing, `/termos`, `/privacidade` e uma tela do sistema: texto em Nunito Sans e ícones desenhados (sem o nome do ícone em texto).

## Critérios de aceite

- [ ] Nenhuma página carrega recursos do Google Fonts.
- [ ] Texto e ícones aparecem iguais aos de hoje, inclusive o tamanho dos ícones com utilitárias do Tailwind (`text-base`, `text-[18px]`), os trechos com pesos 500, 800 e 900 e os ícones com `.fill-icon`.
- [ ] Os arquivos de fonte entram no build e as licenças estão no repositório.
- [ ] A Política de Privacidade não menciona mais o Google Fonts, em pt-BR e en.
- [ ] `npm run test`, `npm run lint` e o build passam.

**Fora do escopo:** trocar as fontes ou os ícones por outros, e mudar o design.
