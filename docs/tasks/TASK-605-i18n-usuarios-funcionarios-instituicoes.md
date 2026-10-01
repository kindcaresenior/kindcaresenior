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

- [ ] Nenhum literal de texto visível em `modules/users`, `modules/funcionarios`, `modules/facilities`
- [ ] Telefone com 10 dígitos sai como `(11) 1234-5678` e com 11 como `(11) 91234-5678`, em users, funcionários e instituição
- [ ] Só existe uma lista de roles no frontend
- [ ] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam

## O que NÃO fazer nesta tarefa

- Não mexer em `modules/residentes`, `modules/medications`, `modules/home` (a `ROLE_LABELS` sai, o resto do `home/utils.ts` fica para a TASK-606)
- Não alterar validação de backend (`max:20` do telefone) nem os FormRequests
- Não enviar telefone formatado à API se hoje se envia cru — só a exibição muda
- Não mexer em RBAC/policies/permissões; `meta.roles` continua sendo o valor em inglês da API
- Não redesenhar formulários

## Entrega

PR com o título `TASK-605: i18n de Usuários/Funcionários/Instituições + máscaras via v-mask`.

branch: `feat/i18n`