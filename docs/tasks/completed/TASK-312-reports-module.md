## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Pinia + Tailwind CSS, em `web/`
* **Banco de dados**: MySQL
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest (backend) e Vitest + Playwright (frontend)
* **Padrão de código**: PSR-12 (backend) e ESLint/Prettier (frontend)

Pressupostos já resolvidos (não refaça, não questione): Residentes, Funcionários, Medicações/Estoque/Prescrições/Escalas, Notas de Enfermagem, Auditoria (`audit_logs` + `/dashboard/history`) e todo o módulo SeniorNutri estão implementados. O item **“Relatórios”** já existe na sidebar e no menu mobile, porém está desativado (`to: null`) — esta tarefa é a primeira a criar a rota.

Esta tarefa cria o **MVP do módulo de Relatórios**: um hub com quatro relatórios operacionais em modo somente leitura, com filtro de período e exportação CSV no backend. Nenhum dado novo é gravado (exceto o log de auditoria da exportação).

## Tarefa: TASK-312 — Módulo de Relatórios (MVP)

### Objetivo

Entregar o menu **Relatórios** funcional, com quatro relatórios agregados por instituição:

1. **Ocupação e perfil dos residentes**
2. **Adesão à administração de medicamentos**
3. **Posição de estoque e alertas**
4. **Resumo nutricional (SeniorNutri)**

Cada relatório deve ter endpoint JSON, exportação CSV, filtros validados, isolamento por `facility_id`, RBAC e tela Vue com estados de carregamento/vazio/erro.

### Escopo

#### 1. Backend — rotas e controllers

Criar as rotas em `api/routes/api.php`, dentro do grupo `auth:sanctum`:

```php
Route::prefix('reports')->name('reports.')->group(function () {
    Route::get('occupancy', [OccupancyReportController::class, 'index'])->name('occupancy');
    Route::get('occupancy/export', [OccupancyReportController::class, 'export'])->name('occupancy.export');
    Route::get('medication-adherence', [MedicationAdherenceReportController::class, 'index'])->name('medication-adherence');
    Route::get('medication-adherence/export', [MedicationAdherenceReportController::class, 'export'])->name('medication-adherence.export');
    Route::get('stock', [StockReportController::class, 'index'])->name('stock');
    Route::get('stock/export', [StockReportController::class, 'export'])->name('stock.export');
    Route::get('nutrition', [NutritionReportController::class, 'index'])->name('nutrition');
    Route::get('nutrition/export', [NutritionReportController::class, 'export'])->name('nutrition.export');
});
```

Controllers finos em `api/app/Http/Controllers/Api/Reports/`, seguindo o padrão existente (autoriza pela Policy → delega ao Service → responde JSON/stream). Não colocar regra de negócio no controller.

#### 2. Backend — Services

Criar em `api/app/Services/Reports/`:

* `OccupancyReportService`
* `MedicationAdherenceReportService`
* `StockReportService`
* `NutritionReportService`
* `CsvReportExporter` — exportador genérico (cabeçalho + linhas + nome do arquivo), sem dependências novas.

Todos os métodos recebem `int $facilityId` **derivado de `$request->user()->facility_id`** e os filtros já validados. Nunca aceitar `facility_id` do payload/query.

Regras de data (comuns):

* `from` e `to` são datas de calendário `Y-m-d`, no timezone da aplicação.
* Default: `to = hoje`, `from = hoje - 29 dias` (janela de 30 dias).
* `to` deve ser `>= from`; intervalo máximo de **366 dias**.
* Período considerado para eventos com data/hora (`scheduled_at`, `recorded_at`) é `from 00:00:00` até `to 23:59:59`.

##### 2.1 Ocupação (`GET /api/reports/occupancy`)

Filtros: `from`, `to`.

Fonte: `residents` (`SoftDeletes` aplica-se: nunca contar excluídos). **Não existe relação residente→ala no modelo atual** (apenas `employees.wing_id`); não inventar agrupamento por ala.

Resposta `{ "data": { ... } }`:

