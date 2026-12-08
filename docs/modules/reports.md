# Relatórios — Módulo de Indicadores (TASK-312)

> Documentação técnica dos relatórios de leitura do KindCareSenior, com
> exportação CSV auditada e acesso pelo hub. O relatório de movimentações de
> estoque (API na TASK-733b, tela na TASK-733c) lê só o histórico gravado.

O módulo consolida indicadores operacionais da ILPI a partir de dados que já
existem (residentes, medicações/schedules, estoque, movimentações e registros de
nutrição/hidratação). **Não cria tabelas nem escritas**: é puramente leitura,
isolado por `facility_id` e auditado no export.

---

## 1. Objetivo e escopo

| Relatório | Slug | Resumo |
|---|---|---|
| Ocupação | `occupancy` | Retrato atual da população: status, nível de cuidado e faixa etária. |
| Adesão à Medicação | `medication-adherence` | Doses agendadas no período × administradas/atradas/pendentes/canceladas. |
| Estoque | `stock` | Posição atual do estoque de medicamentos (ruptura, mínimo, validade). |
| Movimentações de Estoque | `stock-movements` | Histórico de entradas, baixas, ajustes, trocas de unidade e saldo inicial, com totais por medicamento e unidade (TASK-733a/733b). |
| Nutrição | `nutrition` | Aceitação de refeições, recusas, intercorrências e hidratação vs. meta. |
| Evoluções de Enfermagem | `nursing-evolutions` | Evoluções registradas no período, com resumo, leitura do registro e CSV do índice (TASK-722a/722b). |
| Evolução do Residente | `resident-evolution` | Um residente no período (até 90 dias): identificação, resumo de evoluções, sinais vitais e peso (TASK-724a); séries dos gráficos (TASK-724b); medicação (TASK-724c). Tela com gráficos e histórico (TASK-724d a 724f) e exportação CSV (TASK-724g). |

### Fora de escopo (limitações conhecidas)

- **Sem exportação PDF/XLSX** — apenas CSV.
- **Medicamentos sujeitos a controle especial.** Estoque e Movimentações de
  Estoque são relatórios operacionais. Os arts. 62 a 65 da Portaria SVS/MS
  nº 344/1998 tratam da escrituração e preveem aprovação prévia da autoridade
  sanitária para o livro informatizado. Confirme o enquadramento da instituição
  e o formato oficial aceito com a Vigilância Sanitária local.
- **Histórico a partir do deploy da TASK-733a.** O saldo inicial retrata a
  posição no horário de corte. As movimentações anteriores a esse marco e o
  saldo por lote ficam fora do relatório. O relatório Estoque continua
  mostrando a posição atual.
- **Sem paginação** — os relatórios devolvem o conjunto completo do período.
  Exceções: Evoluções de Enfermagem e Movimentações de Estoque paginam no
  servidor (25 por página).
- **Evoluções de Enfermagem, neste momento:** sem filtro "Tipo de registro",
  sem cards de intercorrências e de cobertura COFEN, sem leito, prontuário e
  idade do residente, sem COREN do autor, sem classificação clínica dos sinais
  vitais, sem assinatura ICP-Brasil, sem selo "auditado" e sem "Imprimir". Os
  templates do Google Stitch mostram esses elementos com dados de exemplo; a
  API não os fornece.

---

## 2. Arquitetura

### Backend (`api/`)

- `Http/Controllers/Api/Reports/*` — finos; orquestram Request → Service → JSON
  ou `StreamedResponse` (CSV).
- `Http/Requests/Reports/DateRangeRequest` — base com `from`/`to` (default:
  últimos 30 dias; máximo 366 dias). Subclasses adicionam filtros e sobrescrevem
  a capacidade de policy.
- `Policies/ReportPolicy` — única fonte de autorização (nenhum check de papel no
  controller).
- `Services/Reports/*ReportService` — agregações SQL por facility.
- `Services/Reports/CsvReportExporter` — escrita do CSV (`;`, BOM UTF-8, `\n`,
  cabeçalhos em inglês).

### Frontend (`web/src/modules/reports/`)

- `api.ts` — contratos TypeScript + chamadas axios + `downloadReportCsv` (blob).
- `store.ts` — Pinia; **uma fatia `reactive()` por relatório**
  (`data/loading/error/filters/exporting/exportError` + ações).
