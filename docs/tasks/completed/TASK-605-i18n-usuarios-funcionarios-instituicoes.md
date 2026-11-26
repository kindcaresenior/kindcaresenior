# TASK-605

## Contexto do Projeto

Quinta fase da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende da TASK-603 (padrão de módulo).

Pressupostos já resolvidos (não refaça, não questione):

- Catálogos com `common.*` (incl. `common.roles.*`, `common.fields.*`) e `errors.*`; namespaces dos módulos de residentes e medicações registrados nos dois idiomas.
- `roleLabelKey(role)` já substituiu `roleLabel()`; `common.roles.*` traduz os quatro roles.
- `shared/directives/mask.ts` já expõe `vMask` + `maskCpf` + `maskPhoneBR` (10 e 11 dígitos).
- Os 4 formulários (residente, funcionário, usuário, modal) já exibem erros 422 traduzidos pela TASK-602 — não reimplementar.
- `EmployeeFormView.vue` e os formulários de usuário **ainda** têm máscara de telefone montada à mão (regex que quebra telefone fixo de 10 dígitos).

## Objetivo

Migrar o texto de **Usuários, Funcionários e Instituições**, e no mesmo PR corrigir as máscaras de telefone manuais reaproveitando `v-mask`.

## Escopo

1. **`messages.ts` para `modules/users`, `modules/funcionarios` e `modules/facilities`** (um arquivo por módulo, sub-namespaces por tela), registrados em `catalogs/pt-BR/index.ts` **e** `catalogs/en/index.ts`.

2. **Vistas/componentes**:
   - `users/views/UserListView.vue`, `users/views/UserFormView.vue`, `users/components/UserFormModal.vue`
   - `funcionarios/views/EmployeeListView.vue`, `EmployeeFormView.vue`, `EmployeeDetailView.vue`, `funcionarios/domain.ts` (rótulos de status/cargo viram **mapas de chaves**)
   - `facilities/views/FacilityFormView.vue`, `FacilityListView.vue`, `FacilityDetailView.vue`
   - Rótulos de role, status e turno passam a vir do catálogo

3. **`home/utils.ts` → `ROLE_LABELS`**: este arquivo só será migrado na TASK-606, mas o **mapa duplicado** de roles sai agora — passa a usar `roleLabelKey()` para não haver duas listas de roles divergindo.

4. **Máscaras (mesmo PR)**:
   - `EmployeeFormView.vue`: trocar a máscara manual de telefone por `v-mask="maskPhoneBR"`; telefone fixo (10 dígitos) deve sair como `(11) 1234-5678`
   - `UserFormView.vue` e `UserFormModal.vue`: idem
   - `FacilityFormView.vue`: telefone e CNPJ com diretiva; adicionar `maxlength` no CPF, que hoje é aceito sem limite no input
   - Preservar o payload enviado à API (dígitos vs. formatado) exatamente como está

5. **Datas**: `EmployeeDetailView`, listas e fichas usam `d()`/`formatDate(value, locale)` com o idioma ativo.

6. **Testes**: ajustar asserções; adicionar casos de telefone de 10 e 11 dígitos (a máscara manual que quebrava hoje não tem teste — esse é o ponto).

## Critérios de Aceite

- [x] Nenhum literal de texto visível em `modules/users`, `modules/funcionarios`, `modules/facilities`
- [x] Telefone com 10 dígitos sai como `(11) 1234-5678` e com 11 como `(11) 91234-5678`, em users, funcionários e instituição
- [x] Só existe uma lista de roles no frontend
- [x] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam

## O que NÃO fazer nesta tarefa

- Não mexer em `modules/residentes`, `modules/medications`, `modules/home` (a `ROLE_LABELS` sai, o resto do `home/utils.ts` fica para a TASK-606)
- Não alterar validação de backend (`max:20` do telefone) nem os FormRequests
- Não enviar telefone formatado à API se hoje se envia cru — só a exibição muda
- Não mexer em RBAC/policies/permissões; `meta.roles` continua sendo o valor em inglês da API
- Não redesenhar formulários

## Entrega

PR com o título `TASK-605: i18n de Usuários/Funcionários/Instituições + máscaras via v-mask`.

branch: `feat/i18n`

## Resultado da execução

### O que foi feito

**Catálogos** (um por módulo, `ptBR` como fonte do tipo e `en` espelhado):

- `modules/users/messages.ts` — `list`, `form`, `status`, `confirm`, `messages`, `access`
- `modules/funcionarios/messages.ts` — `list`, `form`, `detail`, `status`, `wingType`, `wingModal`, `messages`, `access`
- `modules/facilities/messages.ts` — `list`, `form`, `status`, `messages`

Namespaces `users`, `employees` e `facilities` registrados em
`i18n/catalogs/pt-BR/index.ts` e `i18n/catalogs/en/index.ts`.

**Textos migrados**

- `users`: `UserListView.vue`, `UserFormView.vue`, `UserFormModal.vue` — inclusive
  toasts, validação local, `aria-label` interpolados (`Editar {name}`) e resumo de
  paginação (`{start}`/`{end}`/`{total}`).
