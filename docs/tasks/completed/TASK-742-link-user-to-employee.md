# TASK-742 — Vínculo entre usuário e funcionário pelo e-mail

**Status:** Concluída (mergeada na `develop`, `8941ef8`).\
**Branch:** `feature/TASK-742-link-user-to-employee`\
**Depende de:** [TASK-739](TASK-739-revoke-access-on-deactivation.md) mergeada na `develop`.\
**Ordem de execução:** TASK-739 → TASK-742 → TASK-738 → TASK-740, uma de cada vez, cada uma partindo da `develop` com a anterior já mergeada. Todas mexem no `EmployeeService` ou no `UserService`.\
**Regras do módulo:** [`docs/modules/usuarios-e-funcionarios.md`](../../modules/usuarios-e-funcionarios.md). Ao concluir, atualize a coluna "Situação" de lá.\
**Referências:** `api/app/Services/EmployeeService.php` (`create`, `update`, `linkUser`), `api/app/Http/Requests/StoreEmployeeRequest.php`, `api/app/Http/Requests/UpdateEmployeeRequest.php`, `api/app/Http/Requests/StoreUserRequest.php`, `api/app/Http/Requests/UpdateUserRequest.php`, `api/app/Http/Resources/EmployeeResource.php`, `web/src/modules/funcionarios/views/EmployeeFormView.vue`, `web/src/modules/funcionarios/api.ts`, `web/src/modules/funcionarios/messages.ts`, `web/src/shared/errors.ts`, `web/src/shared/components/AppModal.vue`.

## Contexto

Usuário (login) e funcionário (ficha da pessoa na instituição) são cadastros separados. A ligação entre eles é o `employees.user_id`, que é opcional. Hoje só existe um jeito de ligar os dois: "Criar acesso" no funcionário, que cria um usuário **novo**. Cada cadastro confere o e-mail só na própria tabela.

Reproduzido em 2026-11-29 no banco descartável:

| Passo | Resultado |
|---|---|
| 1. Criar funcionário `nutri311@example.com` sem acesso | 201 |
| 2. Criar usuário com o mesmo e-mail | 201, sem erro. Ficam dois cadastros da mesma pessoa, sem ligação. |
| 3. Dar acesso ao funcionário | **500** (`users_email_unique`) |

O mesmo 500 acontece quando o usuário já existia antes (por exemplo, um médico de fora que é contratado): dar acesso ao funcionário tenta criar um segundo usuário com o mesmo e-mail.

## Regras (definidas em 2026-11-30)

1. **Usuário sem funcionário é permitido.** O cadastro de usuário continua simples e rápido.
2. **Funcionário sem usuário é permitido**, e ele pode ser vinculado a um usuário.
3. **Só a tela de funcionário vincula.** A tela de usuários nunca liga um usuário a um funcionário.
4. **Ao criar um funcionário com o e-mail de um usuário sem vínculo, o funcionário pode ser vinculado a esse usuário.** O cadastro de funcionário completa o usuário que já existe.

Consequência das regras 3 e 4: a tela de usuários **recusa** o e-mail de um funcionário, com a mensagem **"Já existe um funcionário com este e-mail."** Se aceitasse, criaria o cadastro duplicado do passo 2 acima, que ela não pode vincular.

## Decisões

1. **A validação acontece ao clicar em Salvar.** Com e-mail livre e “Criar acesso” ligado, a API exige senha para criar um usuário. Com e-mail de usuário elegível, a API retorna 409 mesmo sem senha, e o app mostra **"Deseja vincular ao usuário <nome> (<papel>)?"** com os botões **Continuar** e **Cancelar**.
2. **O papel é o escolhido no cadastro do funcionário**, inclusive ao vincular o usuário de um admin. Se o papel enviado for o mesmo que o papel principal atual, preservar todos os papéis. Usar `UserRole::rolesToAssign()` na troca. Nesta entrega, o formulário e o modal aceitam `nurse` e `caregiver`, os papéis de funcionário disponíveis hoje. A TASK-738 amplia essa lista e cobre o vínculo com `head_nurse` (que também recebe `nurse`).
3. **Cancelar:** não salva o funcionário e volta ao formulário preenchido, para corrigir o e-mail.

4. **Só admin pode solicitar o resumo do candidato e confirmar um vínculo.** Um admin nunca vincula o próprio usuário, pois o vínculo trocaria seu papel de admin pelo papel escolhido no funcionário.
   - Quando o usuário encontrado é o próprio usuário logado, a API recusa com erro no campo e-mail: "Você não pode vincular o seu próprio usuário. Peça a outro administrador." Não aparece o modal.
   - Quando o papel muda, o modal avisa antes da confirmação, por exemplo: "O papel muda de Administrador para Enfermeiro."