```jsonc
{
  "data": {
    "period": { "from": "2026-09-20", "to": "2026-10-19" },
    "summary": {
      "active_now": 42,
      "admitted": 3,
      "discharged": 1,
      "by_status": [{ "status": "active", "count": 42 }]
    },
    "by_care_status": [{ "care_status": "stable", "count": 30 }],
    "by_age_range": [
      { "range": "0-59", "count": 2 },
      { "range": "60-69", "count": 8 },
      { "range": "70-79", "count": 12 },
      { "range": "80-89", "count": 15 },
      { "range": "90+", "count": 5 }
    ],
    "rows": [
      {
        "resident_id": 1,
        "name": "Maria Silva",
        "room": "101",
        "status": "active",
        "care_status": "stable",
        "birth_date": "1940-05-02",
        "age": 86,
        "admission_date": "2024-01-10",
        "discharge_date": null
      }
    ]
  }
}
```

Definições:

* `active_now`: residentes com `status = active` na instituição (independente do período).
* `admitted`: `admission_date` entre `from` e `to`.
* `discharged`: `discharge_date` entre `from` e `to`.
* `by_status`: contagem atual por `ResidentStatus` (inclui `leave`, `hospitalized`, etc.).
* `age`: anos completos na data `to`; `null` se `birth_date` for nulo.
* `rows`: todos os residentes da instituição (não excluídos), ordenados por quarto e nome.
* Não inventar “taxa de ocupação”: o modelo não possui capacidade de leitos.

##### 2.2 Adesão à medicação (`GET /api/reports/medication-adherence`)

Filtros: `from`, `to`, `resident_id` (opcional), `status[]` (opcional, valores de `MedicationScheduleStatus`).

Fonte: `medication_schedules` (não possui `facility_id` — escopar por `resident.facility_id`), `prescriptions`, `residents`, `users` (`administered_by`).

```jsonc
{
  "data": {
    "period": { "from": "2026-09-20", "to": "2026-10-19" },
    "summary": {
      "scheduled": 1200,
      "administered": 1080,
      "late": 30,
      "pending": 60,
      "cancelled": 30,
      "adherence_rate": 92.31
    },
    "by_resident": [
      {
        "resident_id": 1,
        "name": "Maria Silva",
        "room": "101",
        "scheduled": 40,
        "administered": 38,
        "late": 1,
        "pending": 1,
        "cancelled": 0,
        "adherence_rate": 95.0
      }
    ],
    "by_caregiver": [
      { "user_id": 7, "name": "Ana Souza", "administered": 300, "late": 2 }
    ]
  }
}
```

Definições:

* Considerar escalas com `scheduled_at` no período.
* `adherence_rate = administered / (scheduled - cancelled) * 100`, arredondado a 2 casas; `null` quando `scheduled - cancelled = 0`.
* `by_caregiver`: agrupar por `administered_by` não nulo (quem registou a administração).
* `status[]` filtra as escalas consideradas **e** deve refletir nos totais; documentar no doc do módulo que o filtro afeta o denominador da taxa.

##### 2.3 Estoque (`GET /api/reports/stock`)

Filtros: `below_minimum` (bool), `expiring_in_days` (int 1–365), `controlled` (bool), `search` (string, nome/princípio ativo/lote).

Fonte: `medications` (`SoftDeletes`), sem tabela de movimentação (não existe).

```jsonc
{
  "data": {
    "generated_at": "2026-10-19T15:00:00+00:00",
    "summary": {
      "total_items": 55,
      "active_items": 50,
      "below_minimum": 8,
      "out_of_stock": 2,
      "expiring_in_90_days": 3,
      "expired": 1,
      "controlled": 6
    },
    "rows": [
      {
        "medication_id": 10,
        "name": "Losartana 50mg",
        "active_ingredient": "Losartana potássica",
        "form": "tablet",
        "stock_quantity": 12.0,
        "stock_unit": "comprimido",
        "minimum_stock_threshold": 20.0,
        "stock_level": "low",
        "lot_number": "2024-88A",
        "expiration_date": "2027-01-31",
        "days_to_expire": 469,
        "prescription_type": "standard",
        "controlled": false,
        "storage_conditions": "Temperatura ambiente",
        "status": "active"
      }
    ]
  }
}
```

Definições:

