# TASK-600 — i18n no frontend (vue-i18n): estudo e plano

> Documento guarda-chuva. A execução foi quebrada em tasks por fase:
> **TASK-601** (bootstrap + shell), **TASK-602** (camada shared),
> **TASK-603** (residentes, ✅ feita), **TASK-604** (medicações), **TASK-605**
> (usuários/funcionários/instituições), **TASK-606** (home/histórico) e
> **TASK-607** (fechamento + guardrails). Este arquivo é o porquê de cada uma.

> **Status:** **Concluída (Fases 1–7)** — todo o frontend está migrado
> para i18n com paridade pt-BR/en verificada por teste. O frontend não tem
> literais de texto visível fora dos catálogos.
> **Escopo inicial:** instalar `vue-i18n` e estudar o caminho. O estudo virou
> este documento; a Fase 1 já está no código.

---

## 1. Objetivo

Deixar o frontend `web/` pronto para que **trocar de idioma seja uma mudança de
arquivo de mensagens**, e não uma caça a strings hardcoded em 45 componentes.

Ao final das fases propuestas, deve ser possível:

1. Adicionar `es`, `en` ou qualquer outro idioma criando **um arquivo de
   mensagens** + uma linha no seletor de idioma.
2. Trocar o idioma em runtime (sem rebuild) com persistência em `localStorage`.
3. O backend **continuar English-only** (regra do `AGENTS.md`) — nenhuma mudança
   de API, nenhum header `Accept-Language`, nenhum valor de enum traduzido.

---

## 2. Situação atual (medida)

| Métrica | Valor |
|---|---|
| Dependência | `vue-i18n@^11.4.12` (Vue `3.5.40` — compatível) |
| Uso no código | **0** — nenhum `useI18n`, `$t`, `$i18n`, `createI18n` |
| Componentes `.vue` | 45 |
| Arquivos de teste | 36 (28 usam `@vue/test-utils`) |
| Strings PT-BR em `.vue` | ~262 ocorrências (heurística por acento/palavra) |
| Strings PT-BR em `.ts` | ~53 ocorrências em 16 arquivos |
| Formatação de data/hora com `"pt-BR"` fixo | **13 chamadas em 10 arquivos** |
| Dicionários de label manuais | 13 `Record<string, string>` / `Record<string, {...}>` |
| Mensagens de erro da API traduzidas | 5 de ~25 (dicionário em `shared/errors.ts`) |
| Testes com assert em texto PT-BR | 10 asserts (risco baixo, ver §7) |

Hoje a "localização" existe em três formas isoladas, sem padrão único:

- literais PT-BR escritos direto no template;
- dicionários `Record<string, string>` por módulo (`home/utils.ts`,
  `medications/constants.ts`, `usePermission.ts`, `AppTopbar.vue`…);
- um dicionário de mensagens de API em `shared/errors.ts`.

---

## 3. Inventário dos pontos de tradução

### 3.1 Categoria A — Dicionários de domínio (baixo risco, alto ganho)

| Arquivo:linha | Mapa | Observação |
|---|---|---|
| `web/src/shared/composables/usePermission.ts:11` | `roleLabel()` | rótulos de role (`admin`→"Administrador") |
| `web/src/shared/errors.ts:9` | `API_MESSAGE_TRANSLATIONS` | 5 mensagens; fallback hoje é pass-through |
| `web/src/modules/home/utils.ts:3` | `MODEL_LABELS` | 10 `model_type` da API |
| `web/src/modules/home/utils.ts:16` | `ACTION_LABELS` | `{ label, preposition }` — monta frase |
| `web/src/modules/home/utils.ts:23` | `ROLE_LABELS` | duplicata de `usePermission` |
| `web/src/modules/medications/constants.ts:22` | `MEDICATION_FORM_LABELS` |Via `medicationFormLabel()` |
| `web/src/modules/medications/constants.ts:96` | `ADMINISTRATION_ROUTE_LABELS` | via `routeLabel()` |
| `web/src/modules/medications/views/MedicationPharmacyView.vue:171` | `STOCK_UNIT_SHORT` | |
| `web/src/modules/medications/views/MedicationPharmacyView.vue:238` | `LOCATION_META` | **mistura tradutível (`label`) com não-tradutível (`icon`)** |
| `web/src/modules/residentes/components/ResidentCard.vue:86` | mapa de status | |
| `web/src/components/AppTopbar.vue:16` | `breadcrumbMap` | crumbs fixos por rota |

