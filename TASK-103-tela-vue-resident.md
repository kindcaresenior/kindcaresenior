# TASK-103

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router, em `web/`
- **Testes**: Vitest
- **Padrão de código**: Composition API + `<script setup>`

Pressupostos já resolvidos (não refaça, não questione):
- API de `Resident` já existe e funciona: `GET/POST/PUT/DELETE
  /api/residents` (TASK-102), com paginação em `index`.
- `src/shared/http.ts` já é o client HTTP central da aplicação.
- Login, `useAuthStore` e `usePermission` já existem e funcionam (TASK-006).
- `AppLayout.vue` já existe como layout das rotas autenticadas (TASK-006).

## Tarefa: TASK-103 — Tela Vue: listagem e cadastro de residente

### Objetivo

Primeira tela de negócio real do sistema: permitir que `admin` e
`enfermeiro` cadastrem e editem residentes, e que `cuidador` visualize a
lista (sem poder editar). `familiar` não deve ver esse módulo no menu.

### Escopo

1. **Módulo `src/modules/residentes/`**:
   - `api.ts`: `listResidents(page)`, `createResident(payload)`,
     `updateResident(id, payload)`, `getResident(id)`, `deleteResident(id)`
     — todas chamando `shared/http.ts`
   - `store.ts` (Pinia, `useResidentsStore`): estado `residents`,
     `currentResident`, `pagination`, `loading`, `error`; actions
     correspondentes às funções de `api.ts`
2. **`views/ResidentListView.vue`**:
   - Tabela paginada com nome, data de nascimento, quarto, status
   - Botão "Novo residente" visível apenas se `usePermission().hasRole(['admin',
     'enfermeiro'])`
   - Ação de editar por linha, visível com a mesma checagem de papel;
     `cuidador` vê a lista mas sem botões de ação
   - Estado de loading (skeleton ou spinner simples) e mensagem de erro
     amigável se a API falhar
3. **`views/ResidentFormView.vue`** (reutilizável para criar e editar,
   diferenciando pelo parâmetro de rota):
   - Campos: nome, data de nascimento, CPF, data de admissão, quarto,
     status, contato de emergência (nome/telefone)
   - Validação client-side básica: nome obrigatório, data de nascimento não
     pode ser futura, CPF com máscara/formato (validação de formato, não de
     dígito verificador — isso pode ficar para uma tarefa futura se
     necessário)
   - Ao salvar com sucesso, redireciona para a listagem com uma mensagem de
     confirmação
   - Ao falhar (ex.: 422 de validação do backend, 403 de permissão), exibe a
     mensagem de erro retornada pela API de forma legível, campo a campo
     quando possível
4. **Rotas** em `src/router`:
   - `/residentes` → `ResidentListView` (`meta: { requiresAuth: true, roles:
     ['admin', 'enfermeiro', 'cuidador'] }`)
   - `/residentes/novo` → `ResidentFormView` (`meta: { requiresAuth: true,
     roles: ['admin', 'enfermeiro'] }`)
   - `/residentes/:id/editar` → `ResidentFormView` (mesma restrição de papel)
5. **Item de menu**: adicionar "Residentes" ao menu de navegação do
   `AppLayout.vue`, visível apenas para `admin`, `enfermeiro` e `cuidador`
   (oculto para `familiar`).
6. **Testes Vitest**:
   - `ResidentListView`: renderiza a lista a partir de dados mockados da
     store; botão "Novo residente" não aparece para papel `cuidador`
   - `ResidentFormView`: submissão chama a action correta da store com o
     payload esperado; exibe erro de validação vindo da API mockada
   - `useResidentsStore`: actions atualizam o estado corretamente a partir
     de respostas mockadas da API

### Critérios de aceite

- [x] `npm run test` passa
- [x] `npm run lint` e `npm run build` passam sem erro
- [x] Fluxo manual: logar como `enfermeiro`, cadastrar residente, ver na
       lista, editar; logar como `cuidador`, ver a lista sem botões de ação;
       logar como `familiar`, não ver o item "Residentes" no menu
- [x] Nenhuma chamada de API sem tratamento de erro visível ao usuário

### O que NÃO fazer nesta tarefa

- Não implemente a ficha completa do residente (alergias, histórico,
  evoluções) — isso é TASK-108
- Não implemente filtro/busca avançada na listagem, apenas paginação
- Não crie nenhum componente ou tela de outro módulo (medicamentos, escalas,
  instituições/usuários)

### Entrega

Abra o trabalho como um único PR com o título `TASK-103: Resident list and
form screens`.

branch: `git checkout -b feature/TASK-103-resident-vue-screens`