* `stock_level`: `out` se `stock_quantity <= 0`; `low` se `stock_quantity <= minimum_stock_threshold`; caso contrário `regular` (mesma regra de `web/src/modules/medications/domain/stock.ts`).
* `controlled`: `prescription_type` em `special_control`, `psychotropic`, `narcotic`.
* `days_to_expire`: dias entre hoje e `expiration_date` (negativo = expirado); `null` sem validade.
* `expired`: `expiration_date < hoje`; `expiring_in_90_days`: validade entre hoje e hoje+90.
* `below_minimum` do resumo usa `stock_level != regular` (inclui zerados).
* Ordenar por `stock_level` (out → low → regular), depois nome.

##### 2.4 Nutrição (`GET /api/reports/nutrition`)

Filtros: `from`, `to`, `diet_type` (opcional), `meal_type` (opcional).

Fonte: `meal_ingestion_logs` (tem `facility_id`), `prescribed_meals`, `nutritional_prescriptions`, `hydration_logs`, `residents`.

```jsonc
{
  "data": {
    "period": { "from": "2026-09-20", "to": "2026-10-19" },
    "summary": {
      "meals_logged": 850,
      "residents_with_intake": 40,
      "average_acceptance_percentage": 82.5,
      "refusals": 12,
      "incidents": 4,
      "hydration_ml_total": 125000,
      "residents_below_hydration_target": 5
    },
    "by_meal_type": [
      { "meal_type": "lunch", "count": 140, "average_acceptance_percentage": 85.0 }
    ],
    "by_diet_type": [
      { "diet_type": "general", "count": 500, "average_acceptance_percentage": 84.0 }
    ],
    "by_resident": [
      {
        "resident_id": 1,
        "name": "Maria Silva",
        "room": "101",
        "meals_logged": 90,
        "average_acceptance_percentage": 80.0,
        "refusals": 1,
        "incidents": 0,
        "hydration_ml_total": 12000,
        "hydration_days": 10,
        "hydration_target_ml": 1500,
        "hydration_percentage": 80.0
      }
    ]
  }
}
```

Definições:

* Pesos de aceitação (iguais ao `NutritionDashboardService`): `full_100`=100, `partial_75`=75, `half_50`=50, `minimal_25`=25, `refused`=0.
* `average_acceptance_percentage`: média ponderada por registro, 2 casas; `null` sem registros.
* `by_meal_type`: via `prescribed_meal.meal_type`; `by_diet_type`: via `prescribed_meal.nutritional_prescription.diet_type`. Registros com `prescribed_meal_id = null` entram no resumo, mas não nesses dois agrupamentos.
* `incidents`: `has_incident = true`; `refusals`: `ingestion_status = refused`.
* Hidratação: somar `hydration_logs.amount_ml` por residente no período (`hydration_ml_total`) e contar os dias distintos com registro (`hydration_days`); `hydration_target_ml` vem da prescrição nutricional ativa ao final do período (se houver mais de uma, a mais recente por `valid_from`); `hydration_percentage = (hydration_ml_total / hydration_days) / hydration_target_ml * 100` — média diária apenas nos dias com registro (null se meta nula/zero ou sem dias registrados).
* `residents_below_hydration_target`: residentes com `hydration_percentage < 60` (mesmo limiar do alerta existente).
* Reutilizar a regra de pesos extraindo `App\Support\IngestionAcceptance::weight(string): int` e fazendo `NutritionDashboardService` delegar a ela — **sem alterar o comportamento atual** (o teste existente de `NutritionDashboardApiTest` deve continuar verde).

#### 3. Backend — Requests e Policy

Criar em `api/app/Http/Requests/Reports/`:

* `DateRangeRequest` (base): `from`, `to` (`date_format:Y-m-d`, `to >= from`, intervalo ≤ 366 dias) + `prepareForValidation()` com o default de 30 dias. Método `fromDate()`/`toDate()` retornando `Carbon`. Usado diretamente pelo relatório de ocupação.
* `MedicationAdherenceReportRequest` (+ `resident_id`, `status[]` com `Rule::enum`/`in`).
* `StockReportRequest` (+ `below_minimum`, `expiring_in_days`, `controlled`, `search`).
* `NutritionReportRequest` (+ `diet_type`, `meal_type` com `Rule::enum`).