### 3.2 Categoria B — Data/hora com locale fixo (13 chamadas / 10 arquivos)

`shared/utils/index.ts:5`, `home/utils.ts:45`, `home/views/Home.vue:24`,
`home/views/HistoryView.vue:43`, `residentes/mappers/resident.mapper.ts:62`,
`residentes/views/sections/OverviewSection.vue:71,76`,
`HealthRecordsSection.vue:134`, `NursingNotesSection.vue:99,104`,
`ResidentMedicationsSection.vue:824,909`, `medications/domain/stock.ts:49`.

Além disso há rótulos relativos montados à mão: **"Hoje"**, **"Ontem"**,
`formatActivityTime()` etc.

### 3.3 Categoria C — Volume de template (a parte cara)

Maiores concentrations por arquivo (heurística):

`funcionarios/views/EmployeeFormView.vue:48`, `residentes/views/sections/HealthRecordsSection.vue:26`,
`users/views/UserFormView.vue:22`, `users/views/UserListView.vue:18`,
`residentes/views/ResidentFormView.vue:16`, `medications/views/MedicationPharmacyView.vue:15`,
`residentes/views/sections/NursingNotesSection.vue:12`, `medications/views/MedicationEditView.vue:12`,
`residentes/views/sections/ResidentMedicationsSection.vue:11`,
`funcionarios/views/EmployeeListView.vue:11`, `components/AppTopbar.vue:11`,
`users/components/UserFormModal.vue:10`, `medications/views/ScheduleEditView.vue:10`, …

### 3.4 Categoria D — Mensagens de erro/toast em `.ts`

16 arquivos com texto PT-BR (todos os `store.ts` do projeto):

`residentes/store.ts` (6), `nursing-notes/store.ts` (5), `medications/store.ts` (5),
`funcionarios/store.ts` (5), `shared/stores/auth.ts` (4), `prescriptions/store.ts` (4),
`health-records/store.ts` (4), `home/store.ts` (3), `allergies/store.ts` (3),
`router/index.ts` (1).

Hoje são literais passados como `fallback` para `extractApiError()` — o que é
**bom**: basta trocar o literal por `t('...')` na action/view.

### 3.5 Categoria E — Erros de validação da API (o bug reportado)

Quatro telas leem `response.data.errors` **cru**, sem passar pelo tradutor:

| Arquivo:linha | Comportamento | Texto visível hoje |
|---|---|---|
| `residentes/views/ResidentFormView.vue:502` | `join(", ")` de todas as mensagens | `The cpf field format is invalid.` |
| `funcionarios/views/EmployeeFormView.vue:498` | `fieldErrors[key] = messages[0]` | por campo, inglês |
| `users/views/UserFormView.vue:275` | idem | por campo, inglês |
| `users/components/UserFormModal.vue:149` | idem | por campo, inglês |

Não existe tradução para a família Laravel (`The <field> field … must be a string`,
`format is invalid`, `has already been taken`, `is invalid`, …).

### 3.6 Achado lateral (bug de conformidade)

`api/app/Http/Controllers/*` respondem `'Foto atualizada com sucesso.'` /
`'Foto removida com sucesso.'` (e equivalentes em User/Employee) — **português em
código de API**, violando a regra "English-only in `api/`" do `AGENTS.md`.
A migração de idioma do frontend não resolve isso; é um fix à parte (ver Fase 7).

---

## 4. Decisões de arquitetura

### D1 — `legacy: false` (Composition API)

