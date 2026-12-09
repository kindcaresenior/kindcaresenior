# TASK-779 — Menu "Acesso rápido" no dashboard

**Status:** Planejada — decisões tomadas, pronta para iniciar.
**Branch:** `feature/TASK-779-dashboard-quick-access`
**Referências:** `web/src/modules/home/views/Home.vue` (cabeçalho, linhas 129–150), `web/src/modules/nutrition/views/CaregiverMobileView.vue` e `components/caregiver/CaregiverResidentCard.vue` (tela de registro), `web/src/router/access.ts` (`useRouteAccess`), `web/src/modules/medications/views/components/MedicationScheduleCard.vue` (menu com `aria-haspopup`, modelo), [TASK-737](completed/TASK-737-mobile-shortcuts-and-polish.md) (atalho de refeição e hidratação).

## Contexto

O cabeçalho do dashboard tem hoje o botão **Refeição e hidratação** (`data-test="intake-shortcut"`, TASK-737), que abre a tela de registro do cuidador (`/nutrition/caregiver`, rota `nutrition-intake-register`). Ao lado fica **Novo Registro**, que abre o cadastro de residente.

A ideia é trocar esse botão por um menu **Acesso rápido**, que junta os atalhos de navegação mais usados e cresce sem encher o cabeçalho. O menu **complementa** a navegação: o menu lateral e a barra inferior do celular continuam como estão. A tela de registro passa a aceitar um filtro, para mostrar só o registro escolhido no menu (D5).

## Decisões (09/12/2026)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Botão "Refeição e hidratação" | **A** — o menu substitui o botão (`intake-shortcut` sai do cabeçalho). Chegar ao registro passa de 2 toques (atalho → residente) para 3 (menu → item → residente). |
| D2 | Refeição e hidratação | Dois itens, cada um com o seu ícone, levando à mesma rota (`nutrition-intake-register`), cada um com o seu filtro (D5). |
| D3 | Papel do menu | Atalhos de navegação, sem substituir o menu lateral nem a barra inferior. |
| D4 | Visibilidade | Cada item aparece só para quem pode abrir a rota (`useRouteAccess().canAccess()`); sem nenhum item, o botão do menu não aparece. |
| D5 | Filtro na tela de registro | O item **Refeição** abre `?registro=meal` e o item **Hidratação** abre `?registro=hydration`. Com o filtro, cada cartão de residente mostra só o botão do registro escolhido, o título da tela indica o registro e um link **Mostrar os dois registros** tira o filtro. Sem o parâmetro, ou com um valor desconhecido, a tela fica como hoje, com os dois botões. |

## Itens do menu

| Ordem | Item | Ícone | Rota | Papéis com acesso (rota) |
|---|---|---|---|---|
| 1 | Evoluções | `assignment` (o mesmo da barra inferior) | `daily-evolution` | admin, nurse, caregiver |
| 2 | Agenda de Medicamentos | `medication` | `medications-schedule` | admin, nurse, caregiver |
| 3 | Refeição | `restaurant` | `nutrition-intake-register`, `?registro=meal` | admin, nutritionist, nurse, caregiver |
| 4 | Hidratação | `water_drop` | `nutrition-intake-register`, `?registro=hydration` | admin, nutritionist, nurse, caregiver |

O cuidador, o enfermeiro (e o enfermeiro-chefe) e o administrador veem os 4 itens; o nutricionista vê Refeição e Hidratação; cozinha, médico e familiar não veem o menu. Os papéis vêm do `meta.roles` das rotas: a task não cria lista de papéis própria.

## Escopo

- Botão **Acesso rápido** no cabeçalho do dashboard, com o ícone `bolt`:
  - no desktop (`md+`): ícone e texto "Acesso rápido";
  - no celular: só o ícone, com `aria-label` "Acesso rápido".
