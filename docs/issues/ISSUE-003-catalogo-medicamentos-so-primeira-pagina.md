# ISSUE-003 — Catálogo de Medicamentos mostra só a primeira página (20 de 55)

**Status:** Corrigida (web na TASK-718, `eb00eae`; API na branch `fix/issue-003-medication-index-stable-order`)
**Tipo:** bug (frontend, com ajuste pequeno na API)
**Encontrada em:** 2026-11-20, em teste manual da TASK-716
**Não foi introduzida pela TASK-716** (`loadStockAndCatalog` e `listMedications` estão como na `develop`).

## Sintoma

O medicamento "Losartana Potássica 50mg" existe no banco (`medications.id = 1`, unidade 1, ativo) mas não aparece no "Catálogo de Medicamentos" (tela da Farmácia). Com o admin da unidade 1, o catálogo mostra só 20 dos 55 medicamentos.

## Causa

* `web/src/modules/medications/store.ts`, `loadStockAndCatalog()`, chama `listMedications()` **sem página**.
* `web/src/modules/medications/api.ts`, `listMedications()`, devolve apenas `data.data` da primeira resposta.
* `api/app/Http/Controllers/Api/MedicationController.php`, `index()`, usa `->latest()->paginate(20)`. A unidade 1 tem 55 medicamentos, em 3 páginas.
* A ordenação por `created_at` não tem desempate: os 55 medicamentos têm **a mesma** data de criação. Pela ordem da API, a Losartana é o item 43 (página 3). A ordem entre páginas pode variar entre consultas.

## Alcance

O mesmo `store.medications` (limitado a 20) alimenta:

* `MedicationPharmacyView.vue` (Catálogo de Medicamentos)
* `MedicationsHubView.vue`
* `MedicationsView.vue` (agenda)
* `StockEntryView.vue` (entrada de estoque)

Nelas faltam medicamentos, e contagens, alertas e níveis de estoque calculados no cliente podem sair errados. A busca do formulário de prescrição não sofre disso, porque consulta a API com o texto digitado.

## Correção sugerida

1. **API:** acrescentar desempate estável à ordenação (`orderBy('created_at', 'desc')->orderBy('id', 'desc')`).
2. **Frontend, opção A (menor):** `loadStockAndCatalog` percorre todas as páginas (usa `meta.last_page`) e junta os resultados.
3. **Frontend, opção B (melhor a longo prazo):** paginação ou "carregar mais" e busca no servidor na tela da Farmácia, para o catálogo poder crescer. Decidir A ou B antes de implementar.

## Critérios de aceite

* [ ] Com 55 medicamentos na unidade, a Farmácia, o Hub, a Agenda e a Entrada de estoque mostram todos (a Losartana aparece).
* [ ] Teste de API: a ordem é a mesma entre páginas, mesmo com `created_at` igual; nenhum item se repete nem se perde entre as páginas.
* [ ] Teste de frontend: a store carrega todas as páginas (ou pagina) com mais de 20 itens.
* [ ] `docker compose exec api php artisan test`, `./vendor/bin/pint --test`, `npm run test` e `npm run lint` passam.

## Fora do escopo

* Mudar o endpoint de busca por texto nem o tamanho da página padrão sem decidir A ou B.
* Alterar a regra de estoque ou de alertas.

## Resolução

* **Web (opção A):** `loadStockAndCatalog` percorre todas as páginas (TASK-718); testes de store e de tela com 55 medicamentos em 3 páginas.
* **API:** `MedicationController::index` ordena por `created_at desc, id desc`. Teste com 45 medicamentos de mesma `created_at` em 3 páginas: sem repetição, sem perda e em ordem estável. O teste falha sem o desempate (verificado removendo-o).
* **Opção B** (paginação/busca no servidor na Farmácia) não foi feita; fica como evolução se o catálogo crescer muito.
