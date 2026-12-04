# TASK-762 — Lápis da Farmácia e nome da ala na ficha do residente

**Status:** Planejada, para review.\
**Branch:** `fix/TASK-762-pharmacy-edit-and-wing-label`\
**Depende de:** [TASK-761](TASK-761-caregiver-storage-locations-error.md), que altera o mesmo arquivo de testes da Farmácia.\
**Referências:** `web/src/modules/medications/views/MedicationPharmacyView.vue`, `web/src/modules/residentes/components/ResidentDetailHeader.vue`, `web/src/modules/residentes/messages.ts`.

Dois ajustes visuais pequenos, encontrados ao gerar e conferir as capturas do guia.

## 1. Cuidador vê o botão de editar medicamento

A Farmácia é aberta por `admin`, `nurse` e `caregiver`, e mostra o botão de editar em cada medicamento para todos. A tela de edição (`medication-edit`) e a API só aceitam `admin` e `nurse`, então o botão não serve para o cuidador.

- O botão aparece só para quem pode editar, com o `canManage` que a tela já usa em "Novo medicamento" e "Entrada de estoque".
- Vale para a tabela (computador) e para os cartões (celular).
- Sem o botão, a coluna **Ações** da tabela também some.

## 2. "Ala Ala A" na ficha do residente

O cabeçalho da ficha escreve "Ala" antes do nome, mas o nome cadastrado já costuma começar assim: o próprio formulário sugere "Ala A - Cuidados especiais". O resultado é "Ala Ala A - Cuidados Especiais". Um posto de atendimento, que usa o mesmo cadastro, aparece como "Ala Posto…".

- Mostrar só o nome cadastrado, como já fazem a evolução diária, o relatório de evolução e a ficha do funcionário.
- Remover a chave `residents.detail.header.wing` dos dois idiomas.

## Fora do escopo

- Permissões da API e das rotas, que já estão certas.
- Nomes de alas já cadastrados.

## Critérios de aceite e testes

- [ ] Cuidador não vê o botão de editar nem a coluna Ações, no computador e no celular.
- [ ] `admin` e `nurse` continuam com o botão nas duas versões.
- [ ] A ficha mostra "Ala A - Cuidados Especiais", sem repetir "Ala", em pt-BR e em inglês. Sem ala, nada aparece.
- [ ] As capturas `residents/detail` e `medications/pharmacy` são refeitas e conferidas, se a tela mostrada mudar.
- [ ] Vitest, lint e build passam.