- `constants.ts` — cards do hub (slug, rota, ícone, papéis) e atalhos de período.
- `domain/` — chaves de rótulo (valor do enum → chave i18n) e regras de
  apresentação (banda de adesão, classes de nível de estoque, barras CSS).
- `components/` — `ReportPeriodFilter`, `ReportKpiCard`, `ReportTable`,
  `ReportExportButton`.
- `views/` — hub + 4 telas.

Rotas (todas com `requiresAuth` e `roles` em inglês, espelhando a policy):

| Path | Name | Roles |
|---|---|---|
| `/reports` | `reports` | admin, nurse, nutritionist, caregiver (`REPORTS_HUB_ROLES`) |
| `/reports/nursing-evolutions` | `reports-nursing-evolutions` | admin, nurse, caregiver |
| `/reports/occupancy` | `reports-occupancy` | admin, nurse |
| `/reports/medication-adherence` | `reports-medication-adherence` | admin, nurse |
| `/reports/stock` | `reports-stock` | admin, nurse |
| `/reports/stock-movements` | `reports-stock-movements` | admin, nurse |
| `/reports/nutrition` | `reports-nutrition` | admin, nutritionist, nurse |

---

## 3. Contratos dos endpoints

Todos sob `Authorization: Bearer`. **Nenhum aceita `facility_id` do cliente** —
a instituição vem sempre do usuário autenticado. **Exceção:** Evoluções de
Enfermagem (TASK-768a), descrita abaixo.

### Evoluções de Enfermagem: seleção da instituição (TASK-768a)

`GET /api/reports/nursing-evolutions`, `.../export` e `.../residents` aceitam
`facility_id` como **seleção a autorizar**: o valor nunca amplia o acesso. A
regra única é `ReportPolicy::viewNursingEvolutionsOf(User, Facility)`, nesta
ordem:

1. **unidade fechada:** exige `viewClosedFacilityHistory` (papel `admin` **e** a
   permissão direta `view closed facility history`), mesmo que seja a unidade da
   pessoa;
2. **própria unidade em operação:** a regra de sempre, `viewNursingEvolutions`;
3. qualquer outro caso: recusa.

O acesso de entrada é `viewNursingEvolutions || viewClosedFacilityHistory`; quem
não passa recebe 403 (inclusive o admin sem unidade e sem a permissão).

| `facility_id` | Resposta |
|---|---|
| ausente ou vazio (`facility_id=`) | usa a unidade da pessoa; sem unidade (com acesso de entrada): **422** em `facility_id` |
| malformado (array, texto, `1.0`, zero, negativo) | **422** em `facility_id`, sem buscar a unidade |
| inexistente, em operação de outra pessoa ou fechada sem a permissão | o mesmo **403** `"This action is unauthorized."` |
| permitido | segue para as outras regras |

O `authorize()` usa o mesmo teste da regra `integer` (`FILTER_VALIDATE_INT`) e
só resolve a unidade quando ele passa. Serviço e controller usam só a unidade
resolvida pelo request (`$request->facility()`). `resident_id` é validado na
unidade selecionada. A resposta da consulta traz `data.facility`
(`{ id, name, closed }`). A unidade fechada continua só para leitura.

A permissão é criada por migration e pelo `PermissionSeeder`, sempre concedida
direto ao usuário (nenhum papel a recebe), pelo comando:

```bash
php artisan reports:closed-history-access <email>           # concede: só admin ativo
php artisan reports:closed-history-access <email> --revoke  # revoga de qualquer usuário existente
```

O comando limpa o cache de permissões do Spatie e lista quem tem a permissão. A
revogação vale para conta inativa ou que deixou de ser admin, porque inativar
ou trocar papéis não remove permissões diretas.

### `GET /api/reports/nursing-evolutions/facilities`

Unidades que a pessoa pode selecionar: a própria (se a regra atual permitir) e
as fechadas (com a permissão), a própria primeiro e as demais por nome. Cada
item: `id`, `name`, `closed`, `closed_at` (ISO ou `null`) e `is_own`. Sem acesso
de entrada: 403. Não audita. `GET /api/facilities` não muda.

### `GET /api/reports/nursing-evolutions/residents`

Filtros: `facility_id` (mesma seleção acima) e `search` (nome, parcial). Devolve
até 20 itens `{ id, name }` da unidade selecionada, ordenados por nome, com
residentes que saíram e sem os excluídos. Não audita. `GET /api/residents` não
muda.

### `GET /api/reports/nursing-evolutions/export`

