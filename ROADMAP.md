# Roadmap — Repouso Care

Cada fase tem tarefas detalhadas em `docs/agent-tasks/fase-N-*/`. Uma fase só deve
começar quando a fase anterior tiver os critérios de aceite atendidos — isso mantém
os agentes trabalhando sobre uma base estável.

## Fase 0 — Fundação
Objetivo: repositório rodável, autenticação e RBAC funcionando, sem nenhuma
funcionalidade de negócio ainda.

- [x] TASK-001: Scaffold do projeto Laravel (`api/`) + Docker Compose (mysql, redis)
- [x] TASK-002: Scaffold do projeto Vue 3 + Vite (`web/`) com router e Pinia
- [x] TASK-003: Instalar e configurar Sanctum (login/logout/me)
- [x] TASK-004: Instalar Spatie Permission + seed dos papéis (admin, enfermeiro, cuidador, familiar)
- [x] TASK-005: CRUD de instituição (Facility) e usuário (User) vinculado a papel
- [x] TASK-006: Middleware/Policy base + tela de login no Vue
  - Backend: BasePolicy, AuthServiceProvider, Handler 401/403, rate limit throttle:6,1, 45 Pest tests passing
  - Frontend: Login flow, usePermission composable, route guards, AppLayout header (build-compatible)
- [x] TASK-007: CI (GitHub Actions): lint + Pest + Vitest
  - .github/workflows/backend.yml e frontend.yml com path optimization
  - Badges no README.md, documentação de proteção de branch

## Fase 1 — Residentes e Prontuário básico
- [x] TASK-101: Model + migration `Resident`
- [ ] TASK-102: API CRUD de `Resident` (com Policy)
- [ ] TASK-103: Tela Vue: listagem e cadastro de residente
- [ ] TASK-104: Model + migration `Allergy` (N:N com Resident)
- [ ] TASK-105: Model + migration `HealthRecord` (histórico de saúde)
- [ ] TASK-106: Model + migration `NursingNote` (evolução diária de enfermagem)
- [ ] TASK-107: Auditoria: evento `RecordAccessed`/`RecordModified` + tabela `audit_logs`
- [ ] TASK-108: Tela Vue: ficha do residente (alergias, histórico, evoluções)

## Fase 2 — Gestão de Medicamentos
- [ ] TASK-201: Model + migration `Medication` (catálogo + estoque)
- [ ] TASK-202: Model + migration `Prescription` (residente ↔ medicamento ↔ posologia)
- [ ] TASK-203: Model + migration `MedicationSchedule` (horários gerados a partir da prescrição)
- [ ] TASK-204: Job de fila: alerta de estoque baixo
- [ ] TASK-205: Job de fila: alerta de horário de medicação
- [ ] TASK-206: Tela Vue: agenda de medicação do dia (por residente/turno)
- [ ] TASK-207: Tela Vue: gestão de estoque e prescrições

## Fase 3 — Escalas e Ponto
- [ ] TASK-301: Model + migration `Shift` e `ShiftAssignment`
- [ ] TASK-302: Model + migration `TimeClockEntry` (registro de ponto)
- [ ] TASK-303: API de geração/consulta de escala semanal
- [ ] TASK-304: Tela Vue: quadro de escala (calendário por cuidador)
- [ ] TASK-305: Tela Vue: bater ponto (com geolocalização opcional)

## Fase 4 — Portal do Familiar
- [ ] TASK-401: Model + migration `FamilyMember` (vínculo com Resident, acesso restrito)
- [ ] TASK-402: Model + migration `ResidentUpdate` (texto) e `ResidentPhoto`
- [ ] TASK-403: API somente-leitura para familiar (escopada ao(s) residente(s) vinculado(s))
- [ ] TASK-404: Notificação (e-mail/push) de nova atualização
- [ ] TASK-405: Tela Vue: painel do familiar (feed de atualizações e fotos)

## Fase 5 — Observabilidade e conformidade
- [ ] TASK-501: Tela de consulta de audit log (admin)
- [ ] TASK-502: Exportação de dados do residente (LGPD, portabilidade)
- [ ] TASK-503: Rotina de anonimização/retenção de dados de residentes inativos
- [ ] TASK-504: Backups automatizados do banco + teste de restauração
- [ ] TASK-505: Monitoramento (logs estruturados, health-check endpoint)

## Depois do MVP (ideias, não priorizadas)
- Aplicativo mobile para cuidadores (React Native ou Flutter)
- Integração com fornecedores de medicamento (pedido automático)
- Módulo financeiro (mensalidades, notas fiscais)
- Relatórios regulatórios (ANVISA/vigilância sanitária)
