# TASK-733b — API: relatório de movimentações de estoque

**Status:** Concluída (mergeada na `develop`, `cc71c94`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-733b-stock-movements-report-api`\
**Depende de:** [TASK-733a](TASK-733a-stock-movements-api.md) mergeada na `develop`.\
**Referências:** `docs/modules/reports.md` (padrão de relatórios, exportação, RBAC e auditoria), `NursingEvolutionReportController` e `NursingEvolutionReportService` (modelo de relatório paginado com exportação, [TASK-722a](TASK-722a-nursing-evolution-report-api.md)), `DateRangeRequest`, `MedicationAdherenceReportRequest` (filtro com vários valores), `StockReportController`, `CsvReportExporter`, `ReportPolicy`, [TASK-733c](TASK-733c-stock-movements-report-web.md) (tela).

## Contexto

A TASK-733a passa a gravar cada movimentação de estoque, com uma cópia dos nomes vigentes no momento. Esta task expõe o histórico num relatório próprio. O relatório de estoque atual (`/api/reports/stock`) continua sendo a posição do momento.

**Fonte única:** linhas, resumo, opções do filtro de medicamento e CSV consultam só a tabela `medication_stock_movements`, sempre pelo `facility_id` do usuário autenticado. Nenhuma consulta faz join com `medications`, `users`, `storage_locations` ou `residents` para obter nomes. Os IDs servem para filtrar e agrupar, e cada linha mostra os nomes gravados naquele movimento.

## Escopo

### Filtros (`StockMovementReportRequest`)

Estende `DateRangeRequest`, como os outros relatórios: `from` e `to` em `Y-m-d`, padrão dos últimos 30 dias, `from <= to`, no máximo 366 dias, e os limites do dia no fuso da instituição, com o mesmo `timezone()` usado pelo relatório de Evoluções de Enfermagem.

| Parâmetro | Formato | Regra |
|---|---|---|
| `from`, `to` | `Y-m-d` | Ver acima. |
| `medication_id` | inteiro | Opcional. Válido quando existe ao menos um movimento com esse `medication_id` na instituição do usuário, mesmo que o medicamento tenha sido excluído ou não esteja mais no catálogo. Senão, 422. |
| `type[]` | lista | Opcional. Um ou mais valores de `StockMovementType`, enviados como `type[]=entry&type[]=dose_deduction` (mesmo formato de `status[]` no relatório de adesão). Lista vazia ou valor desconhecido: 422. |
| `page` | inteiro ≥ 1 | Só na consulta. 25 por página, do mais recente para o mais antigo (`created_at` desc, `id` desc). |

### Formato dos valores

- **Quantidades** (`quantity_before`, `quantity_change`, `quantity_after`, `requested_quantity` e os totais do resumo): **string decimal com duas casas e ponto**, como `stock_quantity` no resto da API (`"12.50"`, `"-2.00"`). `quantity_change` leva o sinal. Campos sem valor são `null`.
- **Datas e horas:** `created_at` em ISO 8601 com fuso; `expiration_date` e `history_started_at` conforme o tipo (data `Y-m-d`; data e hora ISO 8601).
- **`type`:** valores do enum em inglês. **`stock_unit`:** o valor gravado no movimento, sem tradução (a tela traduz como já faz no resto do módulo).

### `GET /api/reports/stock-movements`

Resposta no mesmo envelope do relatório de Evoluções de Enfermagem:

```json
{
  "data": {
    "period": { "from": "2026-12-01", "to": "2026-12-31", "timezone": "America/Sao_Paulo" },
    "history_started_at": "2026-11-30T23:10:00-03:00",
    "summary": {
      "entries": [
        { "medication_id": 7, "medication_name": "Dipirona", "medication_dosage": "500 mg", "stock_unit": "tablet", "total_quantity": "150.00", "movements": 2 }
      ],
      "deductions": [
        { "medication_id": 7, "medication_name": "Dipirona", "medication_dosage": "500 mg", "stock_unit": "tablet", "deducted_quantity": "38.00", "uncovered_quantity": "1.00", "movements": 19 }
      ]
    },
    "rows": [
      {
        "id": 120, "created_at": "2026-12-05T09:00:00-03:00", "type": "entry",
        "medication": { "id": 7, "name": "Dipirona", "dosage": "500 mg" },
        "quantity_before": "138.00", "quantity_change": "50.00", "quantity_after": "188.00",
        "requested_quantity": null, "stock_unit": "tablet", "previous_stock_unit": null,
        "lot_number": "LT-456", "expiration_date": "2027-06-30",
        "storage_location": { "id": 3, "name": "Armário Geral" },
        "medication_schedule_id": null, "resident_name": null,
        "user": { "id": 4, "name": "Ana" }
      }
    ],
    "pagination": { "current_page": 1, "last_page": 1, "per_page": 25, "total": 1 }
  }
}
```

- **`history_started_at`:** o `created_at` do **primeiro movimento da instituição**, de qualquer tipo, **independente dos filtros**. É o marco do histórico: para uma instituição existente no deploy, é o horário de corte do `opening_balance`; para uma instituição criada depois, é a primeira entrada. `null` só quando a instituição não tem nenhum movimento.
- **`rows`:** a página atual do filtro. `storage_location` e `user` são `null` quando o movimento não tem esse dado (`user` no `opening_balance`, `storage_location` fora das entradas). Não há campo que dependa do cadastro atual (por exemplo, se o medicamento foi excluído).
- **`summary`**, calculado sobre **o período inteiro e todos os filtros**, nunca só sobre a página:
  - `entries`: total recebido por `medication_id` **e** `stock_unit`, somando `entry` e `initial_entry`. O `opening_balance` fica fora;
  - `deductions`: por `medication_id` e `stock_unit`, `deducted_quantity` é a soma do valor absoluto de `quantity_change` das `dose_deduction`, e `uncovered_quantity` é a soma de `requested_quantity` menos esse valor;
  - em cada grupo, `medication_name` e `medication_dosage` vêm do movimento mais recente do grupo dentro do filtro; `movements` é a quantidade de movimentos somados;
  - ordem dos grupos: nome do medicamento e unidade. Listas vazias quando não há movimentos daquele tipo.
- **`pagination`:** `current_page`, `last_page`, `per_page` (25) e `total`. Página além da última devolve `rows` vazio, com o mesmo `summary`.

O `opening_balance` aparece em `rows`, identificado pelo tipo, mas nunca entra nos totais. Um filtro de `type[]` que exclua `entry` e `initial_entry` devolve `entries` vazio (o mesmo vale para `deductions`).

### `GET /api/reports/stock-movements/medications`

Opções do filtro de medicamento, tiradas do próprio histórico, para permitir filtrar medicamentos que já saíram do catálogo.

| Parâmetro | Regra |
|---|---|
| `search` | Opcional. Nome ou dosagem gravados em qualquer movimento do medicamento, sem diferenciar maiúsculas, com `%` e `_` escapados. Encontra também por nomes antigos. |
| `ids[]` | Opcional. Resolve medicamentos por ID, para a tela mostrar o rótulo de um `medication_id` que veio na URL. Até 50 IDs. IDs sem movimento na instituição são ignorados (não aparecem na resposta), sem 422 e sem revelar se existem em outra instituição. |

- Resposta: `{ "data": [ { "id": 7, "name": "Dipirona", "dosage": "500 mg" } ] }`, um item por `medication_id` com movimento na instituição. `name` e `dosage` são os do movimento mais recente desse medicamento.
- Sem `ids[]`: ordem alfabética pelo nome mais recente, no máximo 50 itens. Com `ids[]`: só os IDs pedidos (com `search` ignorado).
- Mesma autorização e isolamento do relatório. Não dispara auditoria (são opções de filtro, não o relatório).

### `GET /api/reports/stock-movements/export`

- Mesmos filtros e mesma ordem da consulta, **sem paginação**: todas as linhas do filtro. `page` é ignorado.
- Segue o padrão de exportação de `docs/modules/reports.md`: `CsvReportExporter`, `;`, BOM UTF-8, cabeçalhos em inglês, datas ISO, decimais com ponto, proteção contra fórmulas e nome `stock-movements-<to>.csv` no `Content-Disposition`.
- Colunas, nesta ordem: `movement_id`, `created_at`, `type`, `medication_id`, `medication_name`, `medication_dosage`, `quantity_before`, `quantity_change`, `quantity_after`, `requested_quantity`, `stock_unit`, `previous_stock_unit`, `lot_number`, `expiration_date`, `storage_location_id`, `storage_location_name`, `medication_schedule_id`, `resident_name`, `user_id`, `user_name`. Valores com os nomes gravados no movimento e quantidades no formato acima. O resumo não entra no CSV.

### RBAC, isolamento e auditoria

- Autorização na `ReportPolicy` com a mesma regra de `viewStock` (admin e nurse), nos três endpoints. Nenhuma checagem de papel no controller.
- Consulta, resumo, `history_started_at`, opções do filtro e exportação filtram sempre pelo `facility_id` gravado no movimento, igual ao do usuário. Um `medication_id` sem movimento na instituição (inclusive um de outra instituição) é recusado (422) na consulta e na exportação, sem vazar se o medicamento existe.
- Consulta e exportação disparam o evento existente `RecordAccessed`, com `modelClass: 'report.stock-movements'`, `modelId: null` e ação `view` ou `export`, como na TASK-722a. Nenhuma classe de evento nova.

### Aviso sobre controlados

O relatório é **operacional**. Os arts. 62 a 65 da Portaria SVS/MS nº 344/1998 tratam da escrituração de substâncias controladas e preveem aprovação prévia da autoridade sanitária para o livro informatizado. O enquadramento da instituição e o formato aceito precisam ser confirmados com a Vigilância Sanitária local antes de dar valor oficial a este relatório. Registrar o aviso em `docs/modules/reports.md`, junto à limitação já existente do relatório de estoque.

### Documentação

Atualizar `docs/modules/reports.md`:

- tabela do objetivo e escopo com o relatório `stock-movements`;
- contrato dos **três** endpoints: `GET /api/reports/stock-movements`, `GET /api/reports/stock-movements/medications` (opções do filtro) e `GET /api/reports/stock-movements/export`;
- formato dos valores, regra de cálculo dos totais e do `history_started_at`;
- linha do RBAC e `modelClass` da auditoria;
- a limitação "Sem tabela de movimentação de estoque" passa a dizer que o histórico existe a partir do deploy da TASK-733a e que não há saldo por lote. O relatório de estoque atual continua descrito como posição do momento.

## Testes (Pest)

- Filtros: período (bordas no dia local), medicamento, um e vários `type[]`, `type[]` vazio ou desconhecido (422), intervalo inválido ou maior que 366 dias (422).
- Formato: quantidades como string com duas casas e sinal em `quantity_change`; datas ISO; `null` nos campos ausentes.
- Paginação: 25 por página, ordem estável com o mesmo `created_at`, página além da última com `rows` vazio e o mesmo `summary`.
- Resumo: soma de entradas por medicamento e unidade sobre o período inteiro, mesmo com várias páginas; `opening_balance` fora dos totais; duas unidades do mesmo medicamento em grupos separados; baixas com `deducted_quantity` e `uncovered_quantity` (dose de 3 com saldo 2: 2 e 1); rótulo do grupo vindo do movimento mais recente.
- `history_started_at`: instituição do deploy (horário do `opening_balance`); instituição criada depois, só com entradas (horário da primeira entrada); filtro que não encontra nada não muda o marco; instituição sem movimento (`null`).
- **Valores originais:** depois de uma entrada, renomear o usuário, o medicamento e o armário (e excluir logicamente o medicamento) não muda o JSON das linhas, o resumo nem o CSV: todos mostram os nomes gravados no movimento. O filtro por esse `medication_id` continua funcionando.
- Opções do filtro: vêm do histórico; incluem medicamento excluído; mostram o nome mais recente; a busca encontra pelo nome antigo; `ids[]` resolve um medicamento fora dos 50 primeiros; `ids[]` de outra instituição é ignorado; isoladas por instituição.
- Exportação: mesmas linhas e ordem do filtro, sem paginação; colunas na ordem definida; BOM, delimitador e proteção contra fórmulas.
- RBAC: admin e nurse acessam; caregiver, kitchen, nutritionist, familiar, doctor e sem login são recusados, nos três endpoints.
- Isolamento: usuário da instituição A não vê nem exporta movimentos da instituição B, não recebe medicamentos de B nas opções, não filtra por medicamento de B, e o `history_started_at` de A ignora os movimentos de B.
- Auditoria: `RecordAccessed` com `view` na consulta e `export` na exportação; nenhum evento nas opções do filtro (`Event::fake()` + `assertDispatched`/`assertNotDispatched`).

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] O relatório responde quanto entrou de cada medicamento no período, por unidade, mesmo com várias páginas.
- [ ] O saldo inicial é identificável e fica fora dos totais.
- [ ] O marco do histórico é o primeiro movimento da instituição, inclusive em instituições criadas depois do deploy.
- [ ] A exportação traz todas as linhas do filtro, no padrão de CSV dos relatórios.
- [ ] Linhas, resumo, filtro e CSV vêm só da tabela de movimentações. Com usuário, medicamento e armário renomeados depois da entrada, o JSON e o CSV continuam mostrando os valores originais.
- [ ] O filtro de medicamento encontra medicamentos que já saíram do catálogo, e um `medication_id` vindo da URL é resolvido por ID.
- [ ] Só admin e nurse da própria instituição acessam, e a consulta e a exportação são auditadas.
- [ ] O aviso sobre controlados e os três endpoints estão documentados em `docs/modules/reports.md`.
- [ ] Deploy na Hostinger com `deploy/api/deploy.sh`, antes da TASK-733c.

## Fora do escopo

- Tela (TASK-733c).
- Livro de controlados no formato oficial, saldo por lote e conciliação automática do saldo.
- Exportação em PDF.