Mesmos filtros da consulta, arquivo `nursing-evolutions-<to>.csv`. Colunas, na
ordem (`facility_id` e `facility_name` no fim de toda linha desde a TASK-768a,
inclusive na exportação da própria unidade):

```text
note_id;recorded_at;resident_id;resident_name;shift;author_id;author_name;facility_id;facility_name
```

### `GET /api/reports/occupancy`

Filtros: `from`, `to` (ISO). Resposta (`data`):

```json
{
  "period": { "from": "2026-01-01", "to": "2026-01-30" },
  "summary": {
    "active_now": 12,
    "admitted": 2,
    "discharged": 1,
    "by_status": [ { "status": "active", "count": 12 } ]
  },
  "by_care_status": [ { "care_status": "stable", "count": 8 } ],
  "by_age_range": [ { "range": "80-89", "count": 4 } ],
  "rows": [
    {
      "resident_id": 1, "name": "…", "room": "101",
      "status": "active", "care_status": "stable",
      "birth_date": "1940-05-01", "age": 85,
      "admission_date": "2025-01-10", "discharge_date": null
    }
  ]
}
```

- **O relatório não exibe taxa de ocupação.** A capacidade de leitos existe no
  cadastro da instituição, e a taxa aparece no resumo das unidades; trazê-la
  para este relatório é função nova, fora da TASK-763.
- 5 faixas etárias fixas: `0-59`, `60-69`, `70-79`, `80-89`, `90+`; idade =
  anos completos na data `to` (nula quando `birth_date` ausente).
- Residentes com soft-delete são excluídos.

### `GET /api/reports/medication-adherence`

Filtros: `from`, `to`, `resident_id` (opcional), `status[]` (subconjunto de
`pending|administered|late|cancelled`).

```json
{
  "period": { "from": "…", "to": "…" },
  "filters": { "resident_id": null, "status": [] },
  "summary": {
    "scheduled": 100, "administered": 92, "late": 3,
    "pending": 4, "cancelled": 1, "adherence_rate": 92.93
  },
  "by_resident": [
    {
      "resident_id": 1, "name": "…", "room": "101",
      "scheduled": 30, "administered": 28, "late": 1,
      "pending": 1, "cancelled": 0, "adherence_rate": 93.33
    }
  ],
  "by_caregiver": [ { "user_id": 2, "name": "…", "administered": 40, "late": 2 } ]
}
```

- Residentes com soft-delete excluídos (join com `whereNull('residents.deleted_at')`).
- Contagens via agregação condicional em SQL (`SUM(CASE WHEN …)`).
- `by_caregiver` só inclui schedules com `administered_by` não nulo.

### `GET /api/reports/stock`

Filtros: `below_minimum` (boolean), `controlled` (boolean),
`expiring_in_days` (inteiro), `search` (texto). `from`/`to` são aceitos e
validados (uniformidade do `DateRangeRequest` e nome do CSV), mas **não filtram
linhas** — o estoque é snapshot.

```json
{
  "generated_at": "2026-01-30T12:00:00Z",
  "summary": {
    "total_items": 50, "active_items": 45, "below_minimum": 3,
    "out_of_stock": 1, "expiring_in_90_days": 4, "expired": 1, "controlled": 6
  },
  "rows": [
    {
      "medication_id": 1, "name": "…", "active_ingredient": "…",
      "form": "tablet", "stock_quantity": 4, "stock_unit": "unidade",
      "minimum_stock_threshold": 10, "stock_level": "low",
      "lot_number": "L1", "expiration_date": "2026-03-01",
      "days_to_expire": 31, "prescription_type": "controlled",
      "controlled": true, "storage_conditions": "…", "status": "active"
    }
  ]
}
```

- **O `summary` é calculado sobre TODOS os medicamentos da facility**
  (sem filtros); os filtros aplicam apenas às `rows`.
- Ordenação: `out` → `low` → `regular`, depois por nome.
- `days_to_expire` negativo quando já vencido; `expiring_in_days` inclui os já
  vencidos.

### `GET /api/reports/stock-movements`

Filtros: `from` e `to` em `Y-m-d` (últimos 30 dias por padrão, com limite
de 366 datas inclusive), `medication_id` opcional, `type[]` opcional e
`page` (inteiro ≥ 1). As datas representam dias no fuso configurado em
`SystemSettingsService::timezone()`. A consulta usa o intervalo UTC do início
do primeiro dia local até o início do dia seguinte ao último dia local,
com limite superior exclusivo.

