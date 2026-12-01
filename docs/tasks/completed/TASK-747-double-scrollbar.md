# TASK-747 — Barra de rolagem dupla e espaço vazio abaixo da sidebar

**Status:** Concluída (mergeada na `develop`, `444a082`).\
**Branch:** `fix/TASK-747-double-scrollbar`\
**Depende de:** nada.\
**Referências:** `web/src/App.vue` (`.app-shell` e `<main>`), `web/src/components/AppSidebar.vue`, `web/src/modules/funcionarios/views/EmployeeFormView.vue` (interruptor `#access_enabled`), `web/src/modules/users/components/RoleSelector.vue` (radios `role-option`), `web/e2e/`.

## Problema relatado (2026-11-30)

Em **editar funcionário** e **editar usuário** aparecem **duas barras de rolagem**. A sidebar também mostra um **espaço vazio** embaixo.

## Análise (reproduzido em 2026-11-30, 1366 × 768, admin)

Fiz a medição com o Playwright, sem alterar dados: abri as telas e só rolei a página.

| Tela | Altura do documento | Barras de rolagem |
|---|---|---|
| `/funcionarios/:id/editar` | **1182 px** | Do `<main>` e da janela |
| `/usuarios/:id/editar` | **1003 px** | Do `<main>` e da janela |
| `/funcionarios` (lista) | 768 px (igual à tela) | Só a do `<main>` |
| `/dashboard` | 768 px | Só a do `<main>` |

### Causa

No desktop (`md+`), a casca do app tem a altura da tela e esconde o que passa dela (`.app-shell`: `md:h-screen md:overflow-hidden`). A rolagem é toda do `<main>` (`md:overflow-y-auto`). O `<main>`, porém, **não é posicionado** (não tem `relative`).

Elementos com `position: absolute` sem nenhum ancestral posicionado tomam a página inteira como referência. Eles não ficam presos à rolagem do `<main>`. Nas telas de edição, os campos visualmente ocultos (`sr-only`, que usa `position: absolute`) estão nessa situação e esticam o documento:

| Tela | Elemento | Fim do elemento |
|---|---|---|
| Editar funcionário | `input#access_enabled.sr-only.peer` (interruptor "Criar acesso") e o `span.sr-only` dele | 1182 px |
| Editar usuário | Os `input.sr-only` do `RoleSelector` (`data-test="role-option"`) | 1003 px |

Os outros campos ocultos do formulário de funcionário (os `<select class="sr-only">` de cargo, status e ala) ficam contidos, porque estão dentro de um `div.relative`.

### O espaço vazio na sidebar é consequência, não outra causa

Com o documento maior que a tela, **a janela também rola**. A casca do app, com sidebar e conteúdo e altura exata da tela, sobe junto. Abaixo dela aparece só o fundo, que é a altura extra criada pelos campos ocultos. Na captura com a janela rolada até o fim, a sidebar e o conteúdo terminam por volta de 350 px, e o resto da tela fica vazio.

Isso some quando o documento volta a ter a altura da tela.

### Alcance

Quinze telas usam `sr-only` dentro do conteúdo. Entre elas:
- formulários de medicamento (criar e editar) e de contato de emergência;
- configurações e escala de funcionários;
- relatórios e nutrição.

Qualquer uma pode ter o mesmo problema, dependendo de onde o campo oculto fica. Hoje ele foi confirmado nas duas telas relatadas.

## Decisões (aprovadas em 2026-12-01)

1. **Corrigir na casca do app, não tela por tela:** acrescentar `relative` ao `<main>` de `App.vue`.
   - Com isso, todo elemento `absolute` do conteúdo passa a ter o `<main>` como referência e fica dentro da rolagem dele.
   - A mudança corrige as duas telas relatadas e qualquer outra com o mesmo padrão, incluindo componentes futuros.
   - **Alternativa descartada:** pôr `relative` em cada `label` com `sr-only` (`RoleSelector`, interruptor de acesso…). Resolve as duas telas, mas o problema volta no próximo componente que esquecer o `relative`.
2. **Conferir antes os efeitos colaterais.** Um elemento `absolute` do conteúdo que use `top`, `left`, `right` ou `bottom` sem ancestral posicionado passa a ser medido a partir do `<main>`, e não da página, e pode mudar de lugar.
   - Antes da mudança, listar com o Playwright, nas rotas autenticadas principais, os elementos `absolute` com deslocamento explícito e sem ancestral posicionado dentro do `<main>`.
   - Comparar a posição deles antes e depois.
   - Elementos `fixed` (toasts, modais) não mudam.
3. **Guarda contra regressão (E2E):** um teste do Playwright em `web/e2e/` confere, em 1366 × 768, que `document.documentElement.scrollHeight` é igual à altura da janela. As telas conferidas são editar funcionário, editar usuário, criar medicamento, contato de emergência e configurações.
   - Medida de layout não roda no Vitest (jsdom), por isso o teste é E2E.
