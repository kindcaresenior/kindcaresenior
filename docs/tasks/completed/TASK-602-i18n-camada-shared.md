# TASK-602

## Contexto do Projeto

Segunda das 7 fases da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende da **TASK-601**: a infraestrutura (`web/src/i18n/`, `useLocale()`, `installI18n`) e os catálogos `common` já existem.

Pressupostos já resolvidos (não refaça, não questione):

- A API é **English-only**: mensagens de validação (422) são templates do Laravel em inglês (`"The cpf format is invalid."`) e mensagens de topo/negócio são textos fixos também em inglês.
- `shared/errors.ts` tem hoje `localizeApiMessage`/`extractApiError` devolvendo **PT-BR literal**, usados por ~45 call sites em stores Pinia (onde `t()` não existe).
- `usePermission.roleLabel(role)` devolve rótulo PT-BR e é usado em 11 lugares (shell, usuários, funcionários).
- `shared/utils.formatDate()` usa `Intl.DateTimeFormat("pt-BR")` fixo.
- `web/src/i18n/index.ts` expõe `useLocale()` com `t`.

## Contexto de Produto

Bug reportado: os formulários de residente, funcionário, usuário e modal de usuário jogavam `response.data.errors` **cru** na tela. Com a API em inglês, o usuário lia `The cpf field format is invalid.` embaixo do campo CPF. Esta fase mata esse vazamento e prepara a camada compartilhada para as fases de módulo.

## Objetivo

Transformar `shared/errors.ts` em um motor de tradução **puro** (catálogo em vez de literal PT-BR), converter `roleLabel` em mapa de chaves, e fazer `formatDate` respeitar o idioma ativo.

## Escopo

1. **Catálogos**: `catalogs/{pt-BR,en}/errors.ts` com dois namespaces:
   - `errors.api.*` — mensagens de texto fixo (exceções do framework, mensagens customizadas dos FormRequests, mensagens de negócio dos controllers). Montar **a partir do código real da API**, não de memória.
   - `errors.validation.*` — frases dos templates do Laravel, interpoladas com `{field}` e com os parâmetros que a API já interpolou (`max`, `min`, `date`, `format`, `size`, `values`).
   - `common.fields.*` — rótulo de cada campo que a API aceita; **a chave é o snake_case exato do campo**, sem mapa de conversão.

2. **`shared/errors.ts`** — motor puro, sem importar o singleton do vue-i18n (o tradutor chega por parâmetro):
   - `Translator` = `{ t, te }`
   - `translateValidationMessage(translator, field, message)`: casa a mensagem com a **forma** do template do Laravel (regex por regra, da mais específica para a mais genérica) e devolve a frase localizada; mensagem desconhecida vira `errors.validation.invalid` e dispara `console.warn` **apenas em dev**; campo fora do catálogo cai no texto que o próprio Laravel interpolou, nunca no caminho da chave.
   - `translateApiMessage(translator, message)` e `extractApiErrorLocalized(translator, err, fallbackKey)`.
   - Manter `localizeApiMessage`/`extractApiError` (PT-BR literal) marcadas como **deprecated**, com comentário explicando que os stores Pinia migram na TASK-606.

3. **`src/i18n/index.ts`**: expor `useTranslator()` (devolve `{ t, te }`) para as chamadas acima, e incluir `te`, `d`, `n` em `useLocale()`.

4. **`usePermission.roleLabel(role)` → `roleLabelKey(role)`**: devolve a chave `common.roles.<role>`; role fora de `AVAILABLE_ROLES` devolve o próprio valor da API (para o `t()` mostrar como está, sem virar caminho de chave). Atualizar os 11 call sites para `t(roleLabelKey(role))`.

5. **Os 4 pontos de erro 422** passam a usar o motor:
   - `residentes/views/ResidentFormView.vue` (erro agregado no topo)
   - `funcionarios/views/EmployeeFormView.vue`, `users/views/UserFormView.vue`, `users/components/UserFormModal.vue` (erro por campo)

6. **`shared/utils.formatDate(value, locale = DEFAULT_LOCALE)`** e o call site em `funcionarios/views/EmployeeDetailView.vue` passa o `locale` do `useLocale()`.

7. **Testes**: `shared/__tests__/errors.test.ts` (motor puro com tradutor stub: CPF/regex, required com rótulo do catálogo, parâmetros `max`/`min`/`date`/`values`, mensagem desconhecida nunca vaza inglês) e `shared/__tests__/utils.test.ts`. Atualizar os testes existentes dos formulários que afirmavam o texto **cru** e adicionar regressão do CPF.

## Critérios de Aceite

- [x] Nenhum erro 422 em inglês nas 4 telas: `The cpf format is invalid.` aparece como `O campo CPF tem formato inválido.`
- [x] Toda mensagem da API que a tela exibe passa pelo catálogo; mensagem desconhecida nunca vaza inglês
- [x] `roleLabel` não existe mais; rótulos de role trocam de idioma junto com o shell
- [x] `formatDate` respeita o idioma ativo, e datas puras (`2026-10-01`) não voltam um dia no fuso local
- [x] Paridade de chaves pt-BR/en continua verde
- [ ] `npm run test`, `npm run lint` e `npm run build` passam — `lint` e `build` passam; `npm run test` fica verde exceto pelas **9 falhas pré-existentes** de `MobileNav.test.ts` (spec obsoleto após a remoção do hamburger em `898a44f`, anterior a esta fase). Detalhe em TASK-601.

## O que NÃO fazer nesta tarefa

- Não migrar as views dos módulos (só os blocos de erro) — TASK-603 a TASK-605
- Não converter os ~45 call sites de `extractApiError` nos stores Pinia — TASK-606
- Não mexer em `api/`: as mensagens em português dos controllers de foto são bug de conformidade separado (TASK-607)
- Não adicionar dependência nova (nada de `unplugin-vue-i18n` aqui)
- Não remover `errors.ts` legado nem quebrar quem ainda o usa

## Entrega

PR com o título `TASK-602: camada shared de i18n (erros da API, roles, datas)`.

branch: `feat/i18n`