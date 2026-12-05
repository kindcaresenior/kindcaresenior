# TASK-735 — Web: o menu só mostra o que o papel consegue abrir

**Status:** Concluída (mergeada na `develop`, `1a7a3e5`).\
**Branch:** `fix/TASK-735-mobile-menu-route-access`\
**Depende de:** nada.\
**Referências:** [relatório da TASK-734](../../reviews/TASK-734-mobile-navigation-review.md) (achados 1, 2 e 4; "Divergências adicionais"), `web/src/components/AppBottomNav.vue`, `web/src/components/MobileSecondaryMenu.vue`, `web/src/components/AppSidebar.vue`, `web/src/router/index.ts`, `web/src/shared/composables/usePermission.ts`.

## Contexto

A revisão da TASK-734 mostrou que o menu mostra itens que o papel não consegue abrir. O guard do router manda o usuário de volta ao `/dashboard` sem explicação:

| Papel | Item visível | O que acontece |
|---|---|---|
| `kitchen`, `nutritionist`, `familiar`, `doctor` | Residentes e Medicamentos (barra inferior e sidebar), "Escalas" (Mais) | Volta ao dashboard |
| `nurse`, `head_nurse` | Funcionários (Mais) | Volta ao dashboard (a rota é só `admin`) |

Os papéis de cada item estão escritos à mão em cada componente: a barra só filtra Evolução diária, o "Mais" repete listas de papéis e a sidebar não filtra Residentes nem Medicamentos. As listas já divergem das rotas.

Além disso, o item **"Escalas"** do "Mais" abre a **agenda de medicação** (`medications-schedule`). No desktop, "Escalas" é a **escala de funcionários** (`staff-schedule-list`), e essa tela não tem entrada no celular.

## Escopo

### 1. Visibilidade derivada da rota

- Criar um helper que responde se o usuário atual pode abrir uma rota pelo nome, lendo `meta.roles` do router (sem `roles` = qualquer autenticado). Exemplo: `canAccessRoute(router, name, hasRole)` em `web/src/router/access.ts`.
- Usar esse helper no `router.beforeEach` no lugar da checagem atual de `meta.roles`, para que guard e menu usem a mesma regra.
- `AppBottomNav`, `MobileSecondaryMenu` e `AppSidebar` decidem a visibilidade de cada item pelo helper, a partir do nome da rota de destino. Remover as listas de papéis escritas nos itens (`roles: [...]`, `hasRole([...])`, `isAdmin`) quando forem só cópia da rota.
- Exceções que continuam com regra própria, porque não são só "abrir a rota":
  - SOS e Contatos de emergência: já seguem `EMERGENCY_VIEWER_ROLES`. Conferir se batem com as rotas e usar o helper se baterem.
  - Configurações e Sair: visíveis para todos.
- A barra inferior aceita de 2 a 5 colunas. Ajustar o mapa `GRID_COLS` para 2 e 3, porque `kitchen`, `nutritionist`, `familiar` e `doctor` ficam só com Início e Mais até a TASK-737.

### 2. "Escalas" passa a ser a escala de funcionários

- No "Mais", o item "Escalas" passa a abrir `staff-schedule-list`, igual ao desktop, e fica visível para quem abre essa rota (`admin`, `nurse`).
- Remover o item que abria `medications-schedule` do "Mais". A agenda continua em Medicamentos → "Abrir agenda", com os mesmos 3 toques até confirmar uma dose.
- Atualizar o item ativo:
  - na agenda de medicação, só "Medicamentos" fica ativo na barra, e o "Mais" não;
  - em `staff-schedule-list` e `staff-schedule`, o "Mais" fica ativo e o item "Escalas" é destacado.

### 3. `/usuarios` com o papel da API

- A rota `users` hoje só tem `requiresAuth`, mas a `UserPolicy::viewAny` é só `admin`. Acrescentar `roles: ["admin"]`, como `user-new` e `user-edit` já têm (regra do `AGENTS.md`).

## Testes (Vitest)

- Helper: rota sem `roles`, rota com papel permitido, rota com papel negado, nome de rota inexistente.
- `AppBottomNav`: para cada papel (`admin`, `head_nurse`, `nurse`, `caregiver`, `kitchen`, `nutritionist`, `familiar`, `doctor`), os itens visíveis são exatamente os que o papel abre. Os papéis com 2 colunas usam `grid-cols-2`.
- `MobileSecondaryMenu`:
  - `nurse` não vê Funcionários;
  - "Escalas" leva a `staff-schedule-list` e só aparece para `admin` e `nurse`;
  - nenhum item leva a `medications-schedule`.
- `AppSidebar`: Residentes e Medicamentos somem para `kitchen`, `nutritionist`, `familiar` e `doctor`.
- Item ativo: em `medications-schedule`, a barra marca só Medicamentos; em `staff-schedule-list`, o "Mais" fica ativo.
- Router: usuário não admin em `/usuarios` volta ao `/dashboard`.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Nenhum item da barra, do "Mais" ou da sidebar leva um papel de volta ao dashboard.
- [ ] A regra de papel de cada destino existe num lugar só, no `meta.roles` da rota.
- [ ] "Escalas" abre a escala de funcionários no celular e no desktop.
- [ ] Na agenda de medicação, só um item aparece ativo.
- [ ] `/usuarios` exige `admin`.

## Fora do escopo

- Mudar Policies ou permissões da API (por exemplo, abrir Funcionários ou Residentes para mais papéis).
- Tela inicial por papel (TASK-736).
- Novos atalhos, SOS em um toque e ajustes visuais (TASK-737).
- Confirmação ao checar dose.
