# TASK-741 — Formulário de funcionário: campo Ala e modal "Nova Ala"

**Status:** Concluída (mergeada na `develop`, `be6c236`).\
**Branch:** `fix/TASK-741-employee-wing-field`\
**Depende de:** nada.\
**Referências:** `web/src/modules/funcionarios/views/EmployeeFormView.vue` (campo "Ala / Posto de Atendimento Principal", botão `btn-new-wing`, modal `modal-wing`, `canCreateWing`, `saveWing`), `web/src/modules/funcionarios/messages.ts` (`wingModal`), `web/src/shared/components/AppModal.vue`, `web/src/modules/wings/api.ts`, `api/app/Policies/WingPolicy.php`, `api/app/Http/Requests/StoreWingRequest.php`, `api/app/Http/Controllers/Api/WingController.php`.

## Problemas relatados (2026-11-29, com captura)

Todos são no **formulário de funcionário** (novo e editar), no campo de ala e no modal "Nova Ala / Posto de Atendimento" que abre a partir dele.

1. **O botão "+ Nova Ala" vaza do card no celular.** Fica na mesma linha do campo Ala, com `shrink-0`. Medido em 360 px: o botão termina em 331 px e o card em 334 px. Ele passa do espaço interno do card e encosta na borda, e o campo fica espremido ("Selecione a ala..."). O pedido é que o botão fique **na linha de baixo do campo Ala** no celular.
2. **O título do modal é cortado** em 360 e 390 px: "Nova Ala / Posto de Atendim...".
3. **Falta a unidade no modal.** A ala é sempre criada na unidade de quem está logado:
   - O botão só aparece quando a unidade do formulário é a do próprio usuário (`canCreateWing`). Quando o admin cadastra ou edita um funcionário de outra unidade, o botão some.
   - O modal não mostra em qual unidade a ala vai ser criada.

### Encontrado na análise

- O rótulo "Nome" do modal está escrito direto no template, sem tradução (`EmployeeFormView.vue`, campo `wing_name`).

## Decisões

1. **Posição do botão no celular.**
   - abaixo do campo Ala, alinhado à esquerda, com a largura do texto;
   - a partir de `sm` (640 px), volta para o lado do campo, como hoje.
2. **Título do modal.** Usar "Nova ala ou posto" em pt-BR e o equivalente em en, no catálogo do formulário de funcionário.
3. **Unidade no modal.**
   - o modal mostra a unidade **só para leitura**: é a unidade do funcionário que está sendo cadastrado, escolhida no campo Unidade do formulário;
   - a ala é criada nessa unidade, enviando `facility_id`.
4. **Permissão (API).** Ao criar ala, o admin pode informar `facility_id` de qualquer unidade existente, como já faz com usuários e funcionários (TASK-709). A enfermeira continua criando apenas na própria unidade.
   - **Admin sem unidade própria:** a coluna `wings.facility_id` aceita nulo, e `facilityIdFor(null)` devolve a unidade do admin, que é nula. Sem cuidado, isso cria uma ala sem unidade, que nenhum funcionário consegue selecionar. Por isso, para esse admin, `facility_id` é **obrigatório** (422 sem ele). No web, o modal só salva com uma unidade escolhida no formulário.
   - A regra vale para todo `POST /wings`. O formulário `/alas/nova` continua sem seletor de unidade. Admin com unidade própria continua criando nela. Admin sem unidade própria recebe 422 ao salvar, com mensagem visível orientando a escolher a unidade no formulário de funcionário e usar o atalho de criação de ala.

## Escopo

### Web — formulário de funcionário

- Campo Ala: abaixo de `sm`, o botão "+ Nova Ala" vai para a linha de baixo, dentro do card. A partir de `sm`, continua ao lado.
- Modal:
  - título sem corte (decisão 2);
  - linha "Unidade: <nome>" só para leitura;
  - "Nome" passa a vir do catálogo (pt-BR e en).
