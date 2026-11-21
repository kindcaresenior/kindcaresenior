# ISSUE-006 — Agenda: menu de ações (`⋮`) não faz nada e a interface não permite cancelar dose

**Status:** Aberta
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

## Decisão necessária (antes de implementar)

Quais ações o menu terá? Candidatas:

1. **Cancelar dose**, com motivo obrigatório (já suportado pela API e pela store).
2. Abrir a ficha do residente.
3. Editar a prescrição da dose.

Definir quais papéis veem cada ação (cancelar costuma ser de `admin` e `nurse`).

## Critérios de aceite (a refinar depois da decisão)

* [ ] O botão abre um menu (acessível por teclado) nas duas representações.
* [ ] "Cancelar dose" pede o motivo, envia `cancelled` com `notes`, trata 422/409 como na TASK-716 e atualiza a lista.
* [ ] Cada ação respeita os papéis permitidos.
* [ ] Testes de componente e de store; `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam, com paridade i18n.

## Fora do escopo

* Mudar as regras de transição da API (doses `administered` e `cancelled` continuam terminais).
* Relatórios de doses canceladas.
