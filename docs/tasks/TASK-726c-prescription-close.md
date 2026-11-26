# TASK-726c — Prescrição Dietética: encerrar sem substituir e restringir o `PUT`

**Status:** Planejada (depende da TASK-726a)\
**Branch:** `feature/TASK-726c-prescription-close`\
**Referências:** [TASK-726a](TASK-726a-prescription-view.md), `NutritionalPrescriptionController::update`, `UpdateNutritionalPrescriptionRequest`, `NutritionalPrescriptionPolicy`, `PrescriptionService`, `api/tests/Feature/NutritionalPrescriptionApiTest.php`, `api/tests/Feature/Nutrition/NutritionalAuditTest.php`, `api/tests/Feature/Nutrition/MultiTenantIsolationTest.php`.

## Objetivo

Duas coisas pequenas e ligadas:

1. Permitir **encerrar** a prescrição ativa sem criar outra (por exemplo, alta, óbito ou transferência para dieta enteral fora do módulo).
2. Restringir o `PUT /api/nutritional-prescriptions/{id}`. Hoje o controller grava pelo `PUT` dieta, via, espessamento, metas e datas. Após este recorte, essas alterações exigem criar uma nova prescrição pelo POST. A TASK-726b oferece o preenchimento a partir da ativa e pode ser entregue separadamente.

## Contrato do `PUT`

- **Aceita só duas chaves:**
  - `is_active`: somente o booleano JSON `false`, verificado sem coerção.
  - `notes`: `nullable|string`. Ausente preserva as observações existentes. `null` explícito limpa as observações.
- **Rejeitar com 422 qualquer outra chave presente no corpo**, inclusive campos desconhecidos e valores nulos. Isso inclui dieta, via, espessamento, metas, datas, refeições e identificadores. `missing` pode validar chaves conhecidas. Para cumprir o contrato completo, conferir também o conjunto de chaves recebido. A regra `prohibited` do Laravel aceita valores vazios e não atende a esse contrato.
- **Gravação com lista explícita:** o controller passa ao serviço os campos validados com `$request->safe()->only(['is_active', 'notes'])`. O serviço define os campos gravados, calcula `valid_until` no encerramento e aplica as observações na mesma operação. Se o encerramento for rejeitado, as observações da mesma requisição permanecem como estavam.
- **Requisição vazia** (`{}`) responde 422 (nada a fazer).
- Mensagens de validação e de erro em inglês.

## Encerramento

- `is_active: false` encerra. O servidor calcula `valid_until` conforme o início da vigência.
  - vigência já começou (`valid_from <= now()`): `valid_until = now()`;
  - início de vigência futuro (o POST aceita): `valid_until = valid_from`, preservando um intervalo de vigência de duração zero. A mudança para encerrada é imediata.
- Encerrar é definitivo, como os estados terminais do `MedicationSchedule`: `is_active: true` responde 422, e encerrar uma prescrição já encerrada responde 422. Reativar poderia deixar duas ativas no mesmo residente.
- `notes` continua editável na ativa e na encerrada, sozinho ou junto com o encerramento.
- Lógica num método de serviço (por exemplo, `PrescriptionService::closePrescription` e `updateNotes`, ou um `updatePrescription` com a lista explícita). O controller continua fino: Request → Service → Resource.
- A resposta continua com `NutritionalPrescriptionResource`, carregando `resident`, `dietitian` e `prescribedMeals.items`. A tela usa essa resposta para atualizar o detalhe selecionado.
- Auditoria: manter o `RecordModified` (`update`) que o controller já dispara. Não criar evento novo.
- Conferir por busca que nenhum código da API, dos seeders ou do frontend usa o `PUT` com as chaves que passam a ser `missing`.

## Autorização antes da validação

Hoje o `authorize()` do `UpdateNutritionalPrescriptionRequest` devolve `true` e a policy só é checada no controller, depois da validação. A checagem precisa rodar antes para manter o 403 mesmo quando o corpo também é inválido.

- Mover a checagem para `UpdateNutritionalPrescriptionRequest::authorize()`, usando `NutritionalPrescriptionPolicy::update` para a prescrição vinculada ao parâmetro `nutritional_prescription`. O Laravel roda `authorize()` antes das regras, então **403 prevalece sobre 422** para uma prescrição existente. Remover a checagem duplicada do `update` no controller.
- Unidade diferente e papel sem escrita respondem 403 com qualquer payload, inclusive inválido.

## Frontend

