# TASK-764 — Erro 500 ao suspender um medicamento com horário fixo

**Status:** Concluída (na `develop`, `a4da1ae`).\
**Branch:** `fix/TASK-764-suspend-prescription-error`\
**Prioridade:** alta. Corrigir antes de publicar o guia ([TASK-755c](TASK-755c-guide-content.md)), que ensina essa ação.

## Problema

Na ficha do residente, aba **Medicamentos**, "Suspender Medicamento" devolve erro 500 quando a prescrição tem horário fixo. A prescrição continua ativa e gerando doses.

Encontrado em 2026-12-04, no navegador, com MariaDB 10.11: as 12 prescrições testadas falharam. As "Se necessário (SOS)" não passam por esse trecho.

## Causa

Ao salvar, a API recalcula os horários das doses a partir do horário da primeira. A tela de suspender envia só o status, então o valor vem do banco:

- o MariaDB devolve a coluna `TIME` com segundos (`08:00:00`);
- `PrescriptionFrequencyCalculator::calculate()` acrescenta `:00` e monta `08:00:00:00`, que é inválido.

Os testes não pegaram o erro porque usam SQLite, que devolve o texto como foi gravado (`08:00`). A edição pelo formulário funciona porque envia o horário no formato `HH:MM`.

## Escopo

- `PrescriptionFrequencyCalculator` aceita o horário com e sem segundos. O resultado continua em `HH:MM`.
- Testes com o horário no formato do MariaDB: no cálculo e na suspensão pela API.

Procurei o mesmo erro nos outros campos de horário da API (`prescribed_meals`, `staff_shifts`) e não encontrei.

**Fora do escopo:** mudar a coluna, a tela ou a regra de suspensão.

## Critérios de aceite

- [x] Suspender uma prescrição com horário fixo devolve 200, remove as doses futuras em aberto (as vencidas ficam no histórico, como hoje) e mantém os horários da prescrição.
- [x] Enfermagem suspende pelo navegador, com MariaDB.
- [x] Os testes novos falham sem a correção.
- [x] Pest e Pint passam.
