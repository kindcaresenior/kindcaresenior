# Prompt para agente de IA — TASK-307

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS + Pinia, em `frontend/`
* **Padrão de código**: PSR-12 (Backend) e ESLint/Prettier (Frontend)

Pressupostos já resolvidos (não refaça, não questione): APIs do módulo SeniorNutri concluídas (TASK-301 a TASK-305); Dashboard Vue concluído na TASK-306. A API `POST /api/nutritional-prescriptions` já gerencia o encerramento automático da prescrição anterior através do `PrescriptionService` (TASK-302).

Esta é a **segunda tarefa de Frontend do módulo SeniorNutri** (Fase 3: Visão Clínica da Nutricionista). O objetivo é criar a interface de gestão de prescrições dietéticas, utilizando um assistente em etapas (Wizard) para eliminar o scroll infinito e evitar a carga cognitiva.

## Tarefa: TASK-307 — Frontend: Visão Clínica & Wizard de Prescrição (`ClinicalNutritionView.vue`)

### Objetivo

Implementar a tela da Nutricionista contendo a lista de residentes com filtro de status nutricional e o formulário em etapas (Wizard) para criação/atualização de prescrições dietéticas aninhadas com refeições e substituições.

### Escopo

1. **Serviço/Composable de Integração (`src/services/nutritionalPrescriptionService.js`)**:
* Métodos para consumir:
* `GET /api/nutritional-prescriptions` (com filtros por `resident_id` e `is_active`).
* `POST /api/nutritional-prescriptions` (criação com payload aninhado de `meals` e `items`).
* `GET /api/nutritional-prescriptions/{id}` (detalhes da prescrição).




2. **Lista e Filtros de Residentes (`ClinicalNutritionView.vue`)**:
* Tabela/Cards de residentes exibindo: Foto/Nome, Quarto/Leito, Tipo de Dieta Atual, Nível de Espessamento e Status da Prescrição (Ativa/Pendente).
* Filtros rápidos por: *Tipo de Dieta* e *Apenas Prescrições Ativas*.


3. **Wizard de Prescrição Dietética (`src/components/nutrition/clinical/PrescriptionWizardModal.vue`)**:
* Modal com navegação por etapas (Steppers):
* **Etapa 1 — Metas & Parâmetros**: Exibição da biometria atual e campos para `caloric_target_kcal` (kcal) e `hydration_target_ml` (ml).
* **Etapa 2 — Especificação Clínica**: Selects para `diet_type` (`general`, `soft`, `pureed`, `liquid`, `enteral`), `route` (`oral`, `enteral_tube`, `nasogastric_tube`) e `thickening_level` (`none`, `level_1` a `level_4`).
* **Etapa 3 — Cronograma de Refeições (`prescribed_meals`)**: Definição dos horários previstos e orientações para cuidadores por tipo de refeição (`breakfast`, `lunch`, etc.).
* **Etapa 4 — Itens & Adaptações do Cardápio (`prescribed_meal_items`)**: Inclusão de itens alimentares com opção de marcar a flag `is_substitution` (para substituições de cardápio geral) e instruções de preparo para a cozinha.




4. **UX & Validações**:
* Validação de campos obrigatórios antes de avançar cada etapa do Wizard.
* Impedir inserção de números negativos nas metas.
* Modal de confirmação ao salvar: *"Atenção: Salvar esta nova prescrição encerrará a prescrição ativa anterior do residente."*
* Notificações do tipo Toast informando o sucesso ou erro da operação.


5. **Roteamento (`src/router/routes/nutrition.js`)**:
* Registrar a rota `/nutrition/clinical` associada a `ClinicalNutritionView.vue`.


6. **Testes de Componente**:
* Testar navegação entre as 4 etapas do Wizard.
* Testar o envio correto do payload JSON aninhado para a API.
* Validação de erro ao tentar avançar com campos obrigatórios vazios.



### Critérios de aceite

* [x] O Wizard envia com sucesso a estrutura JSON completa (`diet_type`, `route`, `thickening_level`, `meals` e `items`) para o backend.
* [x] O fluxo em 4 etapas funciona sem quebras de layout em Desktop e Tablet.
* [x] Confirmação explícita exibida antes do encerramento da prescrição anterior.

### O que NÃO fazer nesta tarefa

* Não crie o painel da cozinha KDS (TASK-308).
* Não crie a interface touch dos cuidadores (TASK-309).

### Entrega

Abra o trabalho como um único PR com o título `TASK-307: Clinical nutrition view and prescription wizard Vue components`.

branch: `feature/TASK-307-frontend-clinical-nutrition`