5. **Funcionário sem "Criar acesso" ligado.** O modal mostra o campo **Papel**, preenchido com o papel do formulário quando houver. Continuar exige um papel escolhido.
6. **Vínculo também na edição.** Uma ficha sem usuário, salva com o e-mail de um usuário elegível, abre o mesmo modal com “Criar acesso” ligado ou desligado.
7. **Dados do usuário ao vincular.** O vínculo:
   - mantém a senha (o formulário não pede senha nesse caso);
   - o nome passa a ser o do funcionário, como já acontece ao editar um funcionário ligado;
   - mantém o status do usuário. Se a ficha ficar inativa e o usuário candidato estiver ativo, retornar 422 em `status` antes do modal e na confirmação. Isso preserva a regra de acesso da TASK-739.
8. **Quando não dá para vincular** (erro no campo e-mail, sem modal):
   - usuário de **outra unidade**: "Este e-mail é de um usuário de outra unidade.";
   - usuário **já vinculado** a outro funcionário: "Este e-mail já está vinculado a outro funcionário.";
   - usuário **excluído**: o e-mail continua ocupado (exclusão lógica). Mensagem: "Este e-mail é de um usuário excluído."

## Escopo

### API — cadastro de funcionário

- `StoreEmployeeRequest` e `UpdateEmployeeRequest` aceitam `link_user_id`, um inteiro opcional.
- Autorizar admin antes de devolver o resumo do usuário ou aceitar a confirmação de vínculo. Para enfermeira, ambos os caminhos retornam 403 sem dados do usuário e sem gravar. A restrição geral de criação e edição pela API fica na TASK-738.
- Usar o e-mail e a unidade finais da ficha. Em edição parcial, preservar o e-mail e a unidade atuais se esses campos forem omitidos. A unidade do candidato deve ser a mesma unidade efetiva da ficha.
- Quando o e-mail é de um usuário elegível e `link_user_id` não veio, a API responde **409** sem exigir senha e sem gravar nada:
  ```json
  {
    "message": "A user with this email already exists.",
    "user": { "id": 11, "name": "Nutri 311", "roles": ["nutritionist"], "status": "active" }
  }
  ```
  Os papéis vêm de `orderedRoleNames()`.
- Com `link_user_id` igual ao id desse usuário, o funcionário é salvo com `user_id`:
  - `role` é **obrigatório** e passa a ser o papel do usuário (`syncRoles(UserRole::rolesToAssign($role))`); se for o mesmo, nada muda;
  - o nome do usuário passa a ser o do funcionário;
  - `password` é ignorado e a senha não muda.
- Um `link_user_id` que não corresponde ao usuário do e-mail dá 422.
- Se o usuário do e-mail for o próprio usuário logado, a API responde 422 no campo `email` antes de qualquer 409 (decisão 4). Mensagem: `"You cannot link your own user. Ask another administrator."`.
- Os casos da decisão 8 dão **422** no campo `email`, com as mensagens em inglês.
- Com e-mail livre, ficha ativa e "Criar acesso" ligado, exigir senha na criação e na edição de ficha sem usuário. Sem senha, retornar 422 em `password`. Essa exigência vem depois da decisão entre vínculo e criação. E-mail livre com "Criar acesso" desligado salva apenas a ficha.
- Ao alterar o e-mail de uma ficha que já tem usuário, preservar o `user_id` e validar o novo endereço na tabela `users`, ignorando apenas o usuário vinculado. E-mail de outro usuário, inclusive excluído, dá 422 em `email` e mantém os dois cadastros como estavam. Esse caminho não abre o modal de vínculo.
- A resposta do funcionário vinculado traz `access` preenchido (`EmployeeResource`).

### API — cadastro de usuário

- `StoreUserRequest`: o `email` não pode ser de um funcionário. Contam só os funcionários não excluídos, de qualquer unidade.
- `UpdateUserRequest`: mesma regra ao trocar o e-mail, ignorando o funcionário vinculado ao próprio usuário. A regra adicional para o e-mail que será gravado na ficha vinculada entra na TASK-740, junto com a sincronização de usuário para funcionário.
- Mensagem: `"An employee with this email already exists."`.

### Web — formulário de funcionário

- Ao receber 409, abre um modal (`AppModal`):
  > **Deseja vincular ao usuário Nutri 311 (Nutricionista)?**
  > Ao continuar, o funcionário fica vinculado a esse usuário. O usuário mantém a senha e passa a ter o papel **Enfermeiro**, do cadastro do funcionário. O nome passa a ser "<nome do funcionário>".
  > *(Só quando o papel muda:)* O papel muda de Nutricionista para Enfermeiro.
  > *(Só sem "Criar acesso":)* campo **Papel** obrigatório (decisão 5)
  >
  > [Cancelar] [Continuar]
