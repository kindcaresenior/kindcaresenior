# Arquitetura — Repouso Care

## Visão geral

```
                ┌─────────────────────┐
                │   Vue 3 SPA (web)    │
                │  Pinia + Vue Router  │
                └──────────┬───────────┘
                           │ HTTPS / JSON (Sanctum token)
                ┌──────────▼───────────┐
                │   Laravel API (api)  │
                │  Controllers/Requests│
                │  Policies (RBAC)     │
                │  Services            │
                └──────────┬───────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                   ▼
 ┌─────────────┐   ┌───────────────┐   ┌───────────────┐
 │   MariaDB   │   │ Queue (Redis) │   │ Storage (S3/  │
 │  (dados)     │   │ (alertas,     │   │  local disk)  │
 │              │   │  notificações)│   │  fotos, docs  │
 └─────────────┘   └───────────────┘   └───────────────┘
```

## Camadas do backend (Laravel)

- **Controllers/Api**: finos, só orquestram Request → Service → Resource.
- **Http/Requests**: validação de entrada (FormRequest por endpoint).
- **Models**: Eloquent, com relacionamentos explícitos e casts.
- **Policies**: uma policy por model sensível (ResidentPolicy, HealthRecordPolicy,
  MedicationPolicy...) — nunca checar papel "na mão" dentro do controller.
- **Services**: regra de negócio que não é responsabilidade do model
  (ex.: cálculo de estoque de medicamento, geração de alerta).
- **Resources**: formatação de resposta JSON (evita vazar campos internos).

## Módulos e domínios (bounded contexts)

| Módulo | Entidades principais | Observação |
|---|---|---|
| Residentes | Resident, EmergencyContact | base para os demais módulos |
| Prontuário | HealthRecord, Allergy, NursingNote | dado sensível — auditoria obrigatória |
| Medicamentos | Medication, Prescription, MedicationSchedule, StockAlert | gera jobs de fila para alertas |
| Escalas | Shift, ShiftAssignment, TimeClockEntry | cuidador ↔ residente ↔ turno |
| Portal Familiar | FamilyMember, ResidentUpdate, ResidentPhoto | somente-leitura + notificação |
| Auditoria | AuditLog | transversal a todos os módulos acima |

## Autenticação e autorização

- **Sanctum**, somente por token (`Authorization: Bearer`). A API não aceita sessão por cookie.
- Cada login é um token próprio, que vence com 12 horas sem uso ou 7 dias após o login. Prazos em `AUTH_SESSION_IDLE_MINUTES` e `AUTH_SESSION_MAX_MINUTES`; regra em `App\Support\SessionLifetime`.
- **Papéis (roles)** via Spatie Laravel-Permission:
  - `admin`: gestão institucional, usuários, configurações.
  - `enfermeiro`: prontuário completo, prescrições, evolução.
  - `cuidador`: leitura de prontuário relevante, registro de administração de medicamento,
    ponto/escala.
  - `familiar`: acesso somente-leitura ao portal do residente vinculado.
- Toda rota sensível passa por Policy, não por checagem manual de `role` no controller.

## Auditoria (LGPD)

Toda leitura/escrita em `HealthRecord`, `Allergy`, `NursingNote`, `Medication*`
dispara um evento assíncrono (`RecordAccessed`, `RecordModified`) que grava em
`audit_logs` (quem, o quê, quando, IP). Isso é modelado desde a Fase 0 mesmo que
a UI de consulta de auditoria só apareça na Fase 5.

## Frontend (Vue)

- Um diretório por módulo em `src/modules/*`, cada um com suas próprias
  `views`, `components`, `store` (Pinia) e `api.ts` (client do módulo).
- `src/shared` para componentes de UI genéricos (tabela, modal, formulário) e
  composables (ex.: `useAuth`, `usePermission`).
- Comunicação com a API sempre via um client HTTP central (`src/shared/http.ts`)
  com interceptor de erro e token.

## Ambientes

- **Local/dev**: Docker Compose para API, MariaDB e Redis. O frontend roda no host.
  O MariaDB 10.11 é o padrão, configurável com `MARIADB_VERSION`. No Laravel,
  `DB_CONNECTION=mysql` seleciona a conexão usada para o MariaDB e
  `DB_HOST=mysql` aponta para o serviço do Compose.
- **CI**: lint e testes (Pest e Vitest) em cada PR. A suíte padrão do Pest
  usa SQLite em memória.
