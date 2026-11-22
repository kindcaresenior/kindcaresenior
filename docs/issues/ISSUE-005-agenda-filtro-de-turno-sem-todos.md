# ISSUE-005 — Agenda: filtro de turno sem "Todos" e aba inicial fixa em "Manhã"

**Status:** Corrigida (2026-11-21)
**Tipo:** bug de usabilidade (frontend)
**Encontrada em:** 2026-11-20, em teste manual da TASK-716
**Não foi introduzida pela TASK-716.**

## Sintoma

Na agenda, os filtros mostram só Manhã, Tarde e Noite, **sem** a opção "Todos". A tela abre sempre em "Manhã". Quando não há doses de manhã, aparece a mensagem "Nenhum agendamento para este turno." e parece que a agenda está vazia, mesmo havendo doses nas outras abas.

## Causa

`web/src/modules/medications/views/components/MedicationScheduleCard.vue`:

* `const activeShift = ref<Shift>("manha")` fixa a aba inicial.
* `shiftTabs` é montado só com `["manha", "tarde", "noite"]`.
* O turno de cada dose é calculado por `shiftOf()` (`web/src/modules/medications/domain/stock.ts`), que usa `getHours()`, isto é, o **horário local do navegador**. Por isso a mesma dose pode cair em abas diferentes conforme o fuso de quem consulta.

## Correção sugerida

1. Acrescentar a aba "Todos" (chave i18n em pt-BR e en, com paridade).
2. Decidir a aba inicial. Recomendação: "Todos", ou o turno atual.
3. Manter a mensagem de turno vazio só quando o turno escolhido realmente não tem doses.
4. Se o tratamento de fuso horário for definido em outra tarefa, `shiftOf()` deve segui-lo; não mudar o fuso aqui.

## Critérios de aceite

* [x] Existe a aba "Todos", com a contagem coerente com as outras.
* [x] A agenda não abre mais numa aba vazia quando há doses no dia.
* [x] Testes de componente: aba inicial; "Todos" mostra as doses de todos os turnos; filtro por busca continua funcionando em cada aba.
* [x] `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam, com paridade de chaves i18n.

## Fora do escopo

* Mudar a definição dos horários de cada turno.
* O tratamento de fuso horário (tarefa própria).
