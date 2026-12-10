# Tarefas do Kalea Senior

Bem-vindo ao repositório de tarefas do **Kalea Senior**. Este diretório contém as specificações de todas as tarefas do projeto, organizadas por funcionalidade.

## Sumário

### Módulo de Funcionários (Funcionários)

> **Status:** Em desenvolvimento (MVP)

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-505](completed/TASK-505-funcionarios-module-structure.md) | Estrutura do módulo (rotas, store, API) | **Concluída** | `feature/TASK-505-funcionarios-module-structure` |
| [TASK-506](completed/TASK-506-employee-list-view.md) | Tela de listagem | **Concluída** | `feature/TASK-506-employee-list-view` |
| [TASK-507](completed/TASK-507-employee-form.md) | Formulário de cadastro e edição | **Concluída** | `feature/TASK-507-employee-form` |
| [TASK-508](completed/TASK-508-employee-detail-view.md) | Ficha de detalhes | **Concluída** | `feature/TASK-508-employee-detail-view` |

#### Resumo das Tarefas

- **TASK-505**: Cria a estrutura do módulo `funcionarios` no frontend, incluindo `api.ts`, `store.ts` (Pinia) e `types.ts`. Define as rotas (`/funcionarios`, `/funcionarios/novo`, etc.) no `router/index.ts`, atualiza a sidebar e os breadcrumbs. **Pré-requisito para TASK-506, 507, 508.**
- **TASK-506**: Implementa a view de listagem de funcionários. Inclui tabela com avatar, nome, email, cargo e status, além de filtros por nome/email e cargo. Trata estados de loading e lista vazia.
- **TASK-507**: Implementa o formulário de cadastro e edição de funcionários. O formulário é reutilizável para ambos os modos e inclui validação client-side e persistência via API.
- **TASK-508**: Implementa a ficha de detalhes do funcionário, mostrando todas as informações cadastrais e permitindo a alteração de status (Ativo/Inativo).

#### Dependências

```
TASK-505
   ├── TASK-506
   ├── TASK-507
   └── TASK-508
```

---

### Módulo de Escala de Funcionários (Staff Schedule)

> **Status:** Backend (701, 702, 704) e frontend (703) implementados. A série **7xx** evita colisão com os números 401–413 de outros módulos.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-701](completed/TASK-701-staff-shift-api.md) | Model, migration e API de blocos de escala (`StaffShift`) | **Concluída** | `feature/TASK-701-staff-shift-api` |
| [TASK-702](completed/TASK-702-staff-coverage-api.md) | Serviço de cobertura diária e cópia de escalas | **Concluída** | `feature/TASK-702-staff-coverage-api` |
| [TASK-704](completed/TASK-704-staff-schedule-cycle.md) | Ciclo de 1 ou 2 semanas: incorpora a escala **12x36** | **Concluída** | `feature/TASK-704-staff-schedule-cycle` |
| [TASK-703](completed/TASK-703-frontend-staff-weekly-schedule.md) | Frontend: grade horária semanal (Semana A/B) | **Concluída** | `feature/TASK-703-frontend-staff-weekly-schedule` |

> **Por que a TASK-704 existe:** as tarefas 701 e 702 modelaram uma grade semanal fixa, que atende 5x2 e 6x1 mas não a 12x36 (dia sim, dia não: os dias de trabalho se invertem a cada semana e o padrão só se repete a cada 14 dias). A 704 adiciona o ciclo por funcionário e a semana do ciclo em cada bloco. Deve ser concluída antes da 703.

### Módulo de Botão SOS e Emergências

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-705](completed/TASK-705-emergency-backend.md) | Backend: contatos de emergência e lista de plantão médico | Concluída | `feature/TASK-705-emergency-backend` |
| [TASK-706](completed/TASK-706-emergency-frontend.md) | Frontend: contatos, lista de plantão e novos papéis ([prompts do Stitch](completed/TASK-706-stitch-prompts.md)) | Concluída | `feature/TASK-706-emergency-frontend` |
| [TASK-707](completed/TASK-707-sos-panel.md) | Painel de resposta rápida em `/sos`, com busca de contatos por residente | Concluída | `feature/TASK-707-sos-panel` |
| [TASK-709](completed/TASK-709-facility-assignment.md) | Admin escolhe a unidade de usuários e funcionários | Concluída | `feature/TASK-709-facility-assignment` |
| [TASK-710](completed/TASK-710-sos-pending-items.md) | Pendências do SOS: endereço da unidade, usuário sem unidade, médicos particulares na escala e ajustes da revisão | Concluída | `feature/TASK-710-sos-pending-items` |
| [TASK-711](completed/TASK-711-wings-management.md) | Gestão de alas: tela por unidade, ala do funcionário na própria unidade e ala opcional do residente | Concluída | `feature/TASK-711-wings-management` |
| [TASK-712](completed/TASK-712-facility-form.md) | Novo cadastro de unidades a partir do template, com dados jurídicos, endereço, contato, capacidade e vínculo de alas | Concluída | `feature/TASK-712-facility-form` |
| [TASK-713](completed/TASK-713-wing-assignment-guards.md) | Proteções na atribuição de alas: ala inativa na edição e mudança de status concorrente ao desvínculo | Concluída | `feature/TASK-713-wing-assignment-guards` |
| [TASK-714](completed/TASK-714-facility-list.md) | Nova listagem de unidades: resumo da rede, filtros, ocupação de leitos, paginação e confirmação ao excluir | Concluída | `feature/TASK-714-facility-list` |

> **Ordem:** a TASK-711 depende da TASK-709; a TASK-712 depende das TASK-709, TASK-710 e TASK-711; a TASK-713 depende da TASK-712; a TASK-714 depende da TASK-712.

### Módulo de Medicações: baixa de estoque e integridade dos agendamentos

