## Contexto do projeto

Está a trabalhar no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS + Pinia, em `frontend/`
* **Padrão de código**: PSR-12 (Backend) e ESLint/Prettier (Frontend)

Pressupostos já resolvidos (não refaça, não busque alterar): Todo o ecossistema do módulo SeniorNutri (Fases 1, 2, 3 e a auditoria/testes de integração da TASK-310) encontra-se concluído.

Esta é a **tarefa final do módulo SeniorNutri** (Fase 4: Testes End-to-End e Homologação de Conformidade Sanitária). O objetivo é garantir a validação de todo o fluxo operacional — desde a prescrição clínica pela Nutricionista até ao registo de aceitação pelo Cuidador —, assegurando a total conformidade com os requisitos das normas brasileiras RDC Anvisa 502/2021 e RDC 216/2004.

## Tarefa: TASK-311 — End-to-End Tests & Regulatory Compliance Homologation (SeniorNutri)

### Objetivo

Implementar a suíte de testes de ponta a ponta (E2E) que valida a jornada completa da refeição e criar a validação automatizada das regras sanitárias obrigatórias para ILPIs.

### Escopo

1. **Testes End-to-End (E2E) — Fluxo Completo da Refeição**:
* Criar teste E2E (Playwright/Cypress em `frontend/e2e/nutrition-flow.spec.js`):
1. **Login como Nutricionista:** Acede à Visão Clínica, preenche o Wizard de Prescrição (TASK-307) para um residente e guarda a nova dieta.
2. **Encerramento Automático:** Verifica no histórico que a prescrição anterior passou a inativa.
3. **Visão da Cozinha:** Efetua login como Cozinheira, acede ao Mapa de Produção KDS (TASK-308) e valida se a contagem bruta do turno e a lista de exceções/substituições refletem a nova prescrição.
4. **Registo do Cuidador:** Efetua login como Cuidador, acede à interface Mobile (TASK-309), localiza o residente e regista o consumo da refeição (ex: `75%`) e a hidratação em ml.
5. **Disparo no Dashboard:** Acede ao Dashboard SeniorNutri (TASK-306) e valida se os KPIs de aceitação e os alertas de ingestão foram atualizados em tempo real.




2. **Validação de Conformidade Sanitária (RDC 502/2021 e RDC 216/2004)**:
* **Validação de 6 Refeições Diárias:** Implementar teste automatizado garantindo que o seeder e o sistema validam a presença do cronograma mínimo de 6 refeições obrigatórias por dia.
* **Rastreabilidade de Alterações:** Garantir que nenhuma prescrição ou registo de ingestão pode ser eliminado fisicamente (exigência de `SoftDeletes` e registo do autor da alteração no log).


3. **Documentação e Relatório de Homologação**:
* Atualizar a documentação do módulo em `docs/modules/senior-nutri.md` descrevendo o ciclo de vida dos dados, os perfis de acesso e a conformidade com as normas Anvisa.



### Critérios de aceite

* [x] Suíte E2E executada com sucesso validando todo o ciclo: Prescrição → Produção → Distribuição/Ingestão → Dashboard.
* [x] Validação automatizada das 6 refeições obrigatórias e rastreabilidade de logs aprovada.
* [x] Documentação técnica e sanitária do módulo SeniorNutri atualizada.

### O que NÃO fazer nesta tarefa

* Não adicione novas funcionalidades ao backend ou frontend.
* Não altere a estrutura da base de dados existente.

### Entrega

Abra o trabalho como um único PR com o título `TASK-311: End-to-end tests and regulatory compliance homologation for SeniorNutri`.

branch: `feature/TASK-311-nutrition-e2e-compliance-tests`
