# TASK-108

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router, em `web/`
- **Testes**: Vitest
- **Padrão de código**: Composition API + `<script setup>`

Pressupostos já resolvidos (não refaça, não questione):
- Tela de listagem/cadastro de residente já existe (TASK-103), incluindo
  `useResidentsStore` e rota `/residentes/:id/editar`.
- APIs de `Allergy` (TASK-104), `HealthRecord` (TASK-105) e `NursingNote`
  (TASK-106) já existem, todas aninhadas em `/api/residents/{resident}/...`.
- `usePermission` já existe (TASK-006).

## Tarefa: TASK-108 — Tela Vue: ficha do residente (alergias, histórico, evoluções)

### Objetivo

Consolidar em uma única tela — a "ficha do residente" — a visualização e
edição de alergias, histórico de saúde e evoluções de enfermagem. Esta é a
tela que enfermeiros e cuidadores vão usar no dia a dia.

### Escopo

1. **Novos módulos**, seguindo o mesmo padrão de `src/modules/residentes/`:
   - `src/modules/allergies/`: `api.ts`, `store.ts`
   - `src/modules/health-records/`: `api.ts`, `store.ts`
   - `src/modules/nursing-notes/`: `api.ts`, `store.ts`
   Cada `api.ts` chama os endpoints aninhados correspondentes
   (`/api/residents/{id}/allergies`, etc.) via `shared/http.ts`.
2. **`views/ResidentDetailView.vue`** (novo, em
   `src/modules/residentes/views/`), acessível pela rota `/residentes/:id`
   (distinta de `/residentes/:id/editar`, que continua sendo só o formulário
   de dados cadastrais da TASK-103):
   - Cabeçalho com os dados básicos do residente (nome, quarto, status)
   - Três seções/abas: **Alergias**, **Histórico de Saúde**, **Evoluções de
     Enfermagem**
   - **Aba Alergias**: lista as alergias do residente com severidade; botão
     "Adicionar alergia" (select de alergia do catálogo + severidade +
     observação) visível para `admin`/`enfermeiro`; botão de remover visível
     para os mesmos papéis; `cuidador` vê a lista sem ações
   - **Aba Histórico de Saúde**: lista de `HealthRecord` (condição, status,
     data de diagnóstico); formulário de novo registro e edição visível
     apenas para `admin`/`enfermeiro`; `cuidador` só visualiza
   - **Aba Evoluções de Enfermagem**: lista de `NursingNote` ordenada da
     mais recente para a mais antiga (turno, autor, texto, data/hora);
     formulário de nova evolução visível para `admin`, `enfermeiro` **e**
     `cuidador` (os três podem criar); botão de editar/excluir uma evolução
     existente visível **apenas** para `admin`/`enfermeiro` (refletindo
     exatamente a regra de permissão implementada no backend em TASK-106 —
     não flexibilize isso na UI)
   - Cada seção trata seu próprio estado de loading/erro de forma
     independente (uma falha ao carregar histórico de saúde não deve
     impedir a exibição das alergias, por exemplo)
3. **Link de navegação**: na `ResidentListView` (TASK-103), o nome do
   residente na tabela passa a ser um link para `/residentes/:id` (a nova
   ficha), em vez de ir direto para a edição de dados cadastrais.
4. **Rota** em `src/router`: `/residentes/:id` → `ResidentDetailView`,
   `meta: { requiresAuth: true, roles: ['admin', 'enfermeiro', 'cuidador'] }`.
5. **Testes Vitest**:
   - `ResidentDetailView`: renderiza as três seções a partir de dados
     mockados das três stores
   - Botão "Adicionar alergia" e formulário de histórico de saúde não
     aparecem para papel `cuidador`
   - Formulário de nova evolução de enfermagem aparece para `cuidador`, mas
     botão de editar/excluir evolução existente **não** aparece para esse
     papel — este é o ponto de teste mais importante desta tarefa, cubra
     explicitamente
   - Cada store (`allergies`, `health-records`, `nursing-notes`): actions
     atualizam o estado corretamente a partir de respostas mockadas

### Critérios de aceite

- [x] `npm run test` passa, incluindo o teste explícito da diferença de
      permissão de `cuidador` na aba de evoluções
- [x] `npm run lint` e `npm run build` passam sem erro
- [x] Fluxo manual: logar como `enfermeiro`, abrir a ficha de um residente,
      adicionar uma alergia, adicionar um registro de histórico, adicionar
      uma evolução, editar a evolução; logar como `cuidador`, abrir a mesma
      ficha, adicionar uma evolução, confirmar que não há botão de
      editar/excluir nem nas evoluções nem nas outras duas seções

### O que NÃO fazer nesta tarefa

- Não implemente nenhuma tela de outro módulo (medicamentos, escalas,
  instituições/usuários, portal familiar)
- Não permita, na UI, que `cuidador` edite ou exclua uma evolução — mesmo
  que pareça mais conveniente, isso contradiz a regra definida e testada no
  backend (TASK-106)
- Não crie uma tela de consulta de auditoria (isso é Fase 5, TASK-501)

### Entrega

Abra o trabalho como um único PR com o título `TASK-108: Resident detail
view (allergies, health records, nursing notes)`.

branch: `git checkout -b feature/TASK-108-resident-detail-view`