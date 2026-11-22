# ISSUE-004 — Agenda não oferece como administrar uma dose atrasada (`late`)

**Status:** Corrigida (2026-11-21)
**Tipo:** bug / lacuna de produto (frontend)
**Encontrada em:** 2026-11-20, em teste manual da TASK-716
**Não foi introduzida pela TASK-716** (a condição é a mesma na `develop`).

## Sintoma

Na agenda (`/medicamentos/agenda`) o botão de confirmar (o "check") não aparece para uma dose atrasada. Só aparece para doses `pending`.

## Causa

`web/src/modules/medications/views/components/MedicationScheduleCard.vue` tem, na lista (mobile) e na tabela (desktop):

```
v-if="canConfirm && sched.status === 'pending'"
```

Doses `late` ficam sem o botão. Mas a API **aceita** `late → administered` (TASK-715a: as doses abertas são `pending` e `late`).

## Impacto

Uma dose vira `late` 30 minutos depois do horário (`config/medications.php`, `late_tolerance_minutes`). Na prática, quem se atrasa **não consegue registrar a administração pela agenda**, justamente o caso em que o registro é mais importante, e a baixa de estoque não acontece.

## Correção sugerida

1. Exibir o botão de confirmar também para `late` (`pending` ou `late`), nas duas representações (lista e tabela).
2. Manter o `:disabled` por dose (`pendingIds`) e o tratamento de 422/409 da TASK-716.
3. Garantir que o badge "atrasada" continue visível, e que o resultado da administração (status `administered`) apareça sem recarregar a página.

## Critérios de aceite

* [x] Dose `late` mostra o botão de confirmar para os papéis que já podem confirmar (`admin`, `nurse`, `caregiver`) e não para os demais.
* [x] Confirmar uma dose `late` a leva para `administered` e baixa o estoque pela quantidade da dose.
* [x] Teste de componente: o botão existe para `pending` e `late`, e não existe para `administered` nem `cancelled`.
* [x] `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam.

## Fora do escopo

* Mudar a regra de quando a dose vira `late`, nem a tolerância.
* Cancelar dose e o menu de ações (ver ISSUE-006).