- O primeiro Salvar envia o formulário mesmo com a senha vazia. Se a API indicar que a senha é obrigatória para um usuário novo, exibir o erro no campo e preservar os dados preenchidos.
- **Continuar:** reenvia os dados do cadastro com `link_user_id` e `role`, sem senha. No sucesso, segue o fluxo normal de salvar.
- **Cancelar:** não salva e volta ao formulário preenchido (decisão 3).
- Os textos do modal e as mensagens novas de erro vão para o catálogo (pt-BR e en). As mensagens da API entram como padrões novos em `shared/errors.ts`.

### Web — formulário de usuário

- O 422 do e-mail aparece no campo, traduzido: "Já existe um funcionário com este e-mail."

## Testes

### Pest

- Caso `nutri311` invertido: usuário existe, criar funcionário com o mesmo e-mail sem `link_user_id` dá 409 com o resumo do usuário e não grava funcionário. Com `link_user_id` e `role`, dá 201: o funcionário fica com `user_id`, a senha não muda, o nome muda e o papel passa a ser o do funcionário.
- Papel igual ao atual: preservar todos os papéis. Usuário inativo vinculado continua inativo. Ficha inativa com candidato ativo recebe 422 em `status` e mantém o usuário intacto.
- Usuário admin vinculado por **outro** admin com papel `nurse` deixa de ser admin.
- Admin tentando vincular o **próprio** usuário: 422 no campo `email`, sem 409 e sem alterar papéis. Com `link_user_id` do próprio usuário: também 422.
- `link_user_id` sem `role`: 422.
- Edição: funcionário sem usuário, trocando o e-mail para o de um usuário sem vínculo, recebe 409. Com `link_user_id`, o vínculo é feito.
- "Criar acesso" sem senha dá 409 com candidato elegível. Com e-mail livre, o mesmo envio dá 422 em `password`, tanto na criação quanto ao editar ficha sem usuário. Com senha válida e e-mail livre, cria o acesso normalmente.
- Edição de ficha já vinculada com e-mail de outro usuário, ativo ou excluído: 422 em `email`, sem alterar o e-mail de nenhum dos dois cadastros ou o `user_id` da ficha. E-mail livre atualiza os dois.
- Decisão 8: usuário de outra unidade, usuário já vinculado e usuário excluído dão 422 com a mensagem certa.
- `link_user_id` de outro usuário: 422.
- Cadastro de usuário com o e-mail de um funcionário: 422. Ao editar o usuário vinculado mantendo o próprio e-mail: 200. O e-mail de um funcionário excluído não bloqueia.
- Enfermeira da mesma unidade recebe 403 tanto na solicitação do resumo quanto no envio de `link_user_id`, sem dados do candidato e sem gravação.
- Isolamento: o 409 só devolve candidato da unidade efetiva da ficha. Na edição parcial de uma ficha em outra unidade, manter a unidade da ficha quando `facility_id` for omitido, inclusive quando a unidade do admin for diferente.

### Vitest

- Formulário de funcionário:
  - com “Criar acesso” ligado e senha vazia, o primeiro Salvar chega à API, e o 409 abre o modal com "Deseja vincular ao usuário <nome> (<papel>)?";
  - com e-mail livre, o 422 em `password` aparece no campo e preserva os dados preenchidos;
  - o aviso de troca de papel aparece só quando o papel muda;
  - sem "Criar acesso", o modal exige o papel;
  - Continuar reenvia com `link_user_id` e `role`;
  - Cancelar não salva e mantém o formulário preenchido;
  - os erros das decisões 4 (próprio usuário) e 8 aparecem no campo e-mail.
- Formulário de usuário: o erro de e-mail de funcionário aparece traduzido no campo.
- `shared/errors.ts` traduz as mensagens novas.
- Paridade pt-BR/en.

### Comandos

- API: `docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.
- Web: `npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] Criar um funcionário com o e-mail de um usuário sem vínculo mostra o modal "Deseja vincular ao usuário <nome> (<papel>)?", e Continuar vincula os dois sem pedir senha.
- [ ] Depois do vínculo, o usuário tem o papel do cadastro do funcionário.
- [ ] Quando o papel muda, o modal avisa antes do Continuar.
- [ ] Um admin nunca consegue vincular o próprio usuário; só outro admin.
- [ ] Só admin recebe o 409 de vínculo e confirma a associação. O resumo só inclui candidato da unidade efetiva da ficha.
- [ ] A tela de usuários recusa o e-mail de um funcionário com "Já existe um funcionário com este e-mail."
- [ ] Nenhuma combinação de e-mail entre os dois cadastros dá erro 500. Requisições simultâneas com o mesmo e-mail novo não são cobertas: o projeto não trata concorrência no MVP.
- [ ] Os fluxos da tarefa não gravam usuário e funcionário com o mesmo e-mail sem vinculá-los. Duplicidades já existentes podem ser resolvidas editando a ficha e confirmando o vínculo.

## Fora do escopo

- Desvincular um usuário de um funcionário.
- Vincular pela tela de usuários (regra 3).
- Restaurar usuário excluído.
- Trocar a senha no momento do vínculo (dá para fazer depois).