Todas as regras e mensagens em **inglês** (regra do projeto); o frontend traduz.

IDs usados como filtro (`resident_id`) devem pertencer à instituição do usuário: validar no FormRequest (`Rule::exists(...)->where('facility_id', $user->facility_id)`) ou simplesmente não retornar dados quando não pertencer — nunca vazar existência de registros de outra facility.

Criar `api/app/Policies/ReportPolicy.php` estendendo `BasePolicy`:

| Método | Perfis |
|---|---|
| `viewAny` | admin, nurse, nutritionist |
| `viewOccupancy` | admin, nurse |
| `viewMedicationAdherence` | admin, nurse |
| `viewStock` | admin, nurse |
| `viewNutrition` | admin, nutritionist, nurse |

* A exportação usa a mesma permissão do relatório correspondente (não criar permissão separada).
* Usuário sem `facility_id` → `403`.
* Nunca checar papel dentro do controller; usar a Policy.

#### 4. Backend — Exportação CSV

`CsvReportExporter` deve:

* Fazer streaming via `response()->streamDownload(...)` (usar `cursor()`/`lazy()` para não carregar tudo em memória).
* Delimitador `;`, UTF-8 com BOM (`\xEF\xBB\xBF`), quebra de linha `\n`.
* Cabeçalhos e valores em **inglês** (API English-only); datas em ISO 8601 e decimais com ponto.
* `Content-Type: text/csv; charset=UTF-8`.
* Nome: `<report-slug>-<to>.csv` (ex.: `stock-2026-10-19.csv`).
* Aplicar exatamente os mesmos filtros do endpoint JSON.

Colunas:

| Relatório | Colunas |
|---|---|
| Ocupação | `resident_id;name;room;status;care_status;birth_date;age;admission_date;discharge_date` |
| Adesão | `resident_id;resident_name;room;scheduled;administered;late;pending;cancelled;adherence_rate` |
| Estoque | `medication_id;name;active_ingredient;form;stock_quantity;stock_unit;minimum_stock_threshold;stock_level;lot_number;expiration_date;days_to_expire;controlled;prescription_type;status` |
| Nutrição | `resident_id;resident_name;room;meals_logged;average_acceptance_percentage;refusals;incidents;hydration_ml_total;hydration_days;hydration_target_ml;hydration_percentage` |

**Auditoria da exportação** (obrigatório, LGPD): antes de iniciar o stream, disparar o evento existente `RecordAccessed` (não criar evento novo — ver AGENTS.md):

```php
RecordAccessed::dispatch(
    modelClass: 'report',
    modelId: 'stock', // slug do relatório
    residentId: null,
    userId: (string) $user->id,
    action: 'export',
);
```

Ajustes necessários:

* Incluir `'export'` na lista de ações aceitas por `AuditLogHistoryRequest` (filtro do histórico).
* Adicionar o rótulo `report` em `web/src/modules/home` (`home.activity.models.report`, nos catálogos pt-BR **e** en) para o histórico não exibir o valor cru.

#### 5. Frontend — rotas e navegação

Criar `web/src/modules/reports/`:

```text
reports/
├── api.ts                 # tipos + chamadas axios (http client compartilhado)
├── store.ts               # Pinia: um estado por relatório (data/loading/error/filters)
├── messages.ts            # catálogo pt-BR + en (namespace `reports`)
├── constants.ts           # cards do hub, períodos rápidos, colunas
├── domain/                # rótulos/formatos (stock_level, adherence, acceptance)
├── components/
│   ├── ReportPeriodFilter.vue
│   ├── ReportKpiCard.vue
│   ├── ReportTable.vue
│   └── ReportExportButton.vue
├── views/
│   ├── ReportsHubView.vue
│   ├── OccupancyReportView.vue
│   ├── MedicationAdherenceReportView.vue
│   ├── StockReportView.vue
│   └── NutritionReportView.vue
└── __tests__/
```

Rotas em `web/src/router/index.ts` (todas com `requiresAuth: true` e `roles` em inglês):

