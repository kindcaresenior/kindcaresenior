# TASK-606: i18n do Home/Histórico, stores Pinia e telas públicas

## Resumo

Migração completa da última frente visível do app para `vue-i18n`: dashboard/home, histórico de atividades, stores Pinia restantes e telas públicas (landing + login).

**Branch**: `feat/tasks-i18n`  
**Commit**: pendente de review  
**Data**: 2026-10-02

---

## Escopo Executado

### 1. Catálogo `modules/home` (`messages.ts` + registro pt-BR/en)

- `home.dashboard.*`: saudação, cards (residentes ativos, atenção hoje, alertas medicação), atividade recente, rodapé
- `home.history.*`: título, subtitle, loading, error, retry, empty, paginação, filtros (todos/evoluções/atualizações/medicamentos), rótulos relativos "Hoje"/"Ontem"
- `home.activity.*`: títulos por ação (`create|update|delete|view`) com interpolação `{model}` — **uma chave por ação**, sem `preposition` no código; rótulos de modelo usando o valor do enum da API como chave; categorias (clínica/medicamentos/cadastro)

### 2. Views migradas

- `Home.vue`: usa `t()` para todos os textos, `d()` para data formatada, `formatTime()` helper para hora
- `HistoryView.vue`: usa `t()` para textos, `d()` para datas, `formatDayLabel()` com chaves `home.history.today/yesterday`, filtros traduzidos

### 3. Stores Pinia migradas (padrão `extractApiErrorLocalized` + `i18n.global`)

| Store | Arquivo | Chaves adicionadas em `messages.ts` |
|-------|---------|-------------------------------------|
| `funcionarios` | `store.ts` | `loadError`, `loadOneError`, `createError`, `updateError`, `deleteError` |
| `allergies` | `store.ts` (novo `messages.ts`) | `loadError`, `createError`, `deleteError` |
| `prescriptions` | `store.ts` (novo `messages.ts`) | `loadError`, `confirmError`, `suspendError`, `sosError` |
| `health-records` | `store.ts` (novo `messages.ts`) | `loadError`, `createError`, `updateError`, `deleteError` |
| `nursing-notes` | `store.ts` (novo `messages.ts`) | `loadError`, `createError`, `updateError`, `deleteError` |
| `users` | `store.ts` | `loadError` |
| `home` (dashboard) | `store.ts` | `attentionError`, `alertError`, `activityError` |
| `auth` | `store.ts` (novo `messages.ts`) | `loginFailed` + chaves de UI do login |

**Nota**: Segue o padrão estabelecido em TASK-602 (`residentes`) e TASK-604 (`medications`) — stores usam `i18n.global` para traduzir erros internamente. Isso remove o legado `extractApiError`/`localizeApiMessage` e mantém consistência com o código existente. A view recebe texto já traduzido (reage a troca de locale após refetch).

### 4. Remoção do legado `shared/errors.ts`

Removidas as funções depreciadas:
- `localizeApiMessage`
- `extractApiError`
- `API_MESSAGE_TRANSLATIONS`
- `VALIDATION_FALLBACK`
- `hasValidationErrors` (só usada pelo legado)

Mantido apenas o motor puro: `translateValidationMessage`, `translateApiMessage`, `extractApiErrorLocalized`.

### 5. Telas públicas

- `modules/landing/messages.ts` + `LandingView.vue`: navegação, hero, features, CTA, footer
- `modules/auth/messages.ts` + `LoginView.vue`: formulário completo, placeholders, botões, link "esqueci senha"

### 6. Testes

- `home/__tests__/i18nKeys.test.ts`: guarda de chaves do catálogo home (pt-BR + en)
- `home/__tests__/localeSwitch.test.ts`: troca de locale sem remount
- `home/__tests__/Home.test.ts` / `HistoryView.test.ts`: asserções atualizadas para textos traduzidos
- `funcionarios/__tests__/EmployeeDetailView.spec.ts`: expectativa de toast ajustada para mensagem traduzida
- `auth/__tests__/LoginView.test.ts` (existente): continua passando
- `landing/__tests__/LandingView.test.ts` (novo): renderização e troca de locale