- Ao abrir, uma lista com os itens acima (ícone + texto), na ordem da tabela, filtrados pela D4.
- Acessibilidade, no padrão de menu da W3C (WAI-ARIA Authoring Practices, *Menu Button*):
  - botão com `aria-haspopup="menu"`, `aria-expanded` e `aria-controls`; lista com `role="menu"` e itens com `role="menuitem"`;
  - **Enter** ou **Espaço** no botão abrem o menu e levam o foco ao primeiro item;
  - **Seta para baixo/cima** passam ao item seguinte/anterior (do último volta ao primeiro, e vice-versa); **Home**/**End** vão ao primeiro/último;
  - **Enter** num item abre a tela e fecha o menu;
  - **Esc** fecha o menu e devolve o foco ao botão;
  - **Tab** e **Shift+Tab** fecham o menu e seguem a ordem normal da página (o foco não fica preso no menu);
  - clicar fora fecha o menu.
  O `MedicationScheduleCard` serve de referência para abrir, setas e Esc, mas não trata a saída por Tab. Alvos de toque com pelo menos 44 px.
- Textos em `home/messages.ts` (pt-BR e en); os rótulos dos itens podem reutilizar `common.nav.dailyEvolution` e `common.nav.medicationsSchedule`.
- Visual com os tokens do `@theme` em `style.css` (sem valores novos), coerente com os botões `btn-secondary`/`btn-primary` do cabeçalho.
- Remover o botão `intake-shortcut` do cabeçalho (D1) e ajustar os testes que o citam.

### Tela de registro (`/nutrition/caregiver`, D5)

- Ler `registro` da query da rota (`meal` ou `hydration`; valores em inglês, como as demais chaves). Qualquer outro valor, ou a ausência dele, mostra os dois botões, como hoje.
- `CaregiverResidentCard` recebe qual registro mostrar e esconde o outro botão (`caregiver-card-register-meal` ou `caregiver-card-register-hydration`). O total de hidratação do dia (`caregiver-card-today-ml`) continua como hoje: só aparece depois que o total do residente foi buscado, o que acontece ao abrir o modal de hidratação. Os dois filtros mantêm o total que já estiver disponível, e abrir a tela com filtro ou trocar o filtro **não** faz novas consultas à API.
- O título da tela muda conforme o filtro: "Registrar refeição" ou "Registrar hidratação" (sem filtro, continua "Registro do Cuidador"). Textos em `nutrition/messages.ts`, pt-BR e en.
- Com filtro, um link **Mostrar os dois registros** leva à mesma rota sem o parâmetro.
- A tela reage à troca do parâmetro na mesma rota (por exemplo, pelo link **Mostrar os dois registros** ou pelo voltar do navegador), sem recarregar a lista.
- As outras entradas para a tela (menu lateral, `MobileSecondaryMenu`, `NutritionQuickActions`) continuam sem parâmetro e não mudam.

## Critérios de aceite

- [ ] O botão **Refeição e hidratação** não aparece mais no cabeçalho do dashboard.
- [ ] O cuidador vê o menu com Evoluções, Agenda de Medicamentos, Refeição e Hidratação, e cada item abre a tela correta.
- [ ] Pelo item **Hidratação**, cada cartão mostra só o botão de hidratação e o título diz "Registrar hidratação"; pelo item **Refeição**, o equivalente para refeição.
- [ ] Sem o parâmetro, ou com valor desconhecido, a tela de registro mostra os dois botões, como hoje; o link **Mostrar os dois registros** tira o filtro.
- [ ] Trocar só a query na mesma rota atualiza os botões e o título, sem recarregar a lista e sem novas consultas.
- [ ] O nutricionista vê só Refeição e Hidratação; cozinha, médico e familiar não veem o botão do menu.
- [ ] No celular o botão mostra só o ícone, com nome acessível; no desktop mostra ícone e texto.
- [ ] Teclado: Enter/Espaço abrem o menu com foco no primeiro item; setas, Home e End navegam; Enter abre o item; Esc fecha e devolve o foco ao botão; Tab e Shift+Tab fecham o menu e seguem a ordem da página; clicar fora fecha. `aria-expanded` acompanha o estado.
- [ ] Textos em pt-BR e en; o teste de paridade passa.
- [ ] Testes do `Home` cobrem os itens por papel (com `createAppTestRouter()`) e a navegação de cada item, com o parâmetro certo; testes da `CaregiverMobileView` cobrem cada filtro, a ausência dele, valor desconhecido, o link que tira o filtro e a troca de filtro: `router.push` só da query na mesma rota, conferindo título e botões e que a lista não foi carregada de novo (nenhuma chamada extra ao store/API).
- [ ] `npm run test` e `npm run lint` passam.

**Fora do escopo:** outras mudanças na tela de registro além do filtro da D5 (por exemplo, abrir o registro direto, sem escolher o residente), atalhos de ação (por exemplo, começar uma evolução já com o residente escolhido), mudar o menu lateral ou a barra inferior, e renomear o botão **Novo Registro** (ele abre o cadastro de residente; o nome pode virar "Novo residente" em outra task).