- `saveWing` envia `facility_id` com a unidade do formulário quando quem cadastra é admin.
- `canCreateWing` permite que o admin abra o modal para a unidade do funcionário, inclusive em outra unidade. Sem unidade selecionada, o modal orienta a selecionar uma e impede o envio.
- A ala criada entra na lista do campo e fica selecionada, como hoje.

### API

- `StoreWingRequest`: aceita `facility_id` (inteiro, unidade existente); ignorado para quem não é admin (`facilityIdFor`). Obrigatório quando o admin não tem unidade própria (`Rule::requiredIf`).
- `WingController::store`: usa `facilityIdFor`.
- `WingPolicy::create`: admin sempre pode criar (a validação garante a unidade); enfermeira só com unidade.
- Ver, editar e desativar alas de outra unidade pela tela de Alas ficam fora daqui.
- Atualizar o `AGENTS.md`: incluir "criar ala" na exceção do `facility_id` do admin.

### Web — formulário próprio de Alas

- Em `/alas/nova`, exibir como erro geral a validação de `facility_id` ausente para admin sem unidade. Localizar a mensagem em pt-BR e en, com a orientação da decisão 4. O formulário atual já recebe erros por campo e precisa tornar visível esse erro, pois não possui controle `facility_id`.

## Testes

### Vitest

- Em 360 px, o botão fica abaixo do campo (classe de layout por breakpoint) e continua abrindo o modal.
- Modal:
  - mostra a unidade do formulário;
  - o admin cria a ala com o `facility_id` dessa unidade, e a enfermeira não envia `facility_id`;
  - o título vem do catálogo e usa o texto curto da decisão 2;
  - o rótulo "Nome" vem do catálogo.
- Admin com o formulário em outra unidade vê o botão e seleciona a ala recém-criada na unidade da ficha.
- Admin sem unidade própria, com o campo Unidade do formulário vazio: o modal não salva e pede a unidade.
- Paridade pt-BR/en.
- `/alas/nova`: 422 em `facility_id` ausente mostra a orientação em erro geral, preservando o formulário preenchido.

### Pest

- O admin cria ala em outra unidade com `facility_id`.
- A `facility_id` enviada pela enfermeira é ignorada.
- Unidade inexistente: 422.
- Admin sem unidade própria: 422 sem `facility_id` e 201 com ele. Nenhuma ala é gravada com `facility_id` nulo.
- Admin com unidade própria: omitir `facility_id` continua criando ala na própria unidade.
- Ajustar o teste `ignores facility_id changes sent by the client`, que hoje confirma a regra antiga para o admin.

### Conferência visual

- Formulário de funcionário em 360 e 390 px: nada passa do card, e o título do modal aparece inteiro.

### Comandos

- Web: `npm run test`, `npm run lint` e `npm run build` em `web/`.
- API: `docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Em 360 px, o botão "+ Nova Ala" fica dentro do card, abaixo do campo Ala.
- [ ] O título do modal aparece inteiro no celular.
- [ ] O modal mostra em qual unidade a ala vai ser criada, e ela é criada nessa unidade.
- [ ] Nenhum texto fixo no modal.
- [ ] O formulário próprio de Alas mantém a criação na unidade do admin quando ela existe e exibe a orientação se o servidor exigir `facility_id`.

## Fora do escopo

- Tela de Alas (`/alas`): seletor de unidade na lista e no formulário próprio, título e botão.
- Ver, editar e desativar alas de outra unidade.
- Os outros campos do formulário de funcionário (ex.: a unidade usa `<select>` nativo e os demais campos usam listbox).

## Observação

Uma implementação adiantada ficou guardada no stash `TASK-741 wing facility (implementação adiantada, aguardando revisão da tarefa)`. Ela foi feita para a tela de Alas, por engano, e **não** corresponde a esta tarefa. Só a parte da API (decisão 4) pode ser aproveitada. Pode ser descartada depois da revisão.
