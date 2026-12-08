# TASK-776 — Seção "Sobre" na landing

**Status:** Implementada — validação local concluída (D1, D2 = B, D3).\
**Branch:** `feature/TASK-776-landing-about`\
**Depende de:** TASK-775 (nome Kalea Senior e chave `common.brand`).\
**Referências:** `web/src/modules/landing/views/LandingView.vue`, `web/src/modules/landing/messages.ts`, `web/src/modules/landing/__tests__/LandingView.test.ts`.

## Origem

Em 08/12/2026 o produto passou a se chamar **Kalea Senior** (TASK-775). Kalea é um nome havaiano associado à alegria. A landing ganha uma seção curta que liga a ideia de **família e alegria** à gestão da ILPI.

Hoje a landing tem: hero, comparativo antes/depois (`#como-ajuda`, item "Na prática" do menu), recursos (`#funcionalidades`) e comunidade (`#comunidade`, só com `VITE_REPOSITORY_URL`). Não existe seção "Sobre".

## Escopo

- Nova seção `<section id="sobre">` em `LandingView.vue`, depois dos recursos e antes da comunidade, com o título e as duas frases da D1.
- Item **Sobre** no menu da landing, que leva a `#sobre`. No celular (abaixo de 768 px) o acesso segue a D3.
- Textos em `landing/messages.ts`, em pt-BR e en. O nome do produto vem de `common.brand` por interpolação, nunca escrito no texto.
- Visual no padrão da landing (tokens do `@theme` em `web/src/style.css`), sem valores novos.

## Regra para os textos

O portal do familiar ainda não existe (ROADMAP, Fase 4). Os textos ligam "família" à tranquilidade que o cuidado bem registrado traz, e **não** prometem acesso das famílias ao sistema.

## Decisões

### D1 — Textos — **decidida** (08/12/2026)

- **Título:** "Tecnologia que devolve tempo para o que importa." / "Technology that gives time back to what matters."
- **Frase b:** "Quando a rotina está organizada, sobra tempo para conversar, ouvir e estar junto."
- **Frase d:** "As famílias confiam o que têm de mais precioso. O {brand} ajuda a equipe a honrar essa confiança todos os dias."

A versão em inglês das frases b e d é escrita na implementação e revisada no PR. As opções consideradas ficam abaixo como registro.


Título (um):

1. "Cuidado com alma de família." / "Care with a family heart."
2. "Tecnologia que devolve tempo para o que importa." / "Technology that gives time back to what matters."
3. "Mais presença, menos papelada." / "More presence, less paperwork."

Frases de apoio (escolher duas ou três):

- a. "O {brand} foi inspirado em Kaleʻa, nome havaiano associado à alegria. É isso que queremos ver nos corredores das ILPIs: equipes tranquilas e residentes bem cuidados." (a explicação preserva a grafia havaiana, com ʻokina)
- b. "Quando a rotina está organizada, sobra tempo para conversar, ouvir e estar junto."
- c. "Cada dose registrada, cada refeição anotada, cada turno bem passado: é assim que se cuida como família."
- d. "As famílias confiam o que têm de mais precioso. O {brand} ajuda a equipe a honrar essa confiança todos os dias."
- e. "Software livre, feito com quem cuida, para quem cuida."

A versão em inglês das frases escolhidas é escrita na implementação e revisada no PR.

**Sugestão da revisão (08/12/2026):** título 2, frases b e d, posição B. A combinação liga o tempo da equipe à confiança das famílias.

### D2 — Posição — **decidida: B** (08/12/2026)

- **A:** logo depois do hero, antes do comparativo. A página apresenta o produto antes de mostrar o que ele faz.
- **B:** depois dos recursos, antes da comunidade. A seção fecha a página e prepara o convite para a comunidade.

### D3 — Acesso no celular — **decidida** (08/12/2026)

Abaixo de 768 px o cabeçalho mostra **só o logo**, sem o nome do produto, e o espaço liberado recebe o link **Sobre** em texto, que leva a `#sobre`. Os outros links do menu continuam visíveis só a partir de 768 px. O nome continua acessível a leitores de tela (texto `sr-only` ou `aria-label` no logo). O cabeçalho cabe em 320 px sem quebrar linha: logo, Sobre, idioma e Entrar.

## Critérios de aceite

- [x] A seção, entre os recursos e a comunidade, mostra o título 2 e as frases b e d em pt-BR e en, com o nome vindo de `common.brand`.
- [x] O item **Sobre** leva a `#sobre` em qualquer largura. Abaixo de 768 px o cabeçalho mostra só o logo (com nome acessível) e o link Sobre, sem quebrar linha em 320 px.
- [x] Nenhum texto promete acesso das famílias ao sistema.
- [x] Testes da landing e paridade de idiomas passam.

**Fora do escopo:** imagens ou ilustrações novas, troca do nome (TASK-775), portal do familiar.