`createI18n({ legacy: false })` + `globalInjection: true` (default no v11).
Todos os componentes do projeto já são `<script setup>` (nenhum
`export default defineComponent` — verificado), então `useI18n()` funciona
em todos sem `i18n: true` em `components`.

### D2 — Idioma é estado do **frontend**, não da API

O backend segue English-only. O locale vive em: `localStorage` → Pinia
(`shared/stores/locale.ts`) → atributo `document.documentElement.lang`.
Nada de header `Accept-Language` nem de parâmetro na API.

### D3 — **Valores** de enum continuam em inglês; só os **rótulos** são traduzidos

Regra de ouro (alinhada ao `AGENTS.md`: "API is the single source of truth for
data values"). As chaves de mensagem são indexadas pelo valor bruto da API:

```ts
// chave: valor do enum vindo da API  →  valor traduzido
roles: { admin: "Administrador", nurse: "Enfermeiro", /* … */ }
medicationSchedules: { pending: "Pendente", administered: "Administrado" }
```

Assim uma chave nunca depende do idioma, e `enum do backend` continua legível.

### D4 — Mensagens **por módulo**, nunca um arquivo global gigante

O `AGENTS.md` já define a fronteira shared vs. feature. Um `pt-BR.json` único
com ~600 chaves seria um monólito impossível de revisar em few minutes
(quebra o "one task = one PR" do `CONTRIBUTING.md`).

Estrutura **adotada na Fase 1** (fora de `shared/` de propósito: a composição
dos catálogos é conhecimento de aplicação, e `shared/` não pode conhecer
módulos):

```
web/src/i18n/
├── index.ts                    # createI18n (legacy:false), installI18n, useLocale,
│                               #   setLocale, detectInitialLocale, SUPPORTED_LOCALES
├── catalogs/
│   ├── pt-BR/{common.ts,index.ts}
│   └── en/{common.ts,index.ts} # espelho; paridade verificada por teste
└── __tests__/                  # paridade de chaves + testes da infraestrutura

web/src/test/
├── setup.ts                    # instala o i18n em todos os mounts + reseta o locale
└── i18n.ts                     # instância de teste compartilhada (setTestLocale)

web/src/modules/<módulo>/messages.ts   # Fase 3+ — texto do próprio módulo
```

Convenção de composição: cada `*.ts` de `catalogs/<locale>/` exporta um ou mais
**namespaces** e o catálogo raiz espalha (`export const messages = { ...common }`).
Para registrar um módulo: importar o `messages.ts` dele no `index.ts` dos **dois**
idiomas.

`shared/i18n` ficou de fora de propósito — `useLocale()`/`t()` vêm do próprio
`vue-i18n`; o que precisar de i18n nos stores (Fase 2) deve **receber a chave**
como argumento em vez de importar o singleton.

### D5 — Rótulos em `.ts` (fora de setup) viram **mapas de chaves**, não de textos

`useI18n()` só existe dentro de setup. Para os 13 dicionários da Categoria A, o
padrão é expor a **chave** e traduzir no call site:

```ts
// modules/medications/constants.ts
export const MEDICATION_FORM_LABEL_KEYS = {
  tablet: "medications.form.tablet",
  capsule: "medications.form.capsule",
} as const;
```

```vue
<!-- MedicationPharmacyView.vue -->
<script setup lang="ts">
import { MEDICATION_FORM_LABEL_KEYS } from "../constants";
const { t } = useI18n();
const label = (kind: string) => t(MEDICATION_FORM_LABEL_KEYS[kind] ?? kind);
</script>
<template>{{ label(form.kind) }}</template>
```

Alternativa equivalente (menos elegante, útil quando a função já é usada em
vários lugares): passar `t` como argumento —
`medicationFormLabel(t, kind): string`.

Para mapas que **misturam** traduzível e não-tradutível (ex.: `LOCATION_META` com
`{ label, icon }`), quebrar em dois: `LOCATION_ICONS` (estático) +
`LOCATION_LABEL_KEYS`.

### D6 — Frases com interpolação no plural/interpolação nativa

`formatActivityTitle()` monta `"${action.label} ${action.preposition} ${model}"` —
isso é concatenação de idioma, proibida em i18n. Virar chave com placeholder:

```ts
history: {
  activity: {
    title: "{action} {preposition} {model}",
    action: { create: "Registro", update: "Atualização", /* … */ },
    preposition: { create: "de", view: "a" },
  },
  // plural nativo do vue-i18n:
  count: "{count} registro | {count} registros",
}
```

Rótulos relativos ("Hoje"/"Ontem") continuam com chave nomeada
(`common.today`, `common.yesterday`) — não é um caso de "hoje" vs "2 dias atrás"
que peça ICU completo.

### D7 — Datas e números via `d()` / `n()` do i18n

Substituir as 13 chamadas `Intl.DateTimeFormat("pt-BR", …)` /
`toLocaleDateString("pt-BR", …)` por `d(value, { … })` / `n(value)`. O
`Intl` nativo já resolve `pt-BR` e `en` no browser — **não** instalar
`@intl/datetimeformat`. Cuidado no `mappers/resident.mapper.ts:62`: mapper
puro não tem acesso a `t`/`d` → mover a formatação para o componente ou
injetar um formatador (D5).

### D8 — Erros da API: duas camadas

1. `localizeApiMessage()` (hoje em `shared/errors.ts`) vira `errors.api.*` no
   catálogo, com **todas** as ~25 mensagens do backend — e o fallback deixa de
   ser pass-through em inglês.
2. Novo `translateValidationMessage(field, message)` para o 422, com
   padrão por regra (`required`, `string`, `regex`, `max`, `unique`, `date`,
   `boolean`, `exists`, `integer`…) + prefixo `The <field> field …`, e
   `{field}` vindo do `usePermission`/rótulo do campo. Regra desconhecida →
   `errors.validation.generic` ("Verifique os campos informados…").
   Usado pelos 4 pontos da Categoria E.

### D9 — Testes: instalar o plugin uma única vez

`vitest.config.ts` não tem `setupFiles`. Adicionar
`web/src/test/setup.ts` com:

```ts
import { config } from "@vue/test-utils";
import { createI18nInstance } from "@/shared/i18n";
config.global.plugins = [createI18nInstance()]; // i18n novo por arquivo de teste
```

Isso cobre os 28 arquivos que usam `mount` sem editar nenhum teste. Como
`pt-BR` continua sendo o locale default, **os 10 asserts com texto PT-BR
continuam passando** sem alteração — o texto renderizado é o mesmo.

### D10 — Guardrail: paridade de chaves entre locales

O que realmente torna "outra língua" fácil é **falhar o CI** quando um idioma
está incompleto. Um teste (`shared/i18n/__tests__/locales.test.ts`) que:

1. percorre recursivamente as chaves de `pt-BR` e `en` e falha se houver
   chave faltando, sobrando ou valor vazio;
2. falha se existir acento/texto PT-BR literal dentro de `.vue`/`.ts` de
   `src/` **fora** de `locales/` e `messages.ts` (grep dirigido por regex,
   com allow-list inicial para `data-test`, `aria-label` técnico e nomes de teste).

Sem esse segundo teste, a migração regride silenciosamente a cada PR novo.

---

## 5. Fase 1 — aplicada (2026-10-01)

O que entrou no código:

| Item | Onde |
|---|---|
| Infra (`legacy: false`, catálogo, detecção, persistência, `<html lang>`) | `web/src/i18n/index.ts` |
| Catálogo do shell em PT-BR **e** EN (paridade por teste) | `web/src/i18n/catalogs/{pt-BR,en}/` |
| Registro em `main.ts` + sync de `document.lang` | `web/src/main.ts` |
| Texto do shell migrado | `AppSidebar`, `SidebarNavItem`, `AppTopbar`, `AppBottomNav`, `MobileSecondaryMenu`, `AppToastContainer`, `AppModal`, `AppConfirmDialog`, `AutocompleteInput` |
| **Seletor de idioma** no `AppTopbar` (`<select data-test="locale-select">`) | `AppTopbar.vue` |
| i18n instalado em todos os testes + locale resetado por teste | `web/src/test/{setup,i18n}.ts`, `vite.config.ts` (`setupFiles`) |
| Testes: paridade de chaves, infraestrutura e seletor (20 testes) | `web/src/i18n/__tests__/`, `src/components/__tests__/LocaleSwitcher.test.ts` |

Decisões de execução que divergem do plano original:

- **`NavItem.label` → `labelKey`.** O texto é resolvido no `SidebarNavItem` com
  `t()`. O `id` do submenu passou a derivar do **último segmento da chave**
  (`common.nav.medications` → `sidebar-submenu-medications`): estável entre
  idiomas. O teste que fixava `sidebar-submenu-medicamentos` foi atualizado
  (o id agora é independente do texto exibido — comportamento mais correto).
- **`AppConfirmDialog`**: `withDefaults` não tem acesso a `t`, então os textos
  padrão passaram a ser resolvidos no template (`confirmText ?? t(...)`).
- **Bundle**: o `index` principal subiu de ~103 kB para ~167 kB (+20 kB gzip)
  pelo runtime do `vue-i18n`. Aceito para um app interno; se incomodar, o
  caminho é o build *runtime-only* + pré-compilação (`unplugin-vue-i18n`) ou
  `setLocaleMessage()` por rota.
- **Vitest**: uma linha em `src/test/setup.ts` cobre os 28 arquivos que usam
  `mount` (o VTU concatena `config.global.plugins`), sem editar nenhum teste.

**Já é possível adicionar um idioma agora**: criar `catalogs/es/` +
`SUPPORTED_LOCALES` + `detectInitialLocale` recognizes via `isSupportedLocale`
(o resto do app acompanha). As telas ainda não migradas continuam em PT-BR
hardcoded — é o que as Fases 2–6 eliminam.

## 5.1 Fase 2 — aplicada (2026-10-01)

O problema real que a fase resolveu: os 4 formulários da Categoria E jogavam
`response.data.errors` na tela cru. Com a API English-only, o usuário via
`The cpf format is invalid.` embaixo do campo CPF.

**`shared/errors.ts` virou um motor puro** (nunca importa o singleton do
vue-i18n — é por isso que o tradutor é parâmetro):

| Função | Entrada | Saída |
|---|---|---|
| `translateValidationMessage(translator, field, message)` | 422 de um campo | frase localizada, ex.: `"O campo CPF tem formato inválido."` |
| `translateApiMessage(translator, message)` | `message` de topo (401/403/404/409/422) | frase localizada |
| `extractApiErrorLocalized(translator, err, fallbackKey)` | exceção de requisição | erros de campo concatenados, ou mensagem/fallback |
| `translateApiMessage` + `extractApiError` (PT-BR literal) | legado | ~45 call sites em stores Pinia, onde `t()` não existe |

Como o casamento funciona, em duas frentes:

1. **Texto fixo** → dicionário exato `API_MESSAGE_KEYS` (chaves
   `errors.api.*`): mensagens dos FormRequests de prescrição
   (`The interval hours must be one of: ...`), de domínio
   (`PRN administration is only allowed for active SOS prescriptions.`) e as
   exceções do framework. Todas levantadas do código real da API, não de
   memória.
2. **Template do Laravel (422)** → `VALIDATION_PATTERNS`, uma regex por
   *forma* de mensagem, na ordem da mais específica para a mais genérica
   (`max` com "characters" antes de `max` numérico). Os parâmetros que o
   Laravel já interpolou (`max`, `min`, `date`, `format`, `size`, `values`)
   são reaproveitados na tradução — por isso `"The name field must not be
   greater than 255 characters."` vira `"O campo Nome deve ter no máximo 255
   caracteres."`, e não um genérico.

`{field}` na mensagem sai de `common.fields.<campo_da_api>` — a chave é o
**snake_case que a API envia**, sem mapa de conversão. Campo fora do catálogo
cai no texto que o próprio Laravel interpolou (`"birth date"`), nunca no
caminho da chave. Mensagem sem casamento nenhum vira `errors.validation.invalid`
(`"Verifique o campo CPF."`) e dispara um `console.warn` **só em dev** — é o
aviso que mostra qual mensagem nova precisa entrar no catálogo.

**Os 4 pontos migrados:** `ResidentFormView` (erro agregado),
`EmployeeFormView`, `UserFormView` e `UserFormModal` (erro por campo). Todos
passam a exibir texto localizado, com teste de regressão para o caso do CPF.

**`roleLabel()` → `roleLabelKey()`:** `.ts` não tem `t()`, então a função
devolve a chave (`common.roles.nurse`) e quem renderiza traduz. Role fora de
`AVAILABLE_ROLES` devolve o próprio valor da API, que o `t()` mostra como está
(um role novo não vira `common.roles.novo_thing` na tela). 11 call sites
atualizados (shell, usuários, funcionários).

**`formatDate` com locale:** o helper ganhou o parâmetro `locale`
(default `DEFAULT_LOCALE`) e quem renderiza passa o `locale` do `useLocale()`.
O teste novo expôs um bug pré-existente no caminho: `new Date("2026-10-01")` é
lido como **UTC** e voltava um dia no Brasil (UTC-3) — `birth_date` de
`01/10/2026` aparecia como `30/09/2026`. `formatDate` agora monta data pura no
fuso local; timestamp ISO completo continua passando por `new Date()`.

**Débito conhecido (resolvido na Fase 6/TASK-607):** `extractApiError`/`localizeApiMessage`
e os `ROLE_LABELS` de `home/utils.ts` eram PT-BR literal porque viviam em stores
Pinia. Foram migrados para o padrão `extractApiErrorLocalized` (D8) e
`roleLabelKey` (via `roleLabelKey()`), e a varredura de literais (TASK-607)
confirma que não restam literais de texto visível fora dos catálogos.

## 6. Plano em fases

Cada fase = 1 PR (regra do `CONTRIBUTING.md`), ordem obrigatória.

| # | Fase | Conteúdo | Critério de aceite | Status |
|---|---|---|---|---|
| 1 | **Bootstrap** | `src/i18n/` (factory + catálogos + locale); registro em `main.ts`; `document.lang`; store de locale; **seletor de idioma no `AppTopbar`**; `src/test/setup.ts` + `setupFiles`; `common.*` (shell) | Trocar idioma no seletor muda o shell sem reload; suíte verde sem editar testes | ✅ **Feita** |
| 2 | **Shared** | `usePermission.roleLabel` → `roleLabelKey`, `shared/errors.ts` (D8: `errors.api.*` + `errors.validation.*` + `common.fields.*` + `translateValidationMessage`), `shared/utils` com locale, os 4 pontos da Categoria E | Nenhum erro 422 em inglês nas 4 telas | ✅ **Feita** |
| 3 | **Módulo Residentes** (referência) | `messages.ts` do módulo; `ResidentCard`/`ResidentListView`/`ResidentFormView`/`ResidentDetailView` + 5 `sections/*`; `mappers/resident.mapper.ts` (D7) | Padrão do módulo serve de template para os demais | ✅ **Feita** (TASK-603) |
| 4 | **Módulo Medicações** | `constants.ts` (D5), `MedicationPharmacyView` (`LOCATION_META` quebrado em ícone+chave), agenda, cards, `domain/stock.ts` (D7) | — | ✅ **Feita** (TASK-604) |
| 5 | **Usuários / Funcionários / Instituições** | `UserFormView`, `UserFormModal`, `EmployeeFormView`, `FacilityFormView`, `UserListView`, `EmployeeListView`, `EmployeeDetailView`; unificar o `ROLE_LABELS` duplicado (`home/utils.ts` ↔ `usePermission`) | No mesmo PR: aplicar `v-mask` nas 3 máscaras manuais de telefone + `FacilityFormView` (ver estudo de máscaras) | ✅ **Feita** (TASK-605) |
| 6 | **Home / Histórico** | `home/utils.ts` (`MODEL_LABELS`, `ACTION_LABELS` D6), `Home.vue`, `HistoryView.vue`, landing pública | Título de atividade montado por interpolação, não concatenação | ✅ **Feita** (TASK-606) |
| 7 | **Fechamento** | Varredura de literais (D10) — o teste de paridade **já existe** desde a Fase 1; **fix do backend** (`'Foto atualizada…'` → inglês, conforme AGENTS.md) e inclusão dessas mensagens em `errors.api.*`; regra no `AGENTS.md` | `npm run test && npm run lint && npm run build` verdes sem as 9 falhas preexistentes do `MobileNav` | ✅ **Feita** (TASK-607) |

**Dependências:** Fase 2 e 3 precisam da 1. As fases 4–6 são paralelizáveis
depois da 3. A Fase 7 é o que torna o trabalho "mantível". **Todas as fases
estão concluídas.**

---

## 7. Riscos e armadilhas

1. **Quebrar 36 arquivos de teste na Fase 1** — mitigado por D9 (um setup file).
2. **`t()` fora de setup** — impossível em `constants.ts`/`store.ts`/mappers.
   Mitigado por D5 (mapas de chaves) — é o erro mais provável durante a migração.
3. **Store actions com texto literal** (`store.ts:70` etc.): `t()` não existe em
   action fora de componente → passar a chave como fallback:
   `extractApiError(e, t('medications.errors.create'))` nas views, e nos stores
   passar a **chave** para o store resolver no erro (ou o store continua com
   texto e a view traduz por chave retornada). Decidir na Fase 2 — sugestão:
   `store.error` guarda a **chave**, a view chama `t()`.
4. **Bundle**: o runtime do `vue-i18n` adicionou ~64 kB (+20 kB gzip) ao entry
   `index` na Fase 1 — o maior custo isolado da migração. Mitigações, se
   necessário: alias para o build *runtime-only* com pré-compilação
   (`unplugin-vue-i18n`) ou `setLocaleMessage()` por rota. As mensagens em si
   são poucos KB.
5. **Plural**: vue-i18n usa `|` — não usar `Intl.PluralRules` manualmente.
6. **Nenhum componente em Options API** → sem risco de `i18n: true` faltando.
7. **Regressão de texto**: manter `pt-BR` como default evita mexer nos 10 asserts.

---

## 8. Como validar

```bash
cd web
npm run test      # 536 testes (63 arquivos) — todos passando
npm run lint
npm run build
npx vue-tsc --noEmit
```

Manual: trocar pt-BR ↔ en no seletor do `AppTopbar` e percorrer
`/dashboard`, `/residentes*`, `/instituicoes*`, `/usuarios*`,
`/funcionarios*`, `/medicacoes*` verificando: sidebar, breadcrumb, datas,
labels de status/role, toasts e erros de validação.

---

## 9. Fora de escopo

- **Backend**: continua English-only; sem `Accept-Language`, sem i18n no PHP,
  sem valor de enum traduzido. (O fix do §3.6 é correção de conformidade, não i18n.)
- RTL, escolha de timezone por usuário, e plural por domínio customizado além
  das regras `|` do vue-i18n.
- Não migrar textos de `data-test`, `aria-*` técnico ou nomes de teste.

---

## 10. Referência rápida (vue-i18n 11)

```ts
const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: "pt-BR",
  fallbackLocale: "pt-BR",
  messages: { "pt-BR": ptBR, en },
  missingWarn: false,
  fallbackWarn: false,
});
```

```ts
const { t, d, n, locale } = useI18n();
t("residents.form.save");                       // texto
t("history.count", { count: 3 });               // interpolação/plural
d(new Date(), "short");                         // data locale-aware
n(1234.5, { style: "currency", currency: "BRL" });
```

Instalado: `vue-i18n@^11.4.12` (Phase 1 usa `legacy: false`).