- `medication_id` exige ao menos um movimento do medicamento na instituição.
  IDs sem movimento nessa instituição retornam o mesmo erro 422.
- `type[]` aceita um ou mais destes valores: `opening_balance`, `entry`,
  `initial_entry`, `adjustment`, `dose_deduction`, `unit_change`.
  Exemplo de query: `type[]=entry&type[]=initial_entry`.

A resposta contém um objeto `data` com os seguintes campos.

| Campo | Conteúdo |
|---|---|
| `period` | `from`, `to` e `timezone` efetivos. |
| `history_started_at` | Data e hora do primeiro movimento da instituição, independentemente dos filtros, ou `null` se ela ainda estiver sem histórico. |
| `summary.entries` | Grupos com `medication_id`, `medication_name`, `medication_dosage`, `stock_unit`, `total_quantity` e `movements`. |
| `summary.deductions` | Os mesmos identificadores e contagem, com `deducted_quantity` e `uncovered_quantity` no lugar de `total_quantity`. |
| `rows` | Movimentos do filtro por `created_at` e `id` decrescentes. Uma página além da última devolve uma lista vazia e mantém o resumo do filtro. |
| `pagination` | `current_page`, `last_page`, `per_page` (25) e `total`. |

Cada linha tem `id`, `created_at`, `type`, `medication` (`id`, `name`,
`dosage`), `quantity_before`, `quantity_change`, `quantity_after`,
`requested_quantity`, `stock_unit`, `previous_stock_unit`, `lot_number`,
`expiration_date`, `storage_location` (`id`, `name`), `medication_schedule_id`,
`resident_name` e `user` (`id`, `name`). Campos ausentes são `null`, inclusive
os objetos `storage_location` e `user` quando inaplicáveis. Quantidades e
totais são strings decimais de duas casas com ponto. A variação pode ser
negativa. Instantes são ISO 8601 no fuso do relatório e validade é `Y-m-d`.
Linhas, totais e nomes vêm da tabela `medication_stock_movements`, com os
valores registrados no momento da movimentação.

### `GET /api/reports/stock-movements/medications`

Devolve `{ "data": [{ "id": 7, "name": "Dipirona", "dosage": "500 mg" }] }`,
com uma opção por medicamento presente no histórico da instituição. O rótulo
vem do movimento mais recente, com desempate pelo maior `id`. Com `search`,
a busca encontra nomes e dosagens de movimentos antigos sem distinguir
maiúsculas de minúsculas e trata `%` e `_` literalmente. A resposta é ordenada
por nome e limitada a 50 opções. Com `ids[]` (até 50), resolve os IDs
pedidos e ignora a busca. IDs fora do histórico da instituição são omitidos.

### `GET /api/reports/stock-movements/export`

Aplica os mesmos filtros e a mesma ordem da consulta. Ignora `page` e exporta
todas as linhas em `stock-movements-<to>.csv`, com BOM UTF-8, delimitador
`;`, fórmulas neutralizadas nos campos de texto e quantidades com duas casas.
As colunas são, na ordem:

```text
movement_id;created_at;type;medication_id;medication_name;medication_dosage;quantity_before;quantity_change;quantity_after;requested_quantity;stock_unit;previous_stock_unit;lot_number;expiration_date;storage_location_id;storage_location_name;medication_schedule_id;resident_name;user_id;user_name
```

### `GET /api/reports/nutrition`

Filtros: `from`, `to`, `diet_type`, `meal_type` (restringem as métricas de
refeição; **não** afetam a hidratação).

**Período no fuso do sistema (TASK-728d).** `from` e `to` são datas civis no
fuso de `SystemSettingsService` (um único fuso por requisição). Sem `to`, vale a
data de hoje nesse fuso; sem `from`, 29 dias de calendário antes de `to`. A
consulta vai da meia-noite local de `from` até a meia-noite local seguinte a
`to`, com fim exclusivo (`recorded_at >= início` e `< fim`), inclusive em dias
de 23 ou 25 horas. `period.from` e `period.to` devolvem as datas efetivas, e o
CSV usa os mesmos limites e o nome `nutrition-<to>.csv`. Os outros relatórios
(`DateRangeRequest`) continuam em UTC.

```json
{
  "period": { "from": "…", "to": "…" },
  "summary": {
    "meals_logged": 200, "residents_with_intake": 15,
    "average_acceptance_percentage": 87.5,
    "refusals": 12, "incidents": 3,
    "hydration_ml_total": 45000,
    "residents_below_hydration_target": 2
  },
  "by_meal_type": [ { "meal_type": "lunch", "count": 60, "average_acceptance_percentage": 90 } ],
  "by_diet_type": [ { "diet_type": "general", "count": 120, "average_acceptance_percentage": 88 } ],
  "by_resident": [
    {
      "resident_id": 1, "name": "…", "room": "101",
      "meals_logged": 20, "average_acceptance_percentage": 90,
      "refusals": 1, "incidents": 0,
      "hydration_ml_total": 3000, "hydration_days": 10,
      "hydration_target_ml": 2500, "hydration_percentage": 120
    }
  ]
}
```

- Registros de residentes com soft-delete excluídos.
- Logs com `prescribed_meal_id` nulo contam no `summary`, mas não entram em
  `by_meal_type`/`by_diet_type`.
- `hydration_days` = datas locais distintas com pelo menos um registro de
  hidratação, no mesmo fuso do período.
- Meta de hidratação = prescrição elegível no último dia local (`to`), a mais
  recente por `valid_from`:
  - `valid_from` é lido como data de início (a data UTC, TASK-727a) no
    calendário local e precisa ser `<=` `to`;
  - `valid_until`, quando preenchido, é um instante exclusivo e precisa ser
    posterior à meia-noite local de `to` e à meia-noite local do início da
    própria prescrição. Um `valid_until` gravado às 00:00 UTC segue a mesma
    regra: em São Paulo, `2026-05-31 00:00 UTC` cai na noite de 30/05 e não
    cobre 31/05;
  - em empate de `valid_from` (substituição no mesmo dia), vale a versão
    criada por último.
  `is_active` **não** é usado: ele reflete o estado atual, e uma prescrição
  substituída depois sumiria de um relatório histórico. A evolução do residente
  mantém a sua própria seleção (`hydrationTargets()`).
- `residents_below_hydration_target` = residentes com `hydration_percentage < 60`.

### `GET /api/reports/resident-evolution/overview`

Filtros: `resident_id` (obrigatório), `from`, `to` (`YYYY-MM-DD`, padrão nos
últimos 30 dias, no máximo 90 dias inclusivos, no fuso do sistema). Um
residente inexistente, de outra unidade ou excluído dá a mesma resposta 422.
Resposta (`data`): `period` (`from`, `to`, `timezone`, `days`), `resident`
(identificação, diagnósticos ativos ou em acompanhamento, alergias com
gravidade e contato de emergência) e `summary` (evoluções com média por dia,
médias e extremos de PA, glicemia e SpO2 só das aferições estruturadas, e o
peso atual com a variação no período). Pesagens marcadas como erro e
registros com exclusão lógica nunca entram. Contrato completo na
[TASK-724a](../tasks/completed/TASK-724a-resident-evolution-overview-api.md).

### `GET /api/reports/resident-evolution/charts`

Mesmos filtros, validação, permissão e auditoria do `overview`. Resposta
(`data`): `period`, `vital_signs` (aferições com PA ou FC, em ordem
crescente), `weight` (pesagens válidas do período, em ordem crescente),
`hydration` (`target_ml` da prescrição vigente no fim do período, `days_met`
e um item por dia local com `total_ml` e `logs`; dia sem lançamento vem com
`total_ml: null`) e `meals` (um item por dia com `acceptance_percent`,
`logs` e `refusals`, mais o total de recusas e os tipos de refeição
recusados). Contrato completo na
[TASK-724b](../tasks/completed/TASK-724b-resident-evolution-charts-api.md).

### `GET /api/reports/resident-evolution/medication`

Mesmos filtros, validação, permissão e auditoria do `overview`. Resposta
(`data`): `period`, `scheduled` (doses de prescrições de horário fixo no
período: `administered`, `cancelled`, `not_administered` só com as pendentes
ou atrasadas já vencidas, e `cancellations` com até 20 cancelamentos, do mais
recente ao mais antigo, com `notes` como motivo) e `as_needed` (doses "se
necessário" administradas no período, pelo `administered_at`, agrupadas por
medicamento). Não existe status de recusa: recusa é cancelamento com motivo.
Doses de prescrições ou medicamentos excluídos depois continuam no relatório.
Contrato completo na
[TASK-724c](../tasks/completed/TASK-724c-resident-evolution-medication-api.md).

### `GET /api/reports/resident-evolution/export`

Usa os filtros e a permissão do `overview` e devolve o arquivo
`resident-evolution-<resident_id>-<to>.csv`. Cada linha representa uma aferição
estruturada ou uma pesagem válida, em ordem crescente de data. Inclui aferições
que só têm glicemia ou temperatura. A data tem o offset do fuso do relatório,
`recorded_by` e `recorded_by_name` trazem o ID e o nome do autor quando disponíveis e as colunas que não se
aplicam ao tipo ficam vazias. A exportação usa o mesmo formato CSV e proteção
contra fórmulas dos demais relatórios.

### `GET /api/reports/{slug}/export`

Mesmos filtros do relatório correspondente. Resposta:

- `Content-Type: text/csv; charset=UTF-8`
- `Content-Disposition: attachment; filename="<slug>-<to>.csv"`. O SPA baixa
  o arquivo por axios (com token) e lê esse nome; por isso `config/cors.php`
  expõe o cabeçalho (`exposed_headers`). Sem isso o navegador o esconde e o
  download cai no nome reserva `<slug>.csv`.
- Delimitador `;`, BOM UTF-8, linhas separadas por `\n`.
- Cabeçalhos em inglês, datas ISO, decimais com ponto.
- Proteção contra fórmulas (TASK-722a): uma célula de texto que começa com
  tab, CR ou LF, ou cujo primeiro caractere depois de espaços e controles é
  `=`, `+`, `-` ou `@`, recebe `'` na frente. Números, datas e booleanos não
  mudam.

---

## 4. Regras de cálculo

| Métrica | Fórmula |
|---|---|
| `adherence_rate` | `administered / (scheduled - cancelled) × 100`; `null` quando o denominador é 0. Canceladas saem do denominador. |
| `stock_level` | `out` (quantidade 0), `low` (abaixo do mínimo), `regular` (demais). |
| `days_to_expire` | dias entre hoje e `expiration_date`; negativo se vencido. |
| Movimentações de Estoque | Cada grupo usa medicamento e unidade, considerando todo o período filtrado. Entradas somam `quantity_change` dos tipos `entry` e `initial_entry`. Baixas somam os valores absolutos de `quantity_change` nas `dose_deduction`. A quantidade não coberta é a soma de `requested_quantity` menos o total baixado. O saldo inicial fica fora dos totais. Nome e dosagem vêm do movimento mais recente somado em cada grupo. Os grupos são ordenados por nome e unidade. |
| `average_acceptance_percentage` | média das aceitações registradas no período (null quando sem registros). |
| `hydration_percentage` | `hydration_ml_total / hydration_days / hydration_target_ml × 100`. |

---

## 5. RBAC e isolamento

`ReportPolicy` é a única autorização (controllers não checam papéis):

| Capacidade | Papéis |
|---|---|
| `viewAny` (hub) | admin, nurse, nutritionist, caregiver |
| `viewNursingEvolutions` | admin, nurse, caregiver |
| `viewResidentEvolution` | admin, nurse, caregiver |
| `viewOccupancy` | admin, nurse |
| `viewMedicationAdherence` | admin, nurse |
| `viewStock` (Estoque e os três endpoints de Movimentações de Estoque) | admin, nurse |
| `viewNutrition` | admin, nutritionist, nurse |
| `viewClosedFacilityHistory` (Evoluções de Enfermagem de unidades fechadas) | admin com a permissão direta `view closed facility history` |

- Todas as capacidades exigem `facility_id` não nulo (senão 403), exceto
  `viewClosedFacilityHistory`: o admin sem unidade abre Evoluções de
  Enfermagem só com a permissão.
- Exportação reusa a capacidade do relatório correspondente.
- `caregiver` acessa o hub e só os relatórios de Evoluções de Enfermagem e
  Evolução do Residente;
  `kitchen` e `familiar` não acessam nenhum relatório.
- **`facility_id` sempre derivado do usuário autenticado** — nunca do payload.
  Exceção: Evoluções de Enfermagem aceita `facility_id` como seleção autorizada
  por `viewNursingEvolutionsOf` (seção 3).
- No frontend, o hub e a sidebar filtram itens por papel
  (`usePermission().hasRole`) — conveniência de UX, não segurança.

---

## 6. Auditoria de exportação (LGPD)

Antes de transmitir o CSV, o controller despacha o evento existente
`RecordAccessed`:

```php
new RecordAccessed(
    modelClass: 'report',
    modelId: $slug,          // 'occupancy' | 'medication-adherence' | 'stock' | 'nutrition'
    residentId: null,
    userId: $request->user()->id,
    action: 'export',
);
```

Evoluções de Enfermagem (TASK-722a) audita consulta e exportação com
`modelClass: 'report.nursing-evolutions'` e ação `view` ou `export`. Desde a
TASK-768a, `modelId` é o ID da instituição consultada (a selecionada, inclusive
a própria), gravado em `audit_logs.model_id`. Respostas 403 e 422 não auditam,
nem a lista de unidades e a busca de residentes do relatório. Evolução do Residente (TASK-724a) usa
`modelClass: 'report.resident-evolution'`, `modelId: null` e o `residentId`
preenchido, com ação `view` ou `export`.
Movimentações de Estoque (TASK-733b) audita consulta e exportação com
`modelClass: 'report.stock-movements'`, `modelId: null` e ação `view` ou
`export`. O endpoint de opções do filtro fica fora da auditoria.

O listener existente (TASK-107) persiste em `audit_logs`. **Nenhuma classe de
evento nova foi criada.** O `action = export` foi adicionado ao enum aceito por
`AuditLogHistoryRequest`.

---

## 7. Frontend: padrões e decisões

- **Estado**: cada relatório é uma fatia `reactive()` no store Pinia (evita o
  mismatch tipo/runtime de refs aninhadas). Loading, vazio e erro são
  obrigatórios em toda tela.
- **Download CSV**: `axios` com `responseType: "blob"` + `URL.createObjectURL`
  (nunca `window.location` — o endpoint exige Bearer).
- **i18n**: chaves em inglês; o valor do enum É a chave (`reports.stockLevel.out`).
  Formatação sempre via `d()`/`n()` do `useLocale()` — nunca `Intl` com locale fixo.
- **Tabela**: `ReportTable` exige estado vazio (`data-test="report-empty"`) e
  suporta slots por coluna (`cell-<key>`). Em `< md` a tabela vira uma lista de
  cartões (mesmo padrão de `UserListView`): são 8–12 colunas e a rolagem
  horizontal esconderia quase todos os dados em 360–390px. A primeira coluna
  vira o título do cartão e os slots `cell-<key>` valem nos dois layouts.
- **Filtros de período**: `ReportPeriodFilter` mantém estado local e só aplica
  no botão/atalho (sem requisição por tecla). Antes de enviar, aplica as mesmas
  regras da API: início ≤ fim e `to - from` ≤ `maxRangeDays` (padrão 366, o
  `DateRangeRequest`; Evoluções de Enfermagem e Movimentações de Estoque passam
  365; Evolução do Residente, 89). Fora disso, o botão fica desativado, os
  campos de data limitam o calendário e a mensagem indica a data final máxima.
  "Aplicar" só vale para as datas (os demais filtros das telas aplicam na hora),
  então fica ativo apenas quando há datas novas e válidas; sem mudança de
  data, ele não recarrega o relatório.
- **Paginação**: estoque, ocupação e nutrição paginam **no cliente** (10 linhas por
  página, padrão de `UserListView`) — o backend devolve a lista inteira, então
  paginar no servidor exigiria um contrato novo. A lógica vive em
  `composables/useReportPagination.ts` (corte das linhas, resumo, clamp quando a
  lista encolhe) e os controles em `components/ReportPagination.vue`, usados
  pelas três telas. Trocar de página rola de volta até a seção da tabela (com
  `scroll-mt-20 md:scroll-mt-0` para o topbar sticky do mobile) e qualquer filtro
  aplicado volta para a página 1. Adesão ainda é uma lista curta — ao crescer,
  basta reusar os dois artefatos.
- **Movimentações de Estoque** (`StockMovementReportView`, TASK-733c): a URL é
  a fonte dos filtros (`from`, `to`, `medication_id`, `type[]`, `page`). Sem
  datas válidas na URL, o padrão é o mês atual até hoje **no fuso do
  relatório**: uma primeira consulta com o período padrão da API traz o fuso, e
  a URL recebe as datas. Datas fora do calendário (`2026-99-99`) são
  descartadas; uma data válida explícita é mantida. A paginação é do servidor,
  qualquer filtro volta para a página 1 e uma página além da última vai para a
  última. Ao trocar filtros, o resumo e a lista anteriores somem até a resposta
  nova (trocar de página mantém o resumo). Datas editadas e ainda não aplicadas (evento
  `pending` do `ReportPeriodFilter`) escondem o resumo, a lista e a paginação e
  desativam a exportação até o clique em "Aplicar"; os outros filtros podem
  mudar nesse meio-tempo, mas o resultado só volta com as datas aplicadas. O
  botão "Atualizar" consulta de novo os filtros aplicados (a URL, inclusive a
  página) para trazer movimentos registrados depois da abertura da tela; fica
  desativado durante o carregamento e com datas pendentes. O seletor de medicamento busca nas opções do próprio
  histórico; um `medication_id` vindo da URL é resolvido com `ids[]` e sai da
  URL se não voltar na resposta. O estado vazio depende só de
  `pagination.total`, nunca de `history_started_at`. Todos os nomes exibidos são
  os gravados no movimento; o saldo inicial aparece com autor "Sistema".
- **Evoluções de Enfermagem: seletor de instituição** (`NursingEvolutionReportView`,
  TASK-768b): ao abrir, a tela carrega `GET .../nursing-evolutions/facilities` e
  só então consulta. O seletor "Instituição" aparece quando a lista tem mais de
  uma opção ou não tem a própria (`is_own`), isto é, para quem não tem unidade
  vinculada; com só a própria, a tela fica como antes, sem seletor. As fechadas
  aparecem como "Nome (Fechada)". A seleção inicial é o `facility_id` da URL, se
  estiver na lista, senão a própria; um ID fora da lista sai da URL. Sem
  seleção, nada é consultado nem buscado, a exportação fica desativada e a tela
  pede a escolha; filtros mudados nesse meio-tempo esperam a escolha. A troca
  de unidade vai para a URL (`router.replace`, `facility_id`), limpa o residente,
  a busca e as opções, volta à página 1 e esconde o relatório anterior até a
  resposta nova; respostas atrasadas da unidade anterior (consulta e busca de
  residentes) são descartadas pela versão da requisição. Consulta, CSV e busca
  de residentes enviam sempre o `facility_id` selecionado, inclusive o da
  própria unidade. O filtro de residente usa `GET .../nursing-evolutions/residents`
  (até 20 por busca, sem "Carregar mais"), não mais `GET /api/residents`. Acima
  dos indicadores ficam o nome da unidade de `data.facility`, com "Fechada"
  quando for o caso, e o período. Em outra unidade (não `is_own`), "Nova
  evolução" e "Ver ficha do residente" somem. Um 403 mostra
  `errors.api.unauthorized`; um 422 em `facility_id` volta para o pedido de
  escolha, sem mostrar a mensagem da API.

- **Dados de demonstração (seed)**: o relatório de **Nutrição e Hidratação**
  chega vazio na base do `db:seed` base (só cria papéis + admin + residentes).
  `DashboardDataSeeder` agora inclui `NutritionDataSeeder`
  (`api/database/seeders/NutritionDataSeeder.php`), que planta na janela padrão
  (últimos 21 dias): prescrições cobrindo **todas** as dietas, um prato
  prescrito por tipo de refeição, logs de ingestão ligados a esses pratos (com
  distribuição realista de aceitação — e residentes com baixa aceitação), e logs
  de hidratação com alguns residentes deliberadamente **abaixo dos 60%** para
  disparar o KPI vermelho. É idempotente por facility (autolimpa em caso de
  seed parcial) e parte do fluxo `php artisan migrate:fresh --seed`.

---

## 8. Testes

- **Backend** (`api/tests/Feature/Reports/`): contrato JSON de cada relatório,
  isolamento por facility (A não acessa B), 403 por papel, export CSV com
  delimitador/BOM/cabeçalhos e evento `RecordAccessed` despachado
  (`Event::fake` + `assertDispatched`).
- **Frontend** (`web/src/modules/reports/__tests__/`): serialização de filtros +
  download blob (axios mockado), store (sucesso/erro/reset), domínio
  (`stock_level`, bandas, chaves de rótulo), hub por papel e view de estoque.
- **E2E** (`web/e2e/reports.spec.ts`): login admin → hub (4 cards) → estoque →
  export CSV (evento `download`); mais smoke de RBAC por rota (nurse → ocupação,
  nutritionist → nutrição).