- Na página da TASK-726a, na prescrição ativa, o botão "Encerrar prescrição" para `admin` e `nutritionist`. Se a TASK-726b já estiver disponível, exibir ao lado de "Nova versão".
- `AppConfirmDialog` (`tone="danger"`) explicando que as refeições dessa prescrição saem da produção da cozinha e deixam de aparecer para os cuidadores. O residente continua na lista do cuidador e aparece como "Sem prescrição ativa" quando ficar sem uma ativa.
- Ao confirmar, enviar um único `PUT` com `{ is_active: false }` para a prescrição apresentada no diálogo. Bloquear novo envio enquanto a requisição estiver pendente. Em sucesso, mostrar toast, aplicar a resposta ao detalhe se a seleção ainda for a mesma e atualizar o histórico do residente. Se a URL mudar, a resposta não deve substituir o detalhe ou o histórico de outro residente. Mostrar erros com `extractApiErrorLocalized`.
- Função nova em `api.ts` (`closeNutritionalPrescription(id)`), com o tipo de retorno existente.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Testes

### Pest (API)

Novos, em `NutritionalPrescriptionApiTest.php`:

- `admin` e `nutritionist` encerram a ativa: `is_active` falso e `valid_until` igual a agora (`Carbon::setTestNow`).
- Prescrição com `valid_from` amanhã: encerrar grava `valid_until = valid_from`.
- `is_active: true`, `is_active: 0`, `is_active: "false"`, `is_active: null` e `{}` respondem 422. Encerrar uma já encerrada com `notes` no mesmo payload responde 422 e preserva as observações.
- **Cada chave clínica** (`diet_type`, `route`, `thickening_level`, `caloric_target_kcal`, `hydration_target_ml`, `valid_from`, `valid_until`) com valor válido **e com `null`** responde 422, e o valor gravado no banco não muda. Cobrir também uma chave desconhecida em um payload que seria aceito sem ela.
- `notes` é atualizável na ativa e na encerrada, e enviar só `notes` preserva status e vigência. Enviar `notes: null` limpa o campo. Encerrar sem enviar `notes` preserva o valor anterior.
- **403 antes de 422:** `caregiver` com payload inválido (`caloric_target_kcal: null`) responde 403; `admin` da unidade A com payload inválido numa prescrição da unidade B responde 403.
- `nurse`, `caregiver`, `kitchen` e `familiar` não encerram (403).
- `Event::fake()` + `assertDispatched(RecordModified::class)` ao encerrar e ao mudar `notes`. Conferir ação `update`, prescrição, residente e autor. Requisições rejeitadas não disparam o evento.

Testes atuais que mudam:

| Arquivo e teste | Hoje | Passa a |
|---|---|---|
| `NutritionalPrescriptionApiTest`: `admin of facility A updates a facility A prescription` | metas + `is_active: false`, espera 200 com as metas novas | `{ is_active: false, notes }`, espera 200, encerrada e metas inalteradas |
| `NutritionalPrescriptionApiTest`: `nutritionist updates a facility A prescription` | muda metas, espera 200 | muda só `notes`, espera 200 |
| `NutritionalPrescriptionApiTest`: `dispatches RecordModified on update` | envia meta | envia `{ is_active: false }` |
| `NutritionalPrescriptionApiTest`: `update rejects resident_id (422)` | `prohibited` | continua 422, agora por `missing` |
| `Nutrition/NutritionalAuditTest`: `dispatches RecordModified with the correct payload when updating a dietary prescription` | meta + `notes`, espera 200 | só `notes`, espera 200 e o `RecordModified` |

Testes atuais que **não** mudam, de propósito:

- `caregiver cannot update a prescription (403)`, `family member cannot update a prescription (403)`, `admin of facility A cannot update a facility B prescription (403)` e `Nutrition/MultiTenantIsolationTest` (`admin A receives 403 when updating a facility B prescription`) enviam `caloric_target_kcal`, que agora é inválido. Continuam esperando 403: são a prova de que a autorização vem antes da validação.

### Vitest

- "Encerrar prescrição" só na ativa e só para os papéis de escrita. Confirmar envia `{ is_active: false }` uma vez mesmo com cliques repetidos, atualiza o detalhe pela resposta e atualiza o histórico. Cancelar não envia. Erro da API aparece traduzido. Trocar de residente durante a requisição não substitui os dados do residente novo pela resposta anterior.

### Comandos

`docker compose exec api php artisan test`, `docker compose exec api ./vendor/bin/pint --test`, e em `web/` `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] A prescrição ativa pode ser encerrada sem criar outra, com confirmação, e a data de fim nunca fica antes do início da vigência.
- [ ] O `PUT` não muda mais o conteúdo clínico, nem com `null`; mudanças clínicas só por nova versão (TASK-726b).
- [ ] Encerramento definitivo: nenhuma prescrição volta a ficar ativa pelo `PUT`.
- [ ] Usuário sem acesso recebe 403 mesmo com payload inválido.
- [ ] Policy, isolamento entre unidades e auditoria cobertos por testes, inclusive os arquivos de auditoria e isolamento.
- [ ] Testes, Pint, lint e build passam.

## Fora do escopo

- Excluir prescrição (`DELETE` continua como está).
- Reativar uma prescrição encerrada ou escolher a data de fim.
- Condição de concorrência no encerramento (decisão do MVP).
