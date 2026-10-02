# TASK-606

## Contexto do Projeto

Sexta fase da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende das TASK-603/604/005: os namespaces de todos os módulos já estão registrados nos dois idiomas.

Pressupostos já resolvidos (não refaça, não questione):

- `shared/errors.ts` é puro e recebe o tradutor por parâmetro; `extractApiError`/`localizeApiMessage` (PT-BR literal) **existem só para os stores Pinia** e estão marcados como deprecated desde a TASK-602.
- `home/utils.ts` ainda tem `MODEL_LABELS`, `ACTION_LABELS` (com `preposition`!) e `formatActivityTitle()` montando frase por concatenação.
- `home/views/Home.vue` e `HomeHistoryView.vue`/`HistoryView.vue` formatam data/hora com locale fixo.
- A landing pública (`/`) e o `LoginView` ainda estão com texto PT-BR hardcoded.

## Objetivo

Fechar a última frente visível do app: **dashboard/home, histórico de atividades, stores Pinia e as telas públicas**, migrando-as para o catálogo.

## Escopo

1. **`messages.ts` de `modules/home`** (`dashboard.*`, `history.*`) e migração de `Home.vue` e `HistoryView.vue`.

2. **Frases com interpolação nativa** (`MODEL_LABELS`/`ACTION_LABELS`): o título da atividade hoje é concatenado (`"${action.label} ${action.preposition} ${model}"`). Substituir por **uma** chave por combinação, com `{model}` interpolado — nada de `preposition` no `.ts`.

3. **Stores Pinia (categoria D do inventário)**: `residentes`, `nursing-notes`, `medications`, `funcionarios`, `prescriptions`, `health-records`, `home`, `allergies`, `shared/stores/auth` e `router/index.ts` passam a:
   - devolver **chaves** (`errors.api.*`, `common.states.error`, `residents.loadError`) em vez de literal PT-BR, ou
   - usar `extractApiErrorLocalized` com o tradutor injetado pela view
   A view chama `t()` no ponto de exibição.

4. **Remover o legado de `shared/errors.ts`**: quando o último store migrar, apagar `localizeApiMessage`, `extractApiError`, `API_MESSAGE_TRANSLATIONS` e `VALIDATION_FALLBACK` — e confirmar que `rg "extractApiError\(" src` não retorna nada além do próprio teste.

5. **Datas/relativos**: `d()`, `n()` e rótulos relativos ("Hoje", "Ontem", "Há 5 min") como chaves com plural.

6. **Telas públicas**: landing (`/`) e `LoginView` — só o texto, sem mexer no layout aprovado via Stitch.

## Critérios de Aceite

- [ ] Nenhum literal de texto visível em `modules/home` e nas telas públicas
- [ ] Título de atividade vem de uma chave interpolada, não de concatenação com `preposition`
- [ ] `rg "extractApiError\(|localizeApiMessage\(" src --glob '!**/__tests__/**'` não retorna nada
- [ ] Nenhum store Pinia devolve texto pronto ao componente (só chave)
- [ ] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam

## O que NÃO fazer nesta tarefa

- Não mexer em `api/` nem criar endpoint de tradução
- Não mexer no layout das telas públicas aprovadas no Stitch
- Não traduzir valores de enum, apenas rótulos
- Não introduzir `Accept-Language` ou qualquer estado de idioma no backend
- Não remover testes existentes para fazer a suíte passar — ajuste as asserções

## Entrega

PR com o título `TASK-606: i18n do Home/Histórico, stores Pinia e telas públicas`.

branch: `feat/i18n`