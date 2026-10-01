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

- [ ] Nenhum literal de texto visível em `modules/residentes/` (exceto: chave de teste, dado de fixture, classe CSS)
- [ ] Trocar o idioma troca listagem, ficha e abas sem reload
- [ ] Nenhum `Intl`/`toLocale*` com locale fixo no módulo
- [ ] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam
- [ ] `modules/residentes/messages.ts` serve de referência para os outros módulos (namespace por tela, mapas de chaves em `.ts`)

## O que NÃO fazer nesta tarefa

- Não tocar em `modules/medications`, `modules/users`, `modules/funcionarios`, `modules/home` — TASK-604/605/606
- Não alterar a API nem os enums; não traduzir **valores**, só rótulos
- Não mexer no layout/markup além do necessário (sem reformatação, sem reordenar elementos)
- Não criar store de locale novo nem plugin de build de i18n
- Não renomear arquivos de view/teste existentes (o histórico de commits fica mais difícil de ler)

## Entrega

PR com o título `TASK-603: i18n do módulo Residentes`.

branch: `feat/i18n`