- `funcionarios`: `EmployeeListView.vue`, `EmployeeFormView.vue`,
  `EmployeeDetailView.vue`.
- `facilities`: `FacilityListView.vue`, `FacilityFormView.vue`.

**Domain como mapa de chaves** (`funcionarios/domain.ts`)

- `employeeStatusLabel()` (label fixo "Ativo"/"Inativo") → `employeeStatusLabelKey()`
- novo `wingTypeLabelKey()` para `Ala`/`Posto de Atendimento`
- `employeeDateLabel()` (formatava `dd/mm/aaaa` em código puro) foi removido: a data
  agora é formatada na view com `d(parseDate(value))`, respeitando o locale ativo
- `employeeCpfLabel()` e as classes de badge/dot continuam no domain — são
  apresentação pura (CSS), não texto traduzido

**Role único**

- `home/utils.ts`: `ROLE_LABELS` (4 roles duplicados) e `formatUserRole()` saíram;
  agora há `userRoleLabelKey()`, que delega para `roleLabelKey()` (`common.roles.*`).
- `Home.vue` e `HistoryView.vue` traduzem a chave com queda para o valor cru da API.
  O resto de `home/utils.ts` fica para a TASK-606.

**Máscaras via `v-mask`**

- `EmployeeFormView.vue`: saíram `maskCpf()`, `maskPhone()` e os computed
  `cpfModel`/`phoneModel`; CPF e telefone usam `v-mask` via novos props do
  `AppTextField` (`mask`/`maxlength`).
- `UserFormView.vue` e `UserFormModal.vue`: `formatPhone()` (a regex que só
  sabia de 11 dígitos) saiu; ambos usam `v-mask="maskPhoneBR"`.
- `FacilityFormView.vue`: telefone e CNPJ com `v-mask` (novo `maskCnpj` em
  `shared/directives/mask.ts`).
- `shared/directives/mask.ts`: `vMask` agora aceita binding `undefined` (campo sem
  máscara não pode criar uma instância IMask vazia) e exporta `maskCnpj`.
- `AppTextField` (input compartilhado): novos props `mask` e `maxlength`.

**Payload à API inalterado**: a diretiva formata o input e mantém dígitos crus no
model — é o mesmo contrato já usado por `ResidentFormView.vue`. Havia medido o
payload antes da troca (dígitos crus) e há teste-fixação para os três formulários,
inclusive telefone de 10 dígitos, que a máscara manual antiga não cobria.

### Desvios do escopo original (decisões)

1. **`FacilityDetailView.vue` não existe.** O módulo `facilities` tem só
   `FacilityListView.vue` e `FacilityFormView.vue`, e o router não tem rota de
   detalhe (`/instituicoes`, `/instituicoes/nova`, `/instituicoes/:id/editar`).
   Nada a migrar — nenhuma view foi criada, porque o escopo é i18n, não nova tela.
2. **`maxlength` do CPF foi aplicado em `EmployeeFormView.vue`, não em
   `FacilityFormView.vue`.** O formulário de instituição não tem campo CPF (o
   campo é o CNPJ, que recebeu `maxlength="18"`); o CPF sem limite estava no
   formulário de funcionário, que recebeu `maxlength="14"`.
3. **"Rótulos de turno"**: nenhum dos três módulos do escopo tem campo de turno
   (turno vive em `common.fields` e no módulo `nursing-notes`, fora do escopo).
4. **`shared/directives/mask.ts` e `AppTextField`**, antes fora do escopo, foram
   tocados de forma aditiva: `maskCnpj`, binding `undefined` e os props `mask`/
   `maxlength`. Sem isso não haveria como atender "CNPJ com diretiva" nem
   "maxlength no CPF" sem duplicar markup e classes.

### Testes adicionados

- `facilities/__tests__/i18nKeys.test.ts`, `users/__tests__/i18nKeys.test.ts`,
  `funcionarios/__tests__/i18nKeys.test.ts` — guarda de regressão: varrem o fonte
  do módulo e exigem que **toda chave estática citada exista em pt-BR e en**, além
  dos enums conhecidos das chaves dinâmicas (status e tipo de ala). Seguem o
  padrão da TASK-603, com o filtro de arquivos de teste corrigido para
  extensão (`.test.ts`/`.spec.ts`), já que `import.meta.glob` devolve o caminho
  relativo ao chamador e o filtro antigo por `__tests__/` não pegava nada.
- `facilities/__tests__/localeSwitch.test.ts`, `users/...`, `funcionarios/...` —
  troca de locale repinta a listagem **sem remount**, e enum fora do catálogo
  mostra o valor cru em vez da chave.
- `facilities/__tests__/FacilityFormView.test.ts`,
  `users/__tests__/userPhoneMask.test.ts`,
  `funcionarios/__tests__/employeeMasks.spec.ts` — telefone de 10 e 11 dígitos,
  CNPJ, CPF com `maxlength` e payload com dígitos crus.

### Verificação

- `npm run test` → **535 passed** em 62 arquivos (era 507/53)
- `npx vue-tsc -b --noEmit` → limpo
- `npm run lint` → limpo
- `npm run build` → ok