| Path | Name | Component | Roles |
|---|---|---|---|
| `/reports` | `reports` | `ReportsHubView` | admin, nurse, nutritionist |
| `/reports/occupancy` | `reports-occupancy` | `OccupancyReportView` | admin, nurse |
| `/reports/medication-adherence` | `reports-medication-adherence` | `MedicationAdherenceReportView` | admin, nurse |
| `/reports/stock` | `reports-stock` | `StockReportView` | admin, nurse |
| `/reports/nutrition` | `reports-nutrition` | `NutritionReportView` | admin, nutritionist, nurse |

Navegação:

* `web/src/components/AppSidebar.vue`: trocar o item de `to: null` por `{ name: "reports" }` e remover o TODO.
* Adicionar `roles?: string[]` ao tipo `NavItem` e filtrar a navegação com `usePermission()`; o item Relatórios usa `["admin", "nurse", "nutritionist"]`. Manter comportamento atual dos demais itens.
* `web/src/components/MobileSecondaryMenu.vue`: o botão `more-item-reports` deve navegar para `{ name: "reports" }`, fechar o menu e refletir o estado ativo; ocultar para papéis sem acesso.
* Não hardcodear item ativo: a sidebar já deriva do route name.

#### 6. Frontend — UI

* Hub (`/reports`): grid de cards (título, descrição curta, ícone), mostrando apenas os relatórios permitidos ao papel. Card de auditoria não entra no MVP; adicionar um link secundário “Histórico de atividades” → `{ name: "dashboard-history" }` (já existe; exibir apenas para admin/nurse/caregiver, que são os papéis aceitos pela `AuditLogPolicy`).
* Cada view: filtros no topo (período com atalhos 7/30/90 dias + filtros específicos), cards de KPI, tabela com cabeçalhos traduzidos e botão “Exportar CSV”.
* Exportação: o endpoint exige `Authorization: Bearer`, então **não** usar link direto/`window.location`. Baixar via axios com `responseType: "blob"` (respeitando o interceptor do `shared/http`), criar `URL.createObjectURL` e disparar o download; mostrar erro se a chamada falhar.
* Estados obrigatórios: loading (skeleton/spinner), vazio (mensagem específica), erro (mensagem traduzida via `useTranslator()`/`translateApiMessage`).
* Sem biblioteca de gráficos: usar barras simples em Tailwind/CSS e tabelas. Não adicionar dependências.
* Formatos: datas com `d()` do `useLocale()`, números com `n()`; nunca `toLocaleDateString("pt-BR")`.
* Acessibilidade: `<table>` com `<thead>`, `aria-label` nos botões de exportar, foco visível.
* Adicionar `data-test` estáveis para o E2E: `reports-hub`, `report-card-<slug>`, `report-export`, `report-table`, `report-empty`.

#### 7. i18n

* Criar `web/src/modules/reports/messages.ts` com `ptBR` e `en` (mesmas chaves; chaves em inglês).
* Registrar o namespace em `web/src/i18n/catalogs/pt-BR/index.ts` e `catalogs/en/index.ts`.
* Rótulos de enum da API (status, diet_type, meal_type, stock_level) usam a **chave = valor do enum**; valores vindos da API nunca são traduzidos.
* `common.nav.reports` já existe — não duplicar.
* O teste de paridade (`web/src/i18n/__tests__/locales.test.ts`) precisa passar.

#### 8. Testes

**Pest** em `api/tests/Feature/Reports/` (usar `RefreshDatabase`, factories e `assignRole`):

* **Ocupação**: contagem por status, admissões/altas no período, idade, exclusão de soft-deleted, isolamento entre facilities, 403 para caregiver/kitchen.
* **Adesão**: contagens por status, `adherence_rate` ignorando `cancelled`, `by_caregiver`, filtro `resident_id`/`status[]`, isolamento por facility (via residente), 403.
* **Estoque**: `stock_level` (out/low/regular), `below_minimum`, validade/expirados, controlados, `search`, exclusão de soft-deleted, isolamento, 403.
* **Nutrição**: média ponderada de aceitação, agrupamento por `meal_type`/`diet_type`, recusas/incidentes, hidratação vs. meta, `residents_below_hydration_target`, isolamento, 403.
* **Validação**: `from`/`to` inválidos, `to < from`, intervalo > 366 dias → 422.
* **Exportação**: `Content-Type`, BOM (`\xEF\xBB\xBF`), delimitador `;`, nome do arquivo, mesmos filtros, isolamento por facility, `Event::fake()` + `assertDispatched(RecordAccessed::class)` com `action = 'export'`.

**Vitest** em `web/src/modules/reports/__tests__/`:

* Serialização de filtros na API e download de blob (mock de axios).
* Store: loading/sucesso/erro e reset de filtros.
* `domain/`: `stock_level`, percentuais e chaves de rótulo.
* Views: cards por papel no hub, renderização de KPIs/tabela, estado vazio, filtro aplicado.
* `AppSidebar`/`MobileSecondaryMenu`: item Relatórios navega e é ocultado para `caregiver`.

**E2E** (Playwright, `web/e2e/reports.spec.ts`): login admin → abre `/reports` → valida os 4 cards → abre Estoque → exporta CSV (evento `download`). Sem criar dados (usa o seed existente).

#### 9. Documentação

Criar `docs/modules/reports.md` com:

* objetivo e escopo dos quatro relatórios;
* contratos dos endpoints (filtros, respostas, CSV);
* regras de cálculo (adesão, estoque, aceitação, hidratação);
* RBAC e isolamento por `facility_id`;
* auditoria de exportação (LGPD);
* limitações conhecidas: sem PDF/XLSX, sem livro ANVISA, sem tabela de movimentação de estoque, sem paginação.

### Critérios de aceite

* [ ] `GET /api/reports/{occupancy,medication-adherence,stock,nutrition}` retornam 200 com o contrato acima e **somente** dados da instituição do usuário.
* [ ] `GET .../export` baixa CSV com `;`, BOM, cabeçalhos em inglês e os mesmos filtros.
* [ ] Permissões aplicadas via `ReportPolicy`: perfis não autorizados recebem 403; `caregiver`/`kitchen`/`familiar` não acessam.
* [ ] Exportação registra `RecordAccessed` (`action = export`) e o evento aparece em `audit_logs`.
* [ ] O item “Relatórios” da sidebar e do menu mobile navega para `/reports` e some para papéis sem acesso.
* [ ] Hub mostra apenas os cards permitidos por papel; as 4 views têm loading/vazio/erro e filtros funcionando.
* [ ] `docker compose exec api php artisan test` — todos os testes passam (incluindo `NutritionDashboardApiTest`).
* [ ] `docker compose exec api ./vendor/bin/pint --test` — limpo (PSR-12).
* [ ] `cd web && npm run test` — todos os testes passam, incluindo paridade de i18n.
* [ ] `cd web && npm run lint` — limpo.
* [ ] `cd web && npx playwright test e2e/reports.spec.ts` — verde com o stack Docker ativo.
* [ ] Nenhuma dependência nova no backend ou frontend.

### O que NÃO fazer nesta tarefa

* Não criar PDF, XLSX ou agendamento/envio de relatórios por e-mail.
* Não criar o **livro ANVISA/SNGPC** (exige tabela de movimentação de estoque — tarefa futura) nem relatório de ocorrências clínicas, funcionários ou exportação LGPD por residente.
* Não criar migrations nem alterar esquema existente (o log de exportação usa `audit_logs` com `action` textual).
* Não alterar endpoints, regras ou telas existentes além do necessário para: item de menu, filtro `export` no histórico e rótulo `report`.
* Não aceitar `facility_id` vindo do cliente em nenhum filtro.
* Não duplicar o Histórico de Atividades — ele continua em `/dashboard/history`.
* Não adicionar biblioteca de gráficos, de CSV ou de exportação.

### Ordem de implementação sugerida

1. Policy + Requests + `CsvReportExporter`.
2. Serviços e endpoints JSON (um relatório por commit, com testes Pest).
3. Exportação CSV + auditoria.
4. Módulo Vue (api/store/domain/messages) + hub.
5. Views uma a uma.
6. Navegação (sidebar/mobile), E2E e documentação.

### Entrega

Abra o trabalho como um único PR com o título `TASK-312: Reports module (occupancy, medication adherence, stock and nutrition)`.

branch: `feature/TASK-312-reports-module`
