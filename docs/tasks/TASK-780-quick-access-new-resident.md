# TASK-780 — Cadastro de residente no menu "Acesso rápido"

**Status:** Planejada — decisões tomadas, pronta para iniciar.
**Branch:** `feature/TASK-780-quick-access-new-resident`
**Referências:** `web/src/modules/home/components/QuickAccessMenu.vue` e `__tests__/QuickAccessMenu.test.ts`, `web/src/modules/home/views/Home.vue` (cabeçalho, botão `new-record-btn`), `web/src/modules/home/messages.ts`, `web/src/modules/residentes/messages.ts` (`addResident`), [TASK-763](completed/TASK-763-reports-history-fixes.md) (quem pode cadastrar residente), [TASK-779](completed/TASK-779-dashboard-quick-access.md) (menu Acesso rápido).

## Contexto

No cabeçalho do dashboard, ao lado do menu **Acesso rápido** (TASK-779), o botão **Novo Registro** abre o cadastro de residente (`resident-new`). O nome não diz o que o botão faz: "registro" pode ser uma evolução, uma dose ou uma refeição, e o menu ao lado leva justamente a telas de registro.

A ação passa a ser um item do menu **Acesso rápido**. Com isso, o menu fica sozinho no cabeçalho e sobra espaço no celular para mostrar o texto "Acesso rápido" ao lado do ícone.

## Decisões (09/12/2026)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Texto do item | **A** — "Adicionar residente" / "Add resident", o mesmo verbo do botão da lista de residentes. |
| D2 | Ícone | `person_add`. |
| D3 | Lugar da ação | O botão **Novo Registro** sai do cabeçalho; o cadastro vira o **último item** do menu, separado dos atalhos da rotina por uma linha (`role="separator"`). |
| D4 | Texto no celular | O botão do menu mostra ícone e texto "Acesso rápido" em todas as larguras. Revê a TASK-779, que mostrava só o ícone no celular. |

## Itens do menu (depois desta task)

| Ordem | Item | Ícone | Rota | Papéis com acesso (rota) |
|---|---|---|---|---|
| 1 | Evoluções | `assignment` | `daily-evolution` | admin, nurse, caregiver |
| 2 | Agenda de Medicamentos | `medication` | `medications-schedule` | admin, nurse, caregiver |
| 3 | Refeição | `restaurant` | `nutrition-intake-register`, `?registro=meal` | admin, nutritionist, nurse, caregiver |
| 4 | Hidratação | `water_drop` | `nutrition-intake-register`, `?registro=hydration` | admin, nutritionist, nurse, caregiver |
| — | *separador* | | | |
| 5 | Adicionar residente | `person_add` | `resident-new` | admin, nurse |

O administrador e o enfermeiro (inclusive o enfermeiro-chefe) veem os 5 itens; o cuidador vê os 4 primeiros, sem o separador; o nutricionista vê Refeição e Hidratação; cozinha, médico e familiar não veem o menu. A regra continua vindo do `meta.roles` das rotas.

## Escopo

- **Cabeçalho do dashboard:** remover o botão `new-record-btn` e a função `goToNewResident` do `Home.vue`, e a chave `home.dashboard.newRecord` (pt-BR e en).
- **Item novo:** "Adicionar residente" no fim do `QuickAccessMenu`, com ícone `person_add` e destino `resident-new`, visível pela mesma regra dos outros itens (`canAccess`). Texto em `home/messages.ts` (`home.dashboard.quickAccess.newResident`), pt-BR e en.
- **Separador:** um `<li role="separator">` antes do item, só quando houver ao menos um item da rotina e o item de cadastro. O separador não recebe foco: setas, Home e End continuam passando só pelos `menuitem`.
- **Texto no celular (D4):** o texto "Acesso rápido" aparece em todas as larguras; o `aria-label` do botão sai, porque o texto visível já dá o nome. O menu continua sendo o nome acessível da lista (`aria-label` do `role="menu"`).
- O cadastro de residente e o botão "Adicionar Residente" da lista de residentes não mudam.

## Critérios de aceite

- [ ] O cabeçalho do dashboard não tem mais o botão **Novo Registro**.
- [ ] Administrador e enfermeiro veem "Adicionar residente" como último item, depois de um separador, e o item abre o cadastro de residente.
- [ ] Cuidador vê os 4 atalhos da rotina, sem separador e sem o item de cadastro; nutricionista vê só Refeição e Hidratação.
- [ ] O botão mostra ícone e "Acesso rápido" também no celular, e o nome acessível é o texto visível.
- [ ] As setas, Home e End pulam o separador.
- [ ] Nenhuma referência a `home.dashboard.newRecord`, `new-record-btn` ou `goToNewResident` sobra no código.
- [ ] Testes do `QuickAccessMenu` e do `Home` atualizados (itens por papel, ordem, separador, teclado, texto no celular); `npm run test` e `npm run lint` passam, inclusive a paridade de idiomas.

**Fora do escopo:** mudar o botão da lista de residentes, o título do formulário de cadastro, os botões "Criar novo registro" do módulo de medicamentos e as capturas do guia de uso.
