# TASK-603

## Contexto do Projeto

Terceira fase da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende da TASK-601 (infraestrutura + shell) e da TASK-602 (camada shared: erros, roles, datas).

Esta é a fase de **referência**: o padrão de migração de módulo definido aqui é o que os módulos de medicações, usuários/funcionários e home copiam na TASK-604/605/606.

Pressupostos já resolvidos (não refaça, não questione):

- `web/src/i18n/index.ts` expõe `useLocale()` (`t`, `te`, `d`, `n`, `locale`), `useTranslator()` e `installI18n()`.
- Catálogos em `web/src/i18n/catalogs/{pt-BR,en}/`, com `common.*` e `errors.*`. A paridade de chaves é garantida por `src/i18n/__tests__/locales.test.ts`.
- Valores de enum da API continuam **em inglês**; só os rótulos são traduzidos.
- `shared/errors.ts` é puro e recebe o tradutor por parâmetro; `formatDate(value, locale)` respeita o idioma.

## Objetivo

Migrar todo o texto do módulo **Residentes** para o catálogo, criando `messages.ts` do módulo como template para os demais.

## Escopo

1. **`web/src/modules/residentes/messages.ts`**: um namespace próprio (ex.: `residents.*`) com **sub-namespaces por tela**, seguindo o padrão de `catalogs/{pt-BR,en}/`:
   - `list.*`, `form.*`, `detail.*`, `sections/overview|medications|healthRecords|nursingNotes|allergies.*`
   - Substituir as subpastas `views/sections/` por sub-namespaces de catálogo apenas se isso **não** exigir mover arquivos — não renomeie arquivos de view nesta fase.

2. **Registrar o namespace** em `catalogs/pt-BR/index.ts` **e** `catalogs/en/index.ts` (spread, uma entrada por namespace). Sem os dois, o teste de paridade falha.

3. **Componentes/vistas** (texto literal → `t()`):
   - `views/ResidentListView.vue`, `components/ResidentCard.vue`
   - `views/ResidentFormView.vue` (mantendo os blocos de erro da TASK-602)
   - `views/ResidentDetailView.vue`
   - `views/sections/OverviewSection.vue`, `HealthRecordsSection.vue`, `NursingNotesSection.vue`, `AllergiesSection.vue`, `ResidentMedicationsSection.vue`

4. **Dicionários de domínio** viram **mapas de chaves**, não de textos (`.ts` não tem `t()`):
   - `components/ResidentCard.vue`: mapa de status → `common.status.*` / `residents.status.*`
   - `mappers/resident.mapper.ts`: hoje formata data com locale fixo — o mapper é puro, então devolve o valor cru e o componente formata com `d(value, 'short')`

5. **Datas**: trocar `toLocaleDateString("pt-BR")`/`Intl.DateTimeFormat("pt-BR")` por `d()` do `useLocale()` nas views do módulo; rótulos relativos ("Hoje", "Ontem") viram chaves com plural nativo (`n()`).

6. **Testes**: ajustar as asserções em português que deixam de bater; adicionar um teste que troca o idioma e confirma que a listagem troca os rótulos sem remontar.

## Critérios de Aceite

- [x] Nenhum literal de texto visível em `modules/residentes/` (exceto: chave de teste, dado de fixture, classe CSS)
- [x] Trocar o idioma troca listagem, ficha e abas sem reload
- [x] Nenhum `Intl`/`toLocale*` com locale fixo no módulo
- [x] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam
- [x] `modules/residentes/messages.ts` serve de referência para os outros módulos (namespace por tela, mapas de chaves em `.ts`)

## O que NÃO fazer nesta tarefa

- Não tocar em `modules/medications`, `modules/users`, `modules/funcionarios`, `modules/home` — TASK-604/605/606
- Não alterar a API nem os enums; não traduzir **valores**, só rótulos
- Não mexer no layout/markup além do necessário (sem reformatação, sem reordenar elementos)
- Não criar store de locale novo nem plugin de build de i18n
- Não renomear arquivos de view/teste existentes (o histórico de commits fica mais difícil de ler)

## Entrega

PR com o título `TASK-603: i18n do módulo Residentes`.

branch: `feat/i18n`

## Notas de implementação (o que a TASK-604/605/606 deve copiar)

- **Os dois idiomas vivem no MESMO `messages.ts`**, exportados como `ptBR` e
  `en` (`en: typeof ptBR` faz o compilador exigir paridade). O catálogo raiz
  importa `{ ptBR as residents }` / `{ en as residents }`. Um arquivo por módulo
  em vez de dois por locale: a paridade fica visível na revisão.
- **Sub-namespaces por tela**: `list`, `card`, `emptyState`, `detail`, `form`,
  `overview`, `allergies`, `healthRecords`, `nursingNotes`, `medications`, mais
  `status`/`careStatus`/`actions`/`messages` transversais. Os arquivos de view
  não foram movidos — `views/sections/` continua como está.
- **Rótulo de enum = chave é o valor da API**: `residents.status.active`,
  `residents.careStatus.under_observation`, `residents.healthRecords.status.in_monitoring`.
  O `.ts` puro devolve a CHAVE (`labelKey`) e o componente traduz no call site
  (`t(resident.status.labelKey)`), o que elimina o mapa de conversão e faz o
  badge, o filtro e o `<select>` do form mostrarem sempre o mesmo texto.
  Exceção herdada do domínio: `under_observation` (snake_case na API) vira
  `under_observation` e as demais chaves de `careStatus` seguem o valor.
- **Plural do vue-i18n usa o param `count`**: `"{count} ano | {count} anos"`
  chamado com `{ count: resident.age }`. Com `{ age: 82 }` a mensagem renderiza
  a forma singular e ninguém percebe — está documentado no topo de `messages.ts`.
- **`d()` para data, `parseDate()` para parsear**: `shared/utils` exporta
  `parseDate` (antes privado) porque `new Date("2021-03-01")` é lido como UTC e
  volta um dia no Brasil. Todos os pontos de exibição usam
  `parseDate(...)` + `d(date, {...})`; o mapper ficou sem nenhuma formatação.
- **Store sem `useTranslator()`**: `useI18n()` exige componente ativo, então
  `store.ts` usa a instância global exportada (`i18n.global.t/te`) com
  `extractApiErrorLocalized(translator, e, "residents.messages.<chave>")`.
  A migração dos stores para padrão injetável fica para a TASK-606.
- **Guardas de teste criadas** (copiar para os outros módulos):
  - `__tests__/i18nKeys.test.ts`: varre o fonte com `import.meta.glob("?raw")` e
    exige que **toda chave estática citada exista** em PT-BR e EN (a paridade
    pt/en já é coberta por `locales.test.ts`; este pega chave digitada errada,
    que renderiza a chave em vez do texto);
  - `__tests__/localeSwitch.test.ts`: monta uma vez, troca o locale e confere
    que o **mesmo nó de DOM** repinta (inclusive o formato da data) e que o
    plural funciona de verdade.