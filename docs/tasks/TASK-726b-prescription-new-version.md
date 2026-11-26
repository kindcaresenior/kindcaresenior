# TASK-726b — Prescrição Dietética: nova versão a partir da prescrição ativa

**Status:** Planejada (depende da TASK-726a)\
**Branch:** `feature/TASK-726b-prescription-new-version`\
**Referências:** [TASK-726a](TASK-726a-prescription-view.md), [TASK-725c](completed/TASK-725c-prescription-page.md), `usePrescriptionDraft.ts`, `PrescriptionCreateView.vue`, `PrescriptionSpecificationStep.vue`, `StoreNutritionalPrescriptionRequest` e `PrescriptionService::createPrescription` (API).

## Objetivo

Permitir alterar uma prescrição sem reescrever a anterior. "Editar" cria uma **nova versão**: o wizard abre preenchido com a prescrição ativa, a nutricionista ajusta o que precisa e, ao salvar, o fluxo atual cria a nova e encerra a anterior.

## Por que versão e não edição no lugar

- Os registros de ingestão dos cuidadores (`meal_ingestion_logs.prescribed_meal_id`) apontam para a refeição prescrita, com `nullOnDelete`. Editar refeições no lugar apagaria e recriaria esses registros pai, e a ingestão já registrada perderia a refeição.
- A prescrição é registro clínico: o que estava prescrito antes e quando mudou precisa continuar visível (histórico da TASK-726a).
- O backend já faz versionamento: o POST encerra a ativa (`is_active = false`, `valid_until = now()`) dentro de uma transação.

## Escopo

- **Entrada:** na página da TASK-726a, quando a prescrição selecionada é a **ativa**, o botão "Nova versão" para os papéis de escrita (`admin` e `nutritionist`). Prescrições encerradas não têm esse botão.
- **Rota:** reaproveitar a página de criação, `/nutrition/clinical/residents/:residentId/prescriptions/new?from=:prescriptionId`. Sem `from`, continua a criação em branco, com observações opcionais. Se `from` estiver presente, aceitar um único ID inteiro positivo. Valor vazio, inválido ou repetido mostra erro localizado com link de volta, sem abrir o wizard.

### Observações (`notes`)

Hoje o rascunho (`PrescriptionDraft`), o payload de criação (`NutritionalPrescriptionPayload`) e o wizard não têm `notes`, embora a API aceite o campo no POST (`nullable|string`). Sem incluir esse campo, a nova versão ficaria sem as observações da origem.

- Incluir `notes` no tipo do rascunho, no `emptyForm()` (`""`) e no `buildPayload` (`""` vira `null`, como as orientações ao cuidador).
- Incluir `notes` no tipo do payload em `api.ts`.
- Campo "Observações" (`textarea`, opcional) na etapa Especificação Clínica, para a nutricionista ver e ajustar o que foi copiado. Na criação sem `from`, o campo começa vazio.

### Preenchimento

- Carregar a prescrição de origem (`getNutritionalPrescription`) junto com o residente e a ativa.
- Se ela não for do residente da URL (`resident_id` diferente), não existir ou o ID não corresponder à ativa consultada na carga, mostrar a mensagem de erro com o link de volta, sem abrir o wizard. Uma alteração da ativa depois da carga segue a reconfirmação da TASK-725c.
- Copiar dieta, via, espessamento, metas, observações, refeições (tipo, horário, orientações) e itens (descrição, preparo, substituição).
- `valid_from` volta para hoje, não copia a data da origem.
- A coluna `scheduled_time` é `time`, então o horário tende a chegar como `HH:MM:SS` (conferir na resposta real). O `<input type="time">` e a validação do POST exigem `HH:MM`: cortar os segundos ao preencher.
- **`usePrescriptionDraft`:** adicionar uma forma de começar de um rascunho inicial, por exemplo `reset(initial?)`. Copiar os dados aninhados para que editar itens não altere a origem nem a base do `isDirty`. Abrir preenchido e sair sem mexer não pede confirmação.
- **Sem alterações:** comparar os valores que seriam enviados com os do rascunho inicial, após o preenchimento e a normalização do payload. A data de hoje colocada automaticamente e as conversões de formato do preenchimento não contam como alteração. Uma data editada pela pessoa conta. Se o payload for equivalente ao inicial, "Salvar" mostra o erro da etapa "Nenhuma alteração em relação à prescrição atual" e não envia.

### Troca de origem na URL

O componente é reaproveitado quando só a query muda. Hoje o `onBeforeRouteUpdate` e o recarregamento observam apenas `:residentId`; passam a observar também `from`:

- mudar `from` no mesmo residente (outra origem, adicionar `from` a uma criação vazia ou remover `from` de uma nova versão) passa pela mesma confirmação de alterações não salvas;
- **cancelar** mantém a URL anterior, a origem e o rascunho intactos;
- reutilizar a proteção da TASK-725c: se o POST já começou, bloquear a troca até a resposta. Se só a consulta pré-POST estiver pendente, invalidá-la antes de abrir a confirmação, inclusive quando a pessoa escolher continuar editando;
- **aceitar** reinicia o rascunho e recarrega a nova origem, ou abre a criação vazia se `from` foi removido;
- respostas atrasadas da origem anterior são descartadas pelo contador de versão;
- sem alterações pendentes, a troca acontece direto.

### Título e envio

- **Título e cabeçalho:** "Nova versão da prescrição", com a vigência da prescrição de origem.
- **Envio:** o mesmo da TASK-725c, sem mudança: reconsulta da ativa antes do POST e no "Confirmar", diálogo de encerramento com os dados atuais, bloqueio da edição durante o envio e proteção ao sair. Se a ativa mudou desde que a origem foi carregada, a confirmação já mostra a prescrição que será encerrada.
- **Depois de salvar a nova versão:** toast de sucesso e ir para a página da TASK-726a com o ID retornado pelo POST. A criação sem `from` continua voltando para a Visão Clínica.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Testes (Vitest)

- `usePrescriptionDraft`: `reset(initial)` preenche o rascunho e `isDirty` começa `false`; editar deixa `true`; voltar ao valor original deixa `false`. `notes` entra no payload e `""` vira `null`.
- Com `?from`, o wizard abre com os dados da origem e `valid_from` de hoje; o horário fica em `HH:MM`.
- **Observações preservadas:** origem com `notes` preenchido; alterar só a meta calórica e salvar envia o `notes` original no payload.
- Origem de outro residente, encerrada, inexistente ou `from` inválido: mensagem de erro, sem wizard.
- Sem alterações, ou quando a edição resulta no mesmo payload após normalização, "Salvar" mostra o erro e não envia. Com alteração efetiva, a confirmação de encerramento aparece antes do POST e, após confirmar, o payload completo é enviado.
- Cobrir a adição, troca e remoção de `from`. Cancelar mantém a URL e o rascunho. Aceitar carrega o novo contexto e descarta respostas antigas. Cobrir também a reconsulta pré-POST que termina enquanto o diálogo de saída está aberto.
- Depois de salvar, a URL é a da nova prescrição na página da TASK-726a.
- "Nova versão" aparece só na prescrição ativa.
- Sem `from`, manter as asserções do fluxo atual e atualizar as expectativas de payload para o novo campo. O campo começa vazio e é enviado como `null` se não for preenchido.

## Critérios de aceite

- [ ] A nutricionista altera a prescrição ativa sem digitar tudo de novo, e a anterior continua no histórico como encerrada.
- [ ] A nova versão preserva os dados clínicos copiados que a pessoa não editou, inclusive as observações.
- [ ] Nenhuma versão idêntica é criada sem querer, e trocar a origem na URL nunca mistura rascunhos.
- [ ] O fluxo de envio da TASK-725c continua igual.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Editar a prescrição no lugar (`PUT` com refeições ou itens).
- Usar uma prescrição encerrada como base.
- Mudanças na API.