> **Convenção:** tarefas de **API** e de **Web** ficam em arquivos separados, e a **API sempre vem primeiro**. A tarefa de frontend depende da de API mergeada e parte de uma base que já a contém.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-715](completed/TASK-715-medication-stock-and-schedule-integrity.md) | **API:** `dose_quantity`, baixa automática de estoque na administração, transições estritas, proteção contra corrida (job de atraso e sync) e auditoria | **Concluída (mergeada na `develop`, `37e0166`)** | `feature/TASK-715a-dose-quantity-stock-and-transitions` |
| [TASK-716](completed/TASK-716-frontend-dose-quantity-and-administration.md) | **Web:** campo "quantidade por dose" no formulário de prescrição e tratamento dos novos erros 422/409 | **Concluída (mergeada na `develop`, `e2418d1`)** | `feature/TASK-716-frontend-dose-quantity-and-administration` |
| [TASK-717](completed/TASK-717-stock-entry-atomic-delta.md) | **API:** entrada de estoque por delta atômico (`POST /medications/{id}/stock-entries`) e trava otimista (`expected_stock_quantity`) no ajuste absoluto | **Concluída** (mergeada na `develop`, `722a21c`) | `feature/TASK-717-stock-entry-atomic-delta` |
| [TASK-718](completed/TASK-718-frontend-stock-entry-and-medication-edit.md) | **Web:** telas de entrada de estoque e de edição no novo contrato, e correção do interruptor que impedia descontinuar medicamento (`inactive` → `discontinued`) | **Concluída** (mergeada na `develop`, `bef2f31`). A paginação do catálogo (web) da [ISSUE-003](../issues/ISSUE-003-catalogo-medicamentos-so-primeira-pagina.md) foi feita aqui; falta o desempate de ordenação na API | `feature/TASK-718-frontend-stock-entry-and-medication-edit` |
| [TASK-730a](completed/TASK-730a-initial-stock-entry-api.md) | **API:** estoque inicial do cadastro do medicamento registrado pelo serviço de entrada de estoque; lote, validade e armário obrigatórios quando a quantidade é maior que 0 | **Concluída** (merge `441682c` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-730a-initial-stock-entry-api` |
| [TASK-730b](completed/TASK-730b-initial-stock-entry-web.md) | **Web:** interruptor "Registrar entrada de estoque" no cadastro (desligado: quantidade 0 e somente leitura; ligado: quantidade, lote, validade e armário obrigatórios) | **Concluída** (merge `9dd7af2` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-730b-initial-stock-entry-web` |
| [TASK-731a](completed/TASK-731a-storage-locations-api.md) | **API:** Armário Geral para cada instituição, bloqueio (409) da exclusão e da desativação de armário com medicamentos ou do último armário ativo, e realocação dos medicamentos | **Concluída** (merge `4e391c7` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-731a-storage-locations-api` |
| [TASK-731b](completed/TASK-731b-storage-locations-web.md) | **Web:** contagem de medicamentos por armário, ação "Mover medicamentos", desativação bloqueada com vínculos e modal de exclusão com realocação | **Concluída** (merge `c68ff1f` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-731b-storage-locations-web` |
| [TASK-732](completed/TASK-732-stock-entry-remove-unavailable-fields.md) | **Web:** remover da entrada de estoque os campos sempre desabilitados (data de fabricação, fornecedor, nota fiscal e observações), que a API não grava | **Concluída** (merge `a2a9353` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-732-stock-entry-remove-unavailable-fields` |
| [TASK-733a](completed/TASK-733a-stock-movements-api.md) | **API:** histórico de movimentações de estoque (entrada, estoque inicial, ajuste, baixa por dose e troca de unidade) gravado na mesma transação, e saldo inicial de cada medicamento no deploy | **Concluída** (merge `f0ee9b9` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-733a-stock-movements-api` |
| [TASK-733b](completed/TASK-733b-stock-movements-report-api.md) | **API:** relatório de movimentações com filtros, paginação, totais por medicamento e unidade, CSV, isolamento e auditoria | **Concluída** (merge `cc71c94` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-733b-stock-movements-report-api` |
| [TASK-733c](completed/TASK-733c-stock-movements-report-web.md) | **Web:** tela do relatório de movimentações em `/reports`, com início do histórico, filtros, resumo e exportação | **Concluída** (merge `c26c61c` na `develop`). Publicada na Hostinger (`c26c61c`). | `feature/TASK-733c-stock-movements-report-web` |

> **Ordem:** TASK-715 → TASK-716 e TASK-715 → TASK-717 → TASK-718 (todas concluídas e na `develop`). TASK-730a → TASK-730b; TASK-731a → TASK-731b (as duas duplas são independentes). TASK-733a → TASK-733b → TASK-733c. Todas concluídas e publicadas.
> **Publicação:** seguir o plano coordenado da TASK-715. Preparar os pares 715/716 e 717/718 antes de publicar, interromper escritas durante a troca e atualizar clientes abertos. A proteção do saldo contra sobrescrita só fica completa com 717/718; não liberar o estado intermediário com baixas e edição absoluta concorrentes.

---

### Módulo de Residentes (Residentes)

| Tarefa | Título | Status |
|--------|--------|--------|
| [TASK-101](completed/TASK-101-model-resident.md) | Modelo de Residente | Concluída |
| [TASK-102](completed/TASK-102-api-crud-resident.md) | API CRUD de Residentes | Concluída |
| [TASK-103](completed/TASK-103-tela-vue-resident.md) | Tela Vue de Residente | Concluída |
| [TASK-108](completed/TASK-108-resident-detail-view.md) | Visualização Detalhada do Residente | Concluída |
| [TASK-401](completed/TASK-401-resident-list-view) | Tela de Listagem do Residente | Concluída |
| [TASK-402](completed/TASK-402-resident-empty-state) | Estado Vazio do Residente | Concluída |
| [TASK-403](completed/TASK-403-resident-care-status.md) | Status de Cuidados do Residente | Concluída |
| [TASK-408](completed/TASK-408-resident-medications-tab.md) | Aba de Medicações do Residente | Concluída |
| [TASK-409](completed/TASK-409-medications-view.md) | Visualização de Medicações | Concluída |
| [TASK-501](completed/TASK-501-resident-domain-model.md) | Modelo de Domínio do Residente | Concluída |
| [TASK-FIX-RESIDENT-DETAIL-TABS-005](completed/TASK-FIX-RESIDENT-DETAIL-TABS-005-load-and-save.md) | Carregamento e Salvamento das Abas do Detalhe | Concluída |

### Módulo de Dashboard

| Tarefa | Título | Status |
|--------|--------|--------|
| [TASK-FIX-DASHBOARD-006](completed/TASK-FIX-DASHBOARD-006-data.md) | Dados Reais do Dashboard | Concluída |

### Módulo de Saúde (Saúde)

| Tarefa | Título | Status |
|--------|--------|--------|
| [TASK-104](completed/TASK-104-allergy.md) | Alergias | Concluída |
| [TASK-105](completed/TASK-105-health-record.md) | Prontuários de Saúde | Concluída |
| [TASK-106](completed/TASK-106-nursing-note.md) | Notas de Enfermagem | Concluída |
| [TASK-720](completed/TASK-720-vital-signs-api.md) | Sinais vitais estruturados (API): tabela `vital_signs`, gravação junto da evolução, leitura e importação das notas antigas | **Concluída** (mergeada na `develop`, `25623f4`) | `feature/TASK-720-vital-signs-api` |
| [TASK-721](completed/TASK-721-vital-signs-web.md) | Sinais vitais estruturados (frontend): formulário, lista da nota e card da ficha | **Concluída** (mergeada na `develop`, `2c24759`) | `feature/TASK-721-vital-signs-web` |
| [TASK-719](completed/TASK-719-daily-nursing-evolution.md) | Evolução Diária dos Residentes: painel do dia com pendentes e registro rápido pelo celular | **Concluída** (mergeada na `develop`, `d51980b`) | `feature/TASK-719-daily-nursing-evolution` |
| [TASK-722a](completed/TASK-722a-nursing-evolution-report-api.md) | Relatório de Evoluções de Enfermagem (API): listagem por período no fuso do sistema, resumo, CSV do índice com proteção contra fórmulas, policy e auditoria | **Concluída** (mergeada na `develop`, `3f643f4`) | `feature/TASK-722a-nursing-evolution-report-api` |
| [TASK-722b](completed/TASK-722b-nursing-evolution-report-web.md) | Relatório de Evoluções de Enfermagem (frontend): tela com filtros e linha expandível, e acesso do `caregiver` ao hub | **Concluída** (E2E pendente) | `feature/TASK-722b-nursing-evolution-report-web` |

### Peso e Relatório de Evolução do Residente

> Recortes pequenos para facilitar o review. Os templates do Stitch são só referência visual: a tela usa os dados que a API tem.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-723a](completed/TASK-723a-weight-api.md) | Registro de peso (API): tabela imutável, registro, histórico e peso atual | **Concluída** | `feature/TASK-723a-weight-api` |
| [TASK-723b](completed/TASK-723b-weight-invalidation-api.md) | Registro de peso (API): marcação de erro com motivo e correção atômica | **Concluída** | `feature/TASK-723b-weight-invalidation-api` |
| [TASK-723c](completed/TASK-723c-weight-web.md) | Registro de peso (frontend): card na ficha e formulário | **Concluída** | `feature/TASK-723c-weight-web` |
| [TASK-723d](completed/TASK-723d-weight-history-web.md) | Registro de peso (frontend): histórico, marcação de erro e correção | **Concluída** | `feature/TASK-723d-weight-history-web` |
| [TASK-724a](completed/TASK-724a-resident-evolution-overview-api.md) | Relatório do residente (API): identificação e resumo do período | **Concluída** | `feature/TASK-724a-resident-evolution-overview-api` |
| [TASK-724b](completed/TASK-724b-resident-evolution-charts-api.md) | Relatório do residente (API): séries dos gráficos | **Concluída** | `feature/TASK-724b-resident-evolution-charts-api` |
| [TASK-724c](completed/TASK-724c-resident-evolution-medication-api.md) | Relatório do residente (API): medicação no período | **Concluída** | `feature/TASK-724c-resident-evolution-medication-api` |
| [TASK-724d](completed/TASK-724d-resident-evolution-web.md) | Relatório do residente (frontend): tela, filtros, identificação e cards | **Concluída** | `feature/TASK-724d-resident-evolution-web` |
| [TASK-724e](completed/TASK-724e-resident-evolution-charts-web.md) | Relatório do residente (frontend): gráficos em SVG | **Concluída** | `feature/TASK-724e-resident-evolution-charts-web` |
| [TASK-724f](completed/TASK-724f-resident-evolution-medication-notes-web.md) | Relatório do residente (frontend): medicação e histórico de evoluções | **Concluída** | `feature/TASK-724f-resident-evolution-medication-notes-web` |
| [TASK-724g](completed/TASK-724g-resident-evolution-export.md) | Relatório do residente: exportação CSV | **Concluída** | `feature/TASK-724g-resident-evolution-export` |

#### Dependências

```
TASK-723a ─┬─ TASK-723b ─┬─ TASK-723d
           └─ TASK-723c ─┘
TASK-723b ── TASK-724a ─┬─ TASK-724b ── TASK-724e
                        ├─ TASK-724c ── TASK-724f
                        └─ TASK-724d ─┬─ TASK-724e
                                      ├─ TASK-724f
                                      └─ TASK-724g (também depende da 724b)
```

### Nova Prescrição Dietética em página

> A prescrição sai do modal e ganha página própria, em recortes pequenos: primeiro as correções visuais, depois a extração das etapas sem mudança de comportamento, a página e o ajuste de layout.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-725a](completed/TASK-725a-prescription-wizard-fixes.md) | Prescrição: botão Remover legível e espaçamento dos campos | Concluída | `feature/TASK-725a-prescription-wizard-fixes` |
| [TASK-725b](completed/TASK-725b-prescription-wizard-steps.md) | Prescrição: etapas e rascunho fora do modal (sem mudança visível) | Concluída | `feature/TASK-725b-prescription-wizard-steps` |
| [TASK-725c](completed/TASK-725c-prescription-page.md) | Prescrição: página própria, aviso de alterações não salvas | Concluída | `feature/TASK-725c-prescription-page` |
| [TASK-725d](completed/TASK-725d-prescription-page-layout.md) | Prescrição: indicador de etapas e layout no celular | Concluída | `feature/TASK-725d-prescription-page-layout` |

#### Dependências

```
TASK-725a ── TASK-725b ── TASK-725c ── TASK-725d
```

### Prescrição Dietética: visualização, nova versão e encerramento

> Depois da TASK-725, a prescrição é criada numa página, mas não há onde vê-la nem alterá-la. Alterar cria uma **nova versão** (a anterior fica no histórico como encerrada), em vez de editar no lugar.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-726a](completed/TASK-726a-prescription-view.md) | Prescrição: visualização e histórico do residente | Concluída | `feature/TASK-726a-prescription-view` |
| [TASK-726b](completed/TASK-726b-prescription-new-version.md) | Prescrição: nova versão a partir da ativa | Concluída | `feature/TASK-726b-prescription-new-version` |
| [TASK-726c](completed/TASK-726c-prescription-close.md) | Prescrição: encerrar sem substituir e restringir o `PUT` | Concluída | `feature/TASK-726c-prescription-close` |

#### Dependências

```
TASK-726a ─┬─ TASK-726b
           └─ TASK-726c
```

### SeniorNutri: vigência, alergias, cozinha e navegação

> Revisão do módulo depois da TASK-726: uma dieta com início futuro entrava em uso no ato, o cuidador podia ver "sem alergias" quando a consulta falhava, o consolidado da cozinha contava residentes fora da casa, a hidratação usava o dia em UTC, a ingestão não ficava ligada à refeição e o perfil `kitchen` não chegava à produção pelo menu.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-727a](completed/TASK-727a-prescription-start-date.md) | Prescrição: vigência no POST (dia de referência do sistema, sem início futuro, sem `is_active`/`valid_until` do cliente) | Concluída | `feature/TASK-727a-prescription-start-date` |
| [TASK-727b](completed/TASK-727b-caregiver-allergies.md) | Cuidador: alergias em lote e sinalizadas quando indisponíveis | Concluída | `feature/TASK-727b-caregiver-allergies` |
| [TASK-727c](completed/TASK-727c-kitchen-hydration-day.md) | Cozinha: residentes ativos no consolidado; hidratação no dia local | Concluída | `feature/TASK-727c-kitchen-hydration-day` |
| [TASK-727d](completed/TASK-727d-meal-link-nutrition-menu.md) | Ingestão ligada à refeição prescrita e menu "Nutrição" por papel | Concluída | `feature/TASK-727d-meal-link-nutrition-menu` |

#### Dependências

A 727d usa o endpoint de dia e fuso do sistema da 727a para sugerir a refeição. A validação da ingestão e o menu da 727d podem avançar em paralelo. A 727b e a 727c são independentes. Ordem sugerida pela gravidade: 727a e 727b (segurança da dieta e das alergias), depois 727c e 727d. "Mostrar o que já foi registrado no dia" no modal de ingestão fica para depois da 727c.

**Pendências registradas:**

- E2E da TASK-727a (`nutrition-flow.spec.ts`) ainda não rodou: depende de `migrate:fresh --seed`.
- O relatório nutricional agrupa os dias de hidratação pela data UTC de `recorded_at` (`Reports/NutritionReportService.php`, ao montar `hydration_days_keys`). Resolvido na [TASK-728d](completed/TASK-728d-nutrition-report-local-day.md): os dias agora seguem o fuso do sistema.

### SeniorNutri: filtros clínicos, atualização do dashboard, histórico e relatório

> Comparação com as funcionalidades esperadas do módulo, depois da TASK-727: faltavam filtros por alergia e por risco na Visão Clínica (e os filtros valiam só para a página carregada), o dashboard não se atualizava sozinho, o `DELETE` da prescrição escondia registros do histórico e o relatório nutricional ainda usava o dia em UTC.

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-728a](completed/TASK-728a-clinical-filters.md) | Visão Clínica: filtros por alergia e por alertas do dashboard, sobre a lista inteira | Concluída | `feature/TASK-728a-clinical-filters` |
| [TASK-728b](completed/TASK-728b-dashboard-refresh.md) | Dashboard: atualização automática a cada 60 s com a aba visível | Concluída | `feature/TASK-728b-dashboard-refresh` |
| [TASK-728c](completed/TASK-728c-prescription-no-delete.md) | Prescrição: sem exclusão pela API (405) | Concluída | `feature/TASK-728c-prescription-no-delete` |
| [TASK-728d](completed/TASK-728d-nutrition-report-local-day.md) | Relatório nutricional: período e dias no fuso do sistema | Concluída | `feature/TASK-728d-nutrition-report-local-day` |

#### Dependências

As quatro são independentes. A 728a só usa endpoints que já existem (`GET /api/allergies` da TASK-727b e `GET /api/nutrition/dashboard`). A 728d resolve a pendência registrada na seção da TASK-727. O mínimo de refeições diárias exigido para ILPIs (RDC 502/2021) fica fora desta série até o texto vigente ser confirmado.

### Módulo de Medicações (Medicações)

| Tarefa | Título | Status |
|--------|--------|--------|
| [TASK-201](completed/TASK-201-medication.md) | Medicação | Concluída |
| [TASK-202](completed/TASK-202-prescription.md) | Prescrição | Concluída |
| [TASK-202 v2](completed/TASK-202-prescription v2.md) | Prescrição (v2) | Concluída |
| [TASK-203](completed/TASK-203-medication-schedule) | Agenda de Medicação | Concluída |
| [TASK-204](completed/TASK-204-stock-alert.md) | Alerta de Estoque | Concluída |
| [TASK-205](completed/TASK-205-overdue-medication-job.md) | Job de Medicação em Atraso | Concluída |
| [TASK-410](completed/TASK-410-medications-api-fields-sync.md) | Sincronização de Campos de API de Medicações | Concluída |
| [TASK-407](completed/TASK-407-nursing-notes-tab.md) | Aba de Notas de Enfermagem | Concluída |
| [TASK-FIX-MEDICATIONS-MOBILE-003](completed/TASK-FIX-MEDICATIONS-MOBILE-003-agenda-responsive.md) | Ajuste Mobile da Agenda | Concluída |

### Navegação e layout

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-734](completed/TASK-734-mobile-navigation-review.md) | **Revisão (só análise):** navegação mobile por papel — barra inferior, menu "Mais" e divergências com a sidebar; relatório com respostas e plano de implementação | Concluída — matriz por papel, 48 capturas e medição de toques com chegada confirmada ([relatório](../reviews/TASK-734-mobile-navigation-review.md)) | `docs/TASK-734-mobile-navigation-review` |
| [TASK-735](completed/TASK-735-mobile-menu-route-access.md) | **Web:** o menu (barra, "Mais" e sidebar) só mostra o que o papel abre, com visibilidade derivada de `meta.roles`; "Escalas" passa a abrir a escala de funcionários; `/usuarios` exige `admin` | Concluída (mergeada na `develop`, `1a7a3e5`) | `fix/TASK-735-mobile-menu-route-access` |
| [TASK-736](completed/TASK-736-home-by-role.md) | **Web:** tela inicial sem cartões de erro para cozinha, nutrição e familiar, com atalho para a área de cada papel | Concluída (mergeada na `develop`, `c799ca5`) | `fix/TASK-736-home-by-role` |
| [TASK-737](completed/TASK-737-mobile-shortcuts-and-polish.md) | **Web:** barra por papel, atalho de refeição/hidratação e ajustes visuais em 360 px | Concluída (mergeada na `develop`, `5c9164d`) | `feature/TASK-737-mobile-shortcuts` |
| [TASK-747](completed/TASK-747-double-scrollbar.md) | **Web:** barra de rolagem dupla e espaço vazio abaixo da sidebar em editar funcionário e editar usuário (`sr-only` fora da rolagem do `<main>`) | Concluída (mergeada na `develop`, `444a082`) | `fix/TASK-747-double-scrollbar` |
| [TASK-738](completed/TASK-738-assign-nutritionist-role.md) | **API + Web:** papéis de nutricionista e cozinha nos cadastros de usuário e de funcionário; só o admin cadastra funcionários; corrige a edição de funcionário que rebaixava o papel para cuidador | Concluída (mergeada na `develop`, `a600f8a`) | `feature/TASK-738-assign-nutritionist-role` |
| [TASK-739](completed/TASK-739-revoke-access-on-deactivation.md) | **API (segurança):** usuário desativado perde a sessão; desativar ou excluir funcionário tira o acesso do usuário ligado | Concluída (mergeada na `develop`, `b4f1bcb`) | `fix/TASK-739-revoke-access-on-deactivation` |
| [TASK-740](completed/TASK-740-employee-list-server-side.md) | **API + Web:** lista de funcionários com busca, filtros e paginação na API em ordem A–Z, sincronização de nome/e-mail do usuário com a ficha e correção do scanner de textos fixos | Concluída (mergeada na `develop`, `1eec907`) | `fix/TASK-740-employee-list-server-side` |
| [TASK-741](completed/TASK-741-wing-screens.md) | **API + Web:** botão e título do modal de ala no celular, com criação de ala na unidade selecionada no formulário de funcionário | Concluída (mergeada na `develop`, `be6c236`) | `fix/TASK-741-employee-wing-field` |
| [TASK-742](completed/TASK-742-link-user-to-employee.md) | **API + Web:** vínculo por e-mail confirmado por admin, preservação da senha existente e validação de conflitos de e-mail nos dois cadastros | Concluída (mergeada na `develop`, `8941ef8`) | `feature/TASK-742-link-user-to-employee` |

### Infraestrutura e Configuração (Infra/Scaffold)

| Tarefa | Título | Status |
|--------|--------|--------|
| [TASK-001](completed/TASK-001-scaffold-laravel.md) | Scaffolding Laravel | Concluída |
| [TASK-002](completed/TASK-002-scaffold-vue.md) | Scaffolding Vue | Concluída |
| [TASK-003](completed/TASK-003-sanctum-auth.md) | Autenticação Sanctum | Concluída |
| [TASK-004](completed/TASK-004.md) | Tarefa 4 | Concluída |
| [TASK-005](completed/TASK-005.md) | Tarefa 5 | Concluída |
| [TASK-006](completed/TASK-006.md) | Tarefa 6 | Concluída |
| [TASK-007](completed/TASK-007.md) | Tarefa 7 | Concluída |
| [TASK-012](completed/TASK-012-photo-upload.md) | Upload de Foto | Concluída |
| [TASK-107](completed/TASK-107-audit-log.md) | Log de Auditoria | Concluída |
| [TASK-502](completed/TASK-502-feature-boundaries.md) | Limites de Features | Concluída |
| [TASK-503](completed/TASK-503-auth-pinia-store.md) | Store de Autenticação Pinia | Concluída |
| [TASK-504](completed/TASK-504-shared-utils-refactor.md) | Refatoração de Utilitários Compartilhados | Concluída |
| [TASK-404](completed/TASK-404-photo-url-field.md) | Campo de URL de Foto | Concluída |
| [TASK-600](completed/TASK-600-i18n-frontend.md) | i18n no frontend (vue-i18n) — estudo e plano | Concluída (Fases 1–7) |
| [TASK-729](completed/TASK-729-hostinger-deploy.md) | Deploy na Hostinger (plano Business) por SSH e rsync, com scripts em `deploy/` | Concluída |

**Pendências registradas:**

- Tema escuro: os tokens do `@theme` (`web/src/style.css`) não têm variante escura e nenhuma tela usa `dark:`. O botão claro/escuro foi retirado do `AppTopbar` até existir uma task própria.
- Notificações: o sino foi retirado do `AppTopbar`; não há recurso de notificações no app.
- Central de ajuda: `/ajuda` (`web/src/modules/help/`) é só uma página "Em desenvolvimento", aberta pelo botão de ajuda do topo.

### Internacionalização do Frontend (i18n)

| Tarefa | Título | Status | Branch |
|--------|--------|--------|--------|
| [TASK-601](completed/TASK-601-i18n-bootstrap-shell.md) | Bootstrap: vue-i18n, shell e seletor de idioma | Concluída | `feat/i18n` |
| [TASK-602](completed/TASK-602-i18n-camada-shared.md) | Camada shared: erros da API, roles, datas | Concluída | `feat/i18n` |
| [TASK-603](completed/TASK-603-i18n-modulo-residentes.md) | i18n do módulo Residentes (referência do padrão) | Concluída | `feat/i18n` |
| [TASK-604](completed/TASK-604-i18n-modulo-medicacoes.md) | i18n do módulo de Medicações | Concluída | `feat/i18n` |
| [TASK-605](completed/TASK-605-i18n-usuarios-funcionarios-instituicoes.md) | i18n de Usuários/Funcionários/Instituições + máscaras via `v-mask` | Concluída | `feat/i18n` |
| [TASK-606](completed/TASK-606-i18n-home-historico-stores.md) | i18n do Home/Histórico, stores Pinia e telas públicas | Concluída | `feat/i18n` |
| [TASK-607](completed/TASK-607-i18n-fechamento-guardrails.md) | Fechamento: conformidade do backend, guardrails e documentação | Concluída | `feat/i18n` |
| [TASK-743](completed/TASK-743-medications-template-literals.md) | Quatro textos fixos nas telas de medicamentos, achados pela varredura de templates da TASK-740 | Concluída (mergeada na `develop`, `e249ea3`) | `fix/TASK-743-medications-template-literals` |
| [TASK-744](completed/TASK-744-hardcoded-text-audit.md) | **Revisão (só análise):** textos fixos que ainda escapam da varredura (atributos, strings curtas, texto montado em `.ts`, idioma fixo), com relatório, propostas de regra e plano de tasks | Concluída (mergeada na `develop`, `6e5e2c1`) — [relatório](../reviews/TASK-744-hardcoded-text-audit.md) revisado em 2026-11-30 | `docs/TASK-744-hardcoded-text-audit` |
| [TASK-745](completed/TASK-745-fix-static-attribute-texts.md) | **Web:** textos fixos em atributos (placeholders de CRM e telefone, `aria-label` de breadcrumbs), "+" duplicado em "Adicionar registro" e varredura de atributos estáticos | Concluída (mergeada na `develop`, `9d84da1`) | `fix/TASK-745-static-attribute-texts` |
| [TASK-746](completed/TASK-746-script-text-scan-rules.md) | **Web (teste):** varredura de textos fixos em `<script>` e `.ts` (acento, listas exibidas, comparações em português, textos provisórios), com exceções nomeadas para os casos em decisão | Concluída (mergeada na `develop`, `de6ebfc`) | `test/TASK-746-script-text-scan-rules` |
| [TASK-748](completed/TASK-748-allergy-suggestions-from-catalog.md) | **API + Web:** sugestões de alergia vindas do catálogo global da API, com os mesmos nomes exibidos no prontuário | Concluída (mergeada na `develop`, `db94c19`) | `fix/TASK-748-allergy-suggestions` |
| [TASK-749](completed/TASK-749-health-condition-icons.md) | **Web:** ícone do registro de saúde escolhido por trecho do texto ("depressão" ganha ícone de coração, "primário" ganha de rim) | Concluída (mergeada na `develop`, `673dcc1`) | `fix/TASK-749-health-condition-icons` |
| [TASK-750](completed/TASK-750-position-badge-code.md) | **API + Web:** cor do selo do cargo pelo código do cargo, não pelo nome | Concluída (mergeada na `develop`, `954015d`) | `fix/TASK-750-position-badge` |
| [TASK-751](completed/TASK-751-landing-repository-url.md) | **Web:** URL do repositório na página inicial por `VITE_REPOSITORY_URL`, com os links ocultos sem ela | Concluída (mergeada na `develop`, `01c9642`) | `fix/TASK-751-landing-repository-url` |
| [TASK-752](completed/TASK-752-landing-fixes.md) | **Web:** página inicial sem links mortos no rodapé (ocultos até a 754/755), "Acessar Portal" como botão principal, textos dos cards fiéis ao sistema, `<header>`/`<main>`/`aria-expanded` e descrição + Open Graph no `index.html` (`og:url`/`og:image` absolutos por `VITE_PUBLIC_URL`) | Concluída (mergeada na `develop`, `01c9642`, com a TASK-751) | `fix/TASK-751-landing-repository-url` |
| [TASK-753](completed/TASK-753-landing-content.md) | **Web:** landing focada na rotina das casas de repouso, com comparativo antes/depois, quatro benefícios, documentação, GitHub e comunidade conforme disponibilidade | Concluída (na `develop`, `ac79089`; em produção) | `feature/TASK-753-landing-content` |
| [TASK-754a](completed/TASK-754a-terms-of-use-page.md) | **Web:** página pública de Termos de Uso | Concluída (na `develop`, `4c0e38f`) | `feature/TASK-754a-terms-of-use` |
| [TASK-754b](completed/TASK-754b-privacy-page.md) | **Web:** página pública de Privacidade | Concluída (na `develop`, `fde547b`) | `feature/TASK-754b-privacy` |
| [TASK-755](completed/TASK-755-documentation-page.md) | **Web:** guia de uso público em `/documentacao`, também em `/ajuda` | Concluída (na `develop`, 755a, 755b e 755c) | — |
| [TASK-755a](completed/TASK-755a-guide-foundation.md) | **Web:** rotas, índice, componente do guia e a área Emergência como modelo | Concluída (na `develop`, `b58fdfd`) | `feature/TASK-755a-guide-foundation` |
| [TASK-755b](completed/TASK-755b-guide-screenshots.md) | **Web:** capturas da versão atual com dados de demonstração e o script que as gera | Concluída (na `develop`, `dfcbf0b`) | `feature/TASK-755b-guide-screenshots` |
| [TASK-755c](completed/TASK-755c-guide-content.md) | **Web:** conteúdo das outras seis áreas, por agentes Haiku com revisão | Concluída (na `develop`, `25f6f76`) | `feature/TASK-755c-guide-content` |
| [TASK-756](completed/TASK-756-change-own-password.md) | **API + Web:** alterar a própria senha em Configurações | Concluída (na `develop`, `d101b01`) | `feature/TASK-756-change-own-password` |
| [TASK-757](completed/TASK-757-forgot-password.md) | **API + Web:** recuperar a senha por e-mail a partir do login | Concluída (na `develop`, `2705382`) | `feature/TASK-757-forgot-password` |
| [TASK-758a](completed/TASK-758a-login-code-basic.md) | **API + Web:** código por e-mail no login depois do primeiro erro de senha, um login aberto por conta ([visão geral](completed/TASK-758-login-code-after-failure.md)) | Concluída (na `develop`, `420fb5e`) | `feature/TASK-758a-login-code-basic` |
| [TASK-758b](completed/TASK-758b-login-code-hardening.md) | **API + Web:** reenvio, limite diário e invalidação do código no login | Concluída (na `develop`, `ae250c8`) e homologada na primeira instalação | `feature/TASK-758b-login-code-hardening` |
| [TASK-758c](completed/TASK-758c-session-security.md) | **API + Web:** API somente por token; sessão vence com 12 horas sem uso ou 7 dias | Concluída (na `develop`, `d8f71fe`) | `feature/TASK-758c-session-expiration` |
| [TASK-758d](completed/TASK-758d-session-management.md) | **API + Web:** ver e encerrar as próprias sessões em Configurações | Concluída (na `develop`, `f74d7e6`) | `feature/TASK-758d-session-management` |
| [TASK-759](completed/TASK-759-faster-api-tests.md) | **API:** testes mais leves, com o banco migrado uma vez por processo e execução em paralelo | Concluída (na `develop`, `f987bd4`) | `feature/TASK-759-faster-api-tests` |
| [TASK-760](completed/TASK-760-admin-password-change-ends-sessions.md) | **API + Web:** encerrar as sessões da pessoa quando o administrador troca a senha dela | Concluída (na `develop`, `6eaa6cf`) | `feature/TASK-760-admin-password-change-ends-sessions` |
| [TASK-761](completed/TASK-761-caregiver-storage-locations-error.md) | **Web:** cuidador vê erro de permissão nas telas de medicamentos | Concluída (na `develop`, `62f0c73`) | `fix/TASK-761-caregiver-storage-locations-error` |
| [TASK-762](completed/TASK-762-pharmacy-edit-and-wing-label.md) | **Web:** esconder o editar da Farmácia de quem não pode editar, corrigir o texto do estoque nos cartões e corrigir "Ala Ala A" na ficha do residente | Concluída (na `develop`, `0c70532`) | `fix/TASK-762-pharmacy-edit-and-wing-label` |
| [TASK-763](completed/TASK-763-reports-history-fixes.md) | **Web:** texto da Ocupação, filtro de período do Estoque, acesso ao Histórico e "Novo Registro" para o cuidador | Concluída (na `develop`, `21bd622`) | `fix/TASK-763-reports-history-fixes` |
| [TASK-764](completed/TASK-764-suspend-prescription-error.md) | **API:** erro 500 ao suspender medicamento com horário fixo no MariaDB | Concluída (na `develop`, `a4da1ae`) | `fix/TASK-764-suspend-prescription-error` |
| [TASK-765](completed/TASK-765-facility-delete-protection.md) | **API + Web:** fechar instituição sem vínculos ativos, preservando o histórico | Concluída (na `develop`, `b81a938`); concorrência conferida em MariaDB (TASK-772) | `fix/TASK-765-facility-delete-protection` |
| [TASK-766](completed/TASK-766-medication-screens-fixes.md) | **Web:** unidade na entrada de estoque, unidade obrigatória no cadastro, locais no celular, lixeira só do administrador e botões de exportação sem ação | Concluída (na `develop`, `a954731`) | `fix/TASK-766-medication-screens-fixes` |
| [TASK-767](completed/TASK-767-user-password-and-dashboard-footer.md) | **Web:** confirmação obrigatória da senha de usuário e links vazios no rodapé do painel | Concluída (na `develop`, `455beff`) | `fix/TASK-767-user-password-and-dashboard-footer` |
| [TASK-768](completed/TASK-768-deleted-facility-history-report.md) | **API + Web:** consultar o histórico de instituições fechadas no relatório de Evoluções de Enfermagem (piloto) | Concluída (na `develop`, 768a e 768b) | `feature/TASK-768-deleted-facility-history-report` |
| [TASK-768a](completed/TASK-768a-closed-facility-history-api.md) | **API:** permissão `view closed facility history`, regra única na `ReportPolicy`, `facility_id` no relatório de Evoluções de Enfermagem, lista de unidades, busca de residentes, CSV e auditoria | Concluída (na `develop`, `9f9ecf6`) | `feature/TASK-768a-closed-facility-history-api` |
| [TASK-768b](completed/TASK-768b-closed-facility-history-web.md) | **Web:** seletor de instituição no relatório de Evoluções de Enfermagem, com unidades fechadas | Concluída (na `develop`, `0b8f11e`) | `feature/TASK-768b-closed-facility-history-web` |
| [TASK-769](TASK-769-resident-transfer.md) | **API + Web:** transferir residente para outra unidade, com a casa de cada data nos relatórios (769a, 769b e 769c) | Adiada — retomar quando a transferência for necessária ao piloto | `feature/TASK-769a-resident-transfer-api` e seguintes |
| [TASK-770](completed/TASK-770-doses-after-resident-exit.md) | **API + Web:** bloquear doses de residente que saiu (alta, transferência externa ou óbito) | Concluída (na `develop`, `bae57c2`); concorrência conferida em MariaDB (TASK-772) | `fix/TASK-770-doses-after-resident-exit` |
| [TASK-771](completed/TASK-771-flaky-router-login-redirect-test.md) | **Web:** teste instável do roteador "volta à tela anterior após o login" na suíte completa | Concluída (na `develop`, `7c9ed76`) | `test/TASK-771-flaky-router-login-redirect` |
| [TASK-772](completed/TASK-772-mariadb-concurrency-check.md) | **API:** conferir em MariaDB as travas da saída do residente (TASK-770) e do fechamento da instituição (TASK-765) | Concluída (na `develop`, `d3b4aa1`) | `test/TASK-772-mariadb-concurrency-check` |
| [TASK-773](completed/TASK-773-dead-auth-provider-and-handler.md) | **API:** remover o provider e o handler sem uso, eliminar checagens de instituição redundantes e padronizar o 404 de model ausente | Concluída (na `develop`, `24cc992`) | `fix/TASK-773-dead-auth-provider-and-handler` |
| [TASK-774](completed/TASK-774-api-authorization-and-validation-cleanup.md) | **API:** padronizar autorização nos controllers e validação das listagens preservando a precedência das respostas | Concluída (na `develop`, `1bf4ecf`) | `refactor/TASK-774-api-authorization-and-validation-cleanup` |
| [TASK-775](completed/TASK-775-rename-to-kalea-senior.md) | **API + Web + Docs:** novo nome do produto, Kalea Senior, na interface, e-mails e documentação | Concluída (na `develop`, `5f07085`) | `feat/TASK-775-rename-kalea-senior` |
| [TASK-776](completed/TASK-776-landing-about-section.md) | **Web:** seção "Sobre" na landing, ligando família e alegria à gestão da ILPI | Concluída (na `develop`, `a995e91`) | `feature/TASK-776-landing-about` |
| [TASK-777](completed/TASK-777-agpl-license.md) | **Docs + Web:** licença AGPL-3.0 (`LICENSE`, `composer.json`/`package.json`, README, DCO) e link para o código-fonte nos rodapés | Concluída (na `develop`, `76f0321`) | `feature/TASK-777-agpl-license` |
| [TASK-778](completed/TASK-778-self-hosted-fonts.md) | **Web:** fontes (Nunito Sans e Material Symbols) servidas pela própria instalação, sem Google Fonts | Concluída (na `develop`, `360f0c0`) | `feature/TASK-778-self-hosted-fonts` |
| [TASK-779](completed/TASK-779-dashboard-quick-access.md) | **Web:** menu "Acesso rápido" no dashboard (Evoluções, Agenda de Medicamentos, Refeição, Hidratação), por papel, no lugar do botão "Refeição e hidratação"; filtro de registro na tela do cuidador | Concluída (na `develop`, `2fb3bc3`) | `feature/TASK-779-dashboard-quick-access` |
| [TASK-780](completed/TASK-780-quick-access-new-resident.md) | **Web:** cadastro de residente como item do menu "Acesso rápido" (no lugar do botão "Novo Registro") e texto do menu também no celular | Concluída (na `develop`, `ca77390`) | `feature/TASK-780-quick-access-new-resident` |
| [TASK-781](completed/TASK-781-account-first-access.md) | **Visão geral:** primeiro acesso (senha própria, Termos de Uso, convite por e-mail); decisões D1–D19 | Concluída | — |
| [TASK-781a](completed/TASK-781a-temporary-password.md) | **API + Web:** senha provisória com troca obrigatória e prazo, política de senha (mínimo 8, lista de senhas comuns), pendências da conta e tela `/primeiro-acesso` | Concluída (na `develop`, `84802e0`) | `feature/TASK-781a-temporary-password` |
| [TASK-781b](completed/TASK-781b-terms-acceptance.md) | **API + Web:** aceite dos Termos de Uso por revisão final, registro imutável com IP e navegador, revisão e hash do texto conferidos pela API | Concluída (na `develop`, `517de16`) | `feature/TASK-781b-terms-acceptance` |
| [TASK-781c](completed/TASK-781c-email-invitation.md) | **API + Web:** convite por e-mail para criar a própria senha (`user_invitations`, token com hash, fila), com a flag `INVITATIONS_ENABLED` | Concluída (na `develop`, `95b5b8c`) | `feature/TASK-781c-email-invitation` |
| [TASK-782](TASK-782-two-factor-requirement.md) | **API + Web:** opção nas configurações para exigir segundo fator (AAL2) | Rascunho — opções em aberto | `feature/TASK-782-two-factor-requirement` |
| [TASK-783](TASK-783-last-admin-guard.md) | **API + Web:** impedir que a instalação fique sem administrador ativo | Planejada | `feature/TASK-783-last-admin-guard` |
| [TASK-784](completed/TASK-784-employee-send-instructions.md) | **API + Web:** a caixa "Enviar e-mail com instruções" da ficha do funcionário não envia nada | Concluída (na `develop`, `95b5b8c`) | `feature/TASK-781c-email-invitation` |

#### Dependências

```
TASK-601 ──┬── TASK-602 ──┬── TASK-603 ──┬── TASK-604
           │              │              ├── TASK-605
           │              └── TASK-606 ──┘
           └── TASK-607 (após todas)
```

---

## Como Executar os Testes

### Backend (PHP Pest)

```bash
docker compose exec api php artisan test
```

Para executar um único teste:

```bash
docker compose exec api php artisan test --filter=Name
```

### Frontend (Vitest)

```bash
npm run test         # a partir de web/
npm run test:watch   # modo observador
npm run test:ui      # interface gráfica
```

## Convenções

- Cada tarefa deve ser implementada em uma **branch única** (`feature/TASK-XXX-descricao`) e enviada como **um único Pull Request**.
- Use **Conventional Commits** (`feat:`, `fix:`, `test:`, `docs:`).
- Consulte `AGENTS.md` na raiz do projeto para detalhes sobre padrões de código, testes e regras de arquitetura.
