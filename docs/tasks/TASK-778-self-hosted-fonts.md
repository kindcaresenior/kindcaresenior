# TASK-778 — Fontes servidas pela própria instalação

**Status:** Planejada — decisões pendentes (D1 a D3).
**Branch:** `feature/TASK-778-self-hosted-fonts`
**Referências:** `web/src/style.css` (linhas 1–5), [TASK-754b](completed/TASK-754b-privacy-page.md) (seção 9.3 da Política de Privacidade).

## Contexto

`web/src/style.css` importa duas fontes do Google Fonts:

- **Nunito Sans** (400, 600, 700 e 400 itálico), a fonte do texto (`--font-sans`);
- **Material Symbols Outlined** (eixos `opsz`, `wght`, `FILL`, `GRAD` fixos em 24/400/0/0), os ícones da interface, com o `@import` dentro de `layer(base)` para não vencer as utilitárias do Tailwind.

A cada página aberta, inclusive as públicas, o navegador pede essas fontes ao Google, que recebe o endereço IP e dados técnicos do visitante e pode tratá-los fora do Brasil. A Política de Privacidade (TASK-754b, seção 9.3) precisa informar isso enquanto as fontes vierem do Google. A instalação também fica sem fontes e sem ícones numa rede sem acesso ao Google.

Servir os arquivos pela própria instalação elimina o envio ao Google e a dependência externa.

## Decisões pendentes

**D1 — Onde ficam os arquivos**

| Opção | Como | Efeito |
|---|---|---|
| **A (recomendada)** | `web/src/assets/fonts/`, referenciados por `@font-face` em `src/fonts.css` (ou no topo de `style.css`) | O Vite inclui os arquivos no build com hash no nome: cache longo e troca segura a cada versão. |
| B | `web/public/fonts/` | Copiados sem hash; o cache precisa ser controlado pelo servidor. |

**D2 — De onde vêm os arquivos**

| Opção | Como | Efeito |
|---|---|---|
| **A (recomendada)** | Arquivos `.woff2` copiados para o repositório, com as licenças ao lado (`OFL.txt` da Nunito Sans, `LICENSE` Apache-2.0 do Material Symbols) | Nenhuma dependência nova; atualizar a fonte é manual. |
| B | Pacotes npm (`@fontsource/nunito-sans`, `material-symbols`) | Atualização pelo npm; dependência nova, a justificar no PR (CONTRIBUTING.md). |

**D3 — Ícones**

| Opção | Como | Efeito |
|---|---|---|
| **A (recomendada)** | Fonte Material Symbols Outlined completa, só com os eixos fixos usados hoje | Funciona com qualquer nome de ícone, inclusive os montados em tempo de execução (há mais de 120 nomes no código); arquivo maior, baixado uma vez e guardado em cache. |
| B | Subconjunto só com os ícones usados | Arquivo bem menor; exige gerar o subconjunto de novo a cada ícone novo, e um nome esquecido aparece como texto. |

## Escopo

- Trocar os dois `@import url("https://fonts.googleapis.com/…")` por `@font-face` locais com `font-display: swap`, mantendo os nomes de família (`"Nunito Sans"`, `"Material Symbols Outlined"`), os pesos e o itálico usados hoje.
- Recriar a classe `.material-symbols-outlined` que o CSS do Google trazia (família, `font-size: 24px`, `font-feature-settings: "liga"`, `font-variation-settings`, etc.) **dentro de `@layer base`**, para continuar perdendo para as utilitárias do Tailwind.
- Garantir que nenhuma requisição saia para `fonts.googleapis.com` ou `fonts.gstatic.com` (teste que procura esses domínios em `index.html` e `src/`).
- Conferir no navegador a landing, a página de Termos e uma tela do sistema: texto em Nunito Sans e ícones desenhados (sem o nome do ícone em texto).
- Licenças: incluir os arquivos de licença das fontes e citá-las no `README.md` (seção de licença, componentes de terceiros).
- Se a TASK-754b já estiver na `develop`: remover a seção 9.3 da Política de Privacidade (pt-BR e en) e a frase do 6.6 que remete a ela ("Para as fontes e os ícones das páginas, veja a seção 9."), renumerar as seguintes e atualizar a data da revisão.

## Critérios de aceite

- [ ] Nenhuma página carrega recursos do Google Fonts.
- [ ] Texto e ícones aparecem iguais aos de hoje, inclusive o tamanho dos ícones com utilitárias do Tailwind (`text-base`, `text-[18px]`).
- [ ] Os arquivos de fonte entram no build e as licenças estão no repositório.
- [ ] A Política de Privacidade não menciona mais o Google Fonts (se a TASK-754b já estiver na `develop`).
- [ ] `npm run test`, `npm run lint` e o build passam.

**Fora do escopo:** trocar as fontes ou os ícones por outros, e mudar o design.
