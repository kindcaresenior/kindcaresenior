# TASK-725b — Nova Prescrição Dietética: separar as etapas e o rascunho do modal

**Status:** Planejada (depende da TASK-725a)\
**Branch:** `feature/TASK-725b-prescription-wizard-steps`\
**Referências:** `web/src/modules/nutrition/components/PrescriptionWizardModal.vue` (cerca de 800 linhas), `ClinicalNutritionView.vue`.

## Objetivo

Preparar a mudança para página sem alterar o comportamento: tirar do modal o estado do formulário e o conteúdo das quatro etapas, para que o modal de hoje e a página da TASK-725c usem o mesmo código.

## Escopo

- **Composable `usePrescriptionDraft`** (em `modules/nutrition/composables/`): estado do formulário, etapa atual, validação por etapa, adicionar/remover refeição e item, montagem do payload aninhado (`meals` + `items`) e um `isDirty` que diz se algo foi preenchido.
- **Componentes das etapas** (em `modules/nutrition/components/prescription/`): um por etapa (Metas & Parâmetros, Especificação Clínica, Cronograma de Refeições, Itens & Adaptações) e o indicador de etapas. Recebem o rascunho do composable; não fazem chamadas à API.
- `PrescriptionWizardModal.vue` passa a ser só a casca do diálogo (título, fechar, rodapé com Voltar/Avançar/Salvar) montando essas peças.
- Manter os `data-test` atuais (`prescription-wizard`, `wizard-next`, `wizard-panel-N` etc.): o E2E `nutrition-flow.spec.ts` depende deles.

## Testes (Vitest)

- Os testes atuais de `PrescriptionWizardModal` e `ClinicalNutritionView` passam **sem mudar o que verificam**.
- Testes novos do `usePrescriptionDraft`: validação de cada etapa, adicionar/remover refeição e item, payload montado e `isDirty`.

## Critérios de aceite

- [ ] Nenhuma mudança visível para o usuário.
- [ ] O modal fica pequeno; o estado e as etapas vivem no composable e nos componentes.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Rota e página nova (TASK-725c).
- Mudanças de layout do indicador de etapas (TASK-725d).
