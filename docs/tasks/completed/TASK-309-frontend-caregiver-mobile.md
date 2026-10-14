# Prompt para agente de IA — TASK-309

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Está a trabalhar no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS + Pinia, em `frontend/`
* **Padrão de código**: PSR-12 (Backend) e ESLint/Prettier (Frontend)

Pressupostos já resolvidos (não refaça, não questione): APIs do módulo SeniorNutri concluídas (TASK-301 a TASK-305), incluindo as APIs de registo de ingestão e hidratação (`POST /api/caregiver/meal-ingestions`, `POST /api/caregiver/hydrations`). As telas de Dashboard, Visão Clínica e Cozinha (TASK-306 a TASK-308) já se encontram implementadas.

Esta é a **quarta tarefa de Frontend do módulo SeniorNutri** (Fase 3: Módulo de Cuidadores & Enfermagem — Visão Mobile/Tablet). O objetivo é criar uma interface adaptada a dispositivos móveis e tablets para que os cuidadores registem de forma rápida e com poucos cliques a aceitação das refeições, a ingestão hídrica em mililitros e eventuais intercorrências à beira do leito.

## Tarefa: TASK-309 — Frontend: Cuidadores & Enfermagem / Mobile (`CaregiverMobileView.vue`)

### Objetivo

Implementar a interface de registo operacional para cuidadores e equipa de enfermagem, focada em usabilidade *touch*, botões de 1 toque para o consumo de refeições, somador rápido de hidratação e alertas visuais de segurança.

### Escopo

1. **Serviço/Composable de Integração (`src/services/caregiverNutritionService.js`)**:
* Métodos para consumir:
* `POST /api/caregiver/meal-ingestions` (registo de aceitação e intercorrências).
* `GET /api/caregiver/meal-ingestions/resident/{resident}` (histórico recente).
* `POST /api/caregiver/hydrations` (registo de volume hídrico em ml).
* `GET /api/caregiver/hydrations/resident/{resident}/daily-total` (total acumulado no dia).




2. **Componentes da Visão Mobile (`src/components/nutrition/caregiver/`)**:
* `CaregiverResidentCard.vue`: Cartão individual do utente com fotografia, nome, quarto/ala e tags de destaque de segurança (ex: *"Alergia a Amendoim"*, *"Líquido Espessado - Nível 3"*).
* `MealIngestionModal.vue`: Painel/Modal rápido para o registo da refeição com botões grandes de 1 toque correspondentes ao Enum `IngestionStatus` (`100%`, `75%`, `50%`, `25%`, `Recusado`) e campos de seleção de intercorrências (`Tosse`, `Engasgo`, `Sonolência`).
* `HydrationTrackerModal.vue`: Painel para registo rápido de água/líquidos com botões de incremento rápido (`+100ml`, `+200ml`, `+300ml`) e barra de progresso visual em relação à meta diária.


3. **View Principal (`src/views/nutrition/CaregiverMobileView.vue`)**:
* Lista vertical otimizada para scroll em telemóveis e tablets, com barra de pesquisa rápida por nome ou quarto do utente e filtro por ala.
* Ações diretas nos cartões dos utentes para "Registar Refeição" e "Registar Hidratação" sem recarregamento de página.
* Feedback visual imediato (Toasts/Confirmações) após o sucesso do envio para a API.


4. **Roteamento (`src/router/routes/nutrition.js`)**:
* Registar a rota `/nutrition/caregiver` associada a `CaregiverMobileView.vue`.


5. **Testes de Componente**:
* Testar o envio correto do payload para `POST /api/caregiver/meal-ingestions` ao selecionar um estado de aceitação.
* Testar a atualização do somador diário de hidratação ao submeter novos mililitros.
* Garantir acessibilidade e ergonomia *touch* em ecrãs de dimensões reduzidas.



### Critérios de aceite

* [x] Interface 100% responsiva e otimizada para uso em tablets/telemóveis por cuidadores à beira do leito.
* [x] Registo de refeições concluído em menos de 3 toques.
* [x] Alertas críticos de alergia e consistência visíveis de imediato no cartão do utente.

### O que NÃO fazer nesta tarefa

* Não crie alterações nas regras de prescrição clínica da nutricionista.
* Não crie relatórios gerenciais complexos nesta vista.

### Entrega

Abra o trabalho como um único PR com o título `TASK-309: Caregiver mobile ingestion and hydration Vue components`.

branch: `feature/TASK-309-frontend-caregiver-mobile`