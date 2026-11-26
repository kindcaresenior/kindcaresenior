# ISSUE-006 — Agenda: menu de ações (`⋮`) não faz nada e a interface não permite cancelar dose

**Status:** Corrigida (2026-11-21)
**Tipo:** funcionalidade incompleta (frontend)
**Encontrada em:** 2026-11-20, em teste manual da TASK-716
**Não foi introduzida pela TASK-716** (o botão é o mesmo na `develop`).

## Sintoma

Na agenda, o botão de "mais opções" (`more_vert`) não abre nada.

## Causa

`web/src/modules/medications/views/components/MedicationScheduleCard.vue` tem dois botões `more_vert` (lista mobile e tabela desktop) com apenas `title="medications.card.moreOptions"` e **nenhum `@click`**. É um botão sem comportamento.

## Consequência

A interface **não tem nenhum caminho para cancelar uma dose**, embora a API e a store já suportem:

* API: `PATCH /medication-schedules/{id}` com `status: cancelled` exige `notes` (motivo).
* Frontend: `cancelSchedule` existe em `medications/api.ts` e `store.ts` (com tratamento de 422/409 e proteção contra clique duplo, da TASK-716), mas nenhuma tela o chama.

## Decisão (2026-11-21)

* Ações do menu: **Cancelar dose** e **Ver ficha do residente**. Editar prescrição fica de fora (não há rota).
* Papéis: quem já confirma (`admin`, `nurse`, `caregiver`) pode cancelar; a API não mudou.
* Motivo: modal com textarea obrigatória (`MedicationsView`), que mantém o texto se a API recusar.
* "Cancelar dose" só aparece para doses abertas (`pending` e `late`).

## Critérios de aceite

* [x] O botão abre um menu (teclado: foco no primeiro item, setas, Esc) nas duas representações.
* [x] "Cancelar dose" pede o motivo, envia `cancelled` com `notes`, trata 422/409 como na TASK-716 e atualiza a lista.
* [x] Cada ação respeita os papéis permitidos.
* [x] Testes de componente e de view; `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam, com paridade i18n.

## Fora do escopo

* Mudar as regras de transição da API (doses `administered` e `cancelled` continuam terminais).
* Relatórios de doses canceladas.
