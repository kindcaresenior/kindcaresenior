# TASK-410 — Sincronização dos Novos Campos de Medicamentos e Agendamentos (Backend & Frontend)

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Backend**: Laravel 13 (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions) em `api/`
  - Testes: Pest via `docker compose exec api php artisan test`
  - Regra: Todo código da API em inglês (enums, migrations, requests, models, controllers e mensagens de validação).
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
  - Testes: Vitest via `npm run test`
  - Padrão: Composition API com `<script setup lang="ts">`

---

## Motivação e Problema

Com a criação dos novos formulários e telas do módulo de Medicamentos na TASK-409:

- **`MedicationCreateView.vue`** (baseado em `tmp/Cadastrar Medicamento.html`): introduziu campos de dosagem padrão, lote, validade, condições de armazenamento, tipo de retenção de receita e instruções.
- **`ScheduleCreateView.vue`** (baseado em `tmp/Medicamento-Criar Agendamento.html`): introduziu via intravenosa e parâmetros detalhados de duração e frequência.

Atualmente, o banco de dados e a API de `Medication` em `api/` ainda não possuem colunas para armazenar esses novos dados (ex.: `dosage`, `storage_conditions`, `lot_number`, `expiration_date`, `prescription_type`, `instructions`), fazendo com que o frontend descarte esses valores no envio ou cause incompatibilidade de enums.

---

## Escopo da Tarefa

### 1. Backend (`api/`)

#### A. Migration

Criar nova migration para adicionar os campos estendidos à tabela `medications`:

- `dosage`: `string('dosage')->nullable()` (ex: `"50mg"`, `"20 gotas/ml"`)
- `storage_conditions`: `string('storage_conditions')->nullable()` (ex: `"ambient"`, `"refrigerated"`, `"protect_light"`)
- `lot_number`: `string('lot_number')->nullable()` (ex: `"LT-2026-001"`)
- `expiration_date`: `date('expiration_date')->nullable()`
- `prescription_type`: `string('prescription_type')->nullable()` (ex: `"standard"`, `"special_control"`, `"antimicrobial"`)
- `instructions`: `text('instructions')->nullable()`

_(Opcional / Recomendado)_: Expandir o enum de vias em `PrescriptionRoute` (`api/app/Enums/PrescriptionRoute.php` e tabela `prescriptions`) para incluir `intravenous`.

#### B. Model & Enums

- **`api/app/Models/Medication.php`**:
  - Adicionar ao `$fillable`:
    ```php
    'dosage',
    'storage_conditions',
    'lot_number',
    'expiration_date',
    'prescription_type',
    'instructions',
    ```
  - Adicionar ao `casts()`:
    ```php
    'expiration_date' => 'date',
    ```

#### C. Requests de Validação

- **`api/app/Http/Requests/StoreMedicationRequest.php`** e **`UpdateMedicationRequest.php`**:
  - Adicionar regras de validação em inglês:
    - `'dosage' => ['nullable', 'string', 'max:100']`
    - `'storage_conditions' => ['nullable', 'string', 'max:100']`
    - `'lot_number' => ['nullable', 'string', 'max:100']`
    - `'expiration_date' => ['nullable', 'date']`
    - `'prescription_type' => ['nullable', 'string', 'max:100']`
    - `'instructions' => ['nullable', 'string', 'max:1000']`

#### D. Resource

- **`api/app/Http/Resources/MedicationResource.php`**:
  - Expor no JSON os novos campos:
    ```php
    'dosage' => $this->dosage,
    'storage_conditions' => $this->storage_conditions,
    'lot_number' => $this->lot_number,
    'expiration_date' => $this->expiration_date?->format('Y-m-d'),
    'prescription_type' => $this->prescription_type,
    'instructions' => $this->instructions,
    ```

#### E. Testes Pest (`api/tests/Feature/MedicationTest.php`)

- Cobrir a criação e atualização de medicamentos enviando os novos campos.
- Validar que um usuário da Instituição A não altera ou acessa medicamentos da Instituição B (isolamento multi-tenant).
- Testar auditoria de acesso/modificação conforme regras da arquitetura.

---

### 2. Frontend (`web/`)

#### A. Tipagem e Camada de API (`web/src/modules/medications/api.ts`)

- Atualizar as interfaces `Medication` e `MedicationPayload` com os novos campos opcionais:
  ```ts
  export interface Medication {
    id: number;
    facility_id: number;
    name: string;
    active_ingredient?: string | null;
    form?: string | null;
    dosage?: string | null;
    stock_quantity: number;
    stock_unit: string;
    minimum_stock_threshold: number;
    storage_conditions?: string | null;
    lot_number?: string | null;
    expiration_date?: string | null;
    prescription_type?: string | null;
    instructions?: string | null;
    status: "active" | "discontinued" | "inactive";
    created_at?: string;
    updated_at?: string;
  }
  ```

#### B. Formulário de Cadastro (`web/src/modules/medications/views/MedicationCreateView.vue`)

- Atualizar a função `submit()` para enviar o payload completo com os novos campos mapeados:
  ```ts
  await createMedication({
    name: form.name.trim(),
    active_ingredient: form.active_ingredient.trim() || null,
    form: form.pharmaForm || null,
    dosage: form.dosage.trim() || null,
    stock_quantity: Number(form.stock_quantity),
    stock_unit: form.stock_unit,
    minimum_stock_threshold: Number(form.minimum_stock_threshold),
    storage_conditions: form.storage || null,
    prescription_type: form.prescription_type || null,
    instructions: form.instructions.trim() || null,
    status: form.active ? "active" : "inactive",
  });
  ```

#### C. Formulário de Agendamento (`web/src/modules/medications/views/ScheduleCreateView.vue`)

- Garantir que o valor selecionado no campo de via (`route`) envie os valores em inglês esperados pelo backend (`oral`, `subcutaneous`, `intramuscular`, `intravenous`, `topical`, `other`).

#### D. Testes Vitest (`web/`)

- Atualizar os testes unitários em `web/src/modules/medications/__tests__/MedicationCreateView.test.ts` para verificar o envio dos novos campos.
- Garantir que `npm run test` passe 100%.

---

## Critérios de Aceite

1. **Backend (Pest)**:
   - [x] Migration executada sem erros no MySQL/SQLite.
   - [x] `StoreMedicationRequest` valida corretamente os novos campos.
   - [x] `MedicationResource` serializa todos os novos campos no payload JSON.
   - [x] Todos os testes Pest passam: `docker compose exec api php artisan test --filter=Medication`.
2. **Frontend (Vitest)**:
   - [x] `MedicationCreateView.vue` envia `dosage`, `storage_conditions`, `prescription_type`, `instructions` no payload.
   - [x] Formulários validam inputs obrigatórios e tratam erros de API de forma amigável.
   - [x] Todos os testes Vitest passam: `npm run test`.
   - [x] Linter e build passam sem warnings: `npm run lint && npm run build`.

---

## O que NÃO fazer

- Não remova ou altere regras de isolamento multi-tenant (`facility_id`). O `facility_id` continua sendo derivado obrigatoriamente do usuário autenticado no backend.
- Não utilize valores ou nomes de colunas em português na API ou banco de dados (sempre em inglês: `storage_conditions`, `lot_number`, `expiration_date`, etc.).
- Não quebre os endpoints existentes de prescrições e agendamentos.