4. **Sidebar sem mudança própria:** a rolagem interna do menu da sidebar é esperada quando os itens não cabem na tela (em 768 px, 565 px de itens para 469 px de área). Ela não é o espaço vazio relatado.

### Alternativa testada e descartada: tirar `md:h-screen` da casca

Testada em 2026-12-01, a pedido do usuário. Sem a altura fixa, a casca cresce com o conteúdo e quem rola é a janela, e fica uma barra só. Mas a sidebar e a barra do topo **sobem junto e somem**: com a janela rolada 600 px, a sidebar termina em 168 px. Isso vale para todas as telas do desktop. O `sticky` da sidebar não segura, porque a casca continua com `md:overflow-hidden`.

## Resultado da implementação (2026-12-01)

- `App.vue`: `md:relative` no `<main>`. Só no desktop, porque abaixo de `md` quem rola é a janela e o problema não existe.
- **Conferência da decisão 2:** 48 rotas autenticadas em 1366 × 768, como admin, comparando a posição de cada elemento `absolute` do conteúdo sem ancestral posicionado, antes e depois do `relative`.
  - **Nenhum elemento mudou de lugar.**
  - O problema atingia **dez telas**, não duas. Em todas, a altura do documento caiu para a da janela (768 px):

    | Tela | Antes | Elementos que escapavam |
    |---|---|---|
    | `/reports/nursing-evolutions` | 2799 px | 76 (`dt` e `legend` `sr-only`) |
    | `/reports/medication-adherence` | 2699 px | 2 (`caption`) |
    | `/funcionarios/novo` | 1181 px | Interruptor "Criar acesso" |
    | `/funcionarios/:id/editar` | 1182 px | Interruptor "Criar acesso" e o texto oculto dele |
    | `/reports/nutrition` | 1166 px | 1 (`caption`) |
    | `/usuarios/novo` e `/usuarios/:id/editar` | 1003 px | Radios do `RoleSelector` |
    | `/reports/occupancy` | 966 px | 1 (`caption`) |
    | `/sos/contatos/novo` | 908 px | Radios de tipo e prioridade |
    | `/reports/stock` | 781 px | 1 (`caption`) |

- **E2E (`web/e2e/layout-scroll.spec.ts`):** criar medicamento e configurações, previstos na decisão 3, nunca passaram da altura da janela. Foram trocados pelas telas que tinham o problema: novo funcionário, novo usuário, novo contato de emergência, relatório de evoluções, editar funcionário e editar usuário.
  - O teste confere a altura do documento e que a sidebar não sobe quando a janela rola.
  - Ele passa com a correção e falha sem ela (1181 px em novo funcionário).
  - Rodou contra o banco atual, só lendo telas, sem `migrate:fresh`.
- **Acessibilidade:** o interruptor "Criar acesso" responde ao clique e à tecla espaço, e os papéis do `RoleSelector` são marcados por teclado e por clique.
- **Celular (390 px):** o `<main>` continua `static`, e a janela rola como antes.

## Escopo

- `App.vue`: `relative` no `<main>`.
- Conferência da decisão 2, com o resultado registrado na própria task: lista de elementos e se algum mudou de lugar. Se algum mudar, corrigir no componente dele.
- Teste E2E da decisão 3.

## Testes

- **E2E (Playwright), em 1366 × 768:** nas cinco telas da decisão 3, a altura do documento é igual à da janela, e rolar a janela não move a casca.
- **Conferência visual**, antes e depois, em editar funcionário e editar usuário:
  - uma barra de rolagem só, a do conteúdo;
  - a sidebar ocupa a altura toda, sem espaço vazio;
  - os campos ocultos continuam acessíveis: o interruptor "Criar acesso" e os papéis respondem ao teclado e ao clique.
- **Celular (390 px):** sem mudança. Abaixo de `md`, quem rola é a janela, e o `<main>` não tem rolagem própria.
- A suíte atual continua verde: `npm run test`, `npm run lint`, `npm run build` e `npm run test:e2e`. Este último precisa da stack Docker e de `migrate:fresh --seed`; confirme com o usuário antes de recriar o banco.

## Critérios de aceite

- [ ] Editar funcionário e editar usuário têm uma barra de rolagem só, no desktop.
- [ ] A sidebar não mostra espaço vazio embaixo em nenhuma tela autenticada.
- [ ] Nenhum elemento do conteúdo muda de lugar por causa do `relative` no `<main>`.
- [ ] Um teste E2E falha se o documento voltar a passar da altura da tela nas telas conferidas.

## Fora do escopo

- Mudar a rolagem interna do menu da sidebar ou o tamanho dos itens.
- Revisar o uso de `sr-only` nas telas: o padrão está certo; o problema é a referência de posicionamento.