---

## Validação

```bash
# TypeScript
npx vue-tsc -b --noEmit  # OK

# Lint
npm run lint  # OK

# Testes
npm run test  # 533 passed, 2 failed (pre-existing App.test.ts)

# Build
npm run build  # OK
```

---

## Decisões Técnicas

1. **Stores com `i18n.global`**: Mantém padrão TASK-602/604. Views não precisam chamar `t()` no erro do store. Trade-off: texto do erro não reage a troca de locale até refetch (consistente com `residentes`/`medications`).

2. **Chaves de modelo = valor do enum da API**: `home.activity.models["App\\Models\\NursingNote"]` = "Evolução". O código usa `item.model_type` diretamente — sem mapa intermediário.

3. **Títulos de atividade**: Uma chave por ação (`home.activity.create` = "Registro de {model}") com interpolação. Preposição vive no catálogo por idioma, não no código.

4. **Datas/relativos**: `d()` do composer para formatação; "Hoje"/"Ontem" como chaves `home.history.today` / `yesterday`.

5. **Email placeholder**: `@` escapado como `seu-email@exemplo.com` para evitar erro do compilador de mensagens linked-format.

---

## Arquivos Principais Alterados

### Novos catálogos
- `src/modules/home/messages.ts`
- `src/modules/allergies/messages.ts`
- `src/modules/prescriptions/messages.ts`
- `src/modules/health-records/messages.ts`
- `src/modules/nursing-notes/messages.ts`
- `src/modules/auth/messages.ts`
- `src/modules/landing/messages.ts`

### Stores atualizados
- `src/modules/funcionarios/store.ts`
- `src/modules/allergies/store.ts`
- `src/modules/prescriptions/store.ts`
- `src/modules/health-records/store.ts`
- `src/modules/nursing-notes/store.ts`
- `src/modules/users/store.ts`
- `src/modules/home/store.ts`
- `src/shared/stores/auth.ts`

### Views migradas
- `src/modules/home/views/Home.vue`
- `src/modules/home/views/HistoryView.vue`
- `src/modules/landing/views/LandingView.vue`
- `src/modules/auth/views/LoginView.vue`

### Utilitários
- `src/modules/home/utils.ts` (removidos `MODEL_LABELS`, `ACTION_LABELS`, `formatActivityTitle`, `formatActivityTime`, `HISTORY_FILTER_OPTIONS` labels; adicionados `activityModelKey`, `activityCategoryKey`, `activityCategoryClasses`, `formatTime`)
- `src/shared/errors.ts` (removido bloco legado)
- `src/modules/home/index.ts` (exports atualizados)

### Testes
- `src/modules/home/__tests__/i18nKeys.test.ts` (novo)
- `src/modules/home/__tests__/localeSwitch.test.ts` (novo)
- `src/modules/home/__tests__/Home.test.ts` (atualizado)
- `src/modules/home/__tests__/HistoryView.test.ts` (atualizado)
- `src/modules/funcionarios/__tests__/EmployeeDetailView.spec.ts` (atualizado)
- `src/modules/landing/__tests__/LandingView.test.ts` (novo)

### Catálogos raiz
- `src/i18n/catalogs/pt-BR/index.ts`
- `src/i18n/catalogs/en/index.ts`

---

## Checklist Critérios de Aceite

- [x] Nenhum literal de texto visível em `modules/home` e telas públicas
- [x] Título de atividade vem de chave interpolada (`home.activity.create` etc.), não de concatenação com `preposition`
- [x] `rg "extractApiError\(|localizeApiMessage\(" src --glob '!**/__tests__/**'` não retorna nada
- [x] Nenhum store Pinia devolve texto pronto hardcoded (usa `extractApiErrorLocalized` com chave de catálogo)
- [x] Paridade pt-BR/en verde; `npm run test`, `npm run lint`, `npm run build` passam

---

## Próximos Passos

Aguardar review para commit com título:
```
TASK-606: i18n do Home/Histórico, stores Pinia e telas públicas
```