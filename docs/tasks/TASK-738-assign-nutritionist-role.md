# TASK-738 — Papéis de nutricionista e cozinha nos cadastros de usuário e de funcionário

**Status:** Planejada — decisões confirmadas em 2026-11-29.\
**Branch:** `feature/TASK-738-assign-nutritionist-role`\
**Depende de:** [TASK-742](TASK-742-link-user-to-employee.md) mergeada na `develop`.\
**Ordem de execução:** TASK-739 → TASK-742 → TASK-738 → TASK-740, uma de cada vez, cada uma partindo da `develop` com a anterior já mergeada. Todas mexem no `EmployeeService` ou no `UserService`. A TASK-741 é independente.\
**Relacionadas:** [TASK-739](TASK-739-revoke-access-on-deactivation.md) (acesso de quem sai), [TASK-740](TASK-740-employee-list-server-side.md) (lista de funcionários). Saíram do mesmo levantamento das telas de usuário e funcionário (2026-11-29).\
**Regras do módulo:** [`docs/modules/usuarios-e-funcionarios.md`](../modules/usuarios-e-funcionarios.md). Ao concluir, atualize a coluna "Situação" de lá.\
**Referências:** `web/src/shared/composables/usePermission.ts` (`AVAILABLE_ROLES`), `web/src/modules/users/views/UserFormView.vue`, `web/src/modules/users/views/UserListView.vue`, `web/src/modules/users/messages.ts`, `web/src/modules/funcionarios/views/EmployeeFormView.vue`, `web/src/modules/funcionarios/types.ts`, `api/app/Http/Requests/StoreEmployeeRequest.php`, `api/app/Http/Requests/UpdateEmployeeRequest.php`, `api/app/Services/EmployeeService.php`, `api/app/Enums/UserRole.php`.

## Contexto

O backend já tem o papel `nutritionist` (`UserRole`), e o app já tem telas para ele (Nutrição, registro de hidratação/refeição, relatórios). Mas hoje não dá para criar uma nutricionista pelo app:

| Tela | Situação hoje |
|---|---|
| Novo/editar usuário | A API aceita qualquer valor de `UserRole`, mas o formulário só oferece `AVAILABLE_ROLES` (`admin`, `head_nurse`, `nurse`, `caregiver`, `doctor`, `familiar`). Faltam `nutritionist` e `kitchen`. A tela de usuário continua oferecendo todos os papéis: é por ela que entram as pessoas externas (médico, nutricionista, familiar). O comentário em `usePermission.ts` já previa "até uma task torná-lo atribuível". |
| Filtro de papel na lista de usuários | Usa a mesma lista, então não filtra nutricionista nem cozinha. |
| Novo/editar funcionário com acesso ao sistema | A API só aceita `nurse` ou `caregiver` (`Rule::in(['nurse', 'caregiver'])`), e o formulário só oferece esses dois. O cargo "Nutricionista" existe, mas a funcionária não recebe o papel `nutritionist`. |

### Bug encontrado na análise (funcionário)

Ao editar um funcionário cujo usuário tem outro papel (por exemplo `head_nurse`, `nutritionist` ou `kitchen`), o formulário não reconhece o papel e mostra **Cuidador** (`DEFAULT_ROLE`, `EmployeeFormView.vue:216-219`). Ao salvar, envia `role: "caregiver"`, e o `EmployeeService::linkUser` troca o papel do usuário com `syncRoles`. **Salvar o cadastro sem mexer em nada rebaixa o usuário para cuidador.**

Além disso, o `linkUser` usa `syncRoles($data['role'])` e `assignRole($data['role'])` direto. Para `head_nurse`, isso perde o papel `nurse` que o `UserService` concede com `UserRole::rolesToAssign`.

### Diferenças entre as duas telas (capturas de 2026-11-30)

| | Funcionário — card "Acesso ao Sistema" | Usuário — "Perfil de Acesso & Papel" |
|---|---|---|
| Título do campo | "Perfil de Permissão" | "Perfil de Acesso & Papel" (texto fixo, sem tradução) |
| Controle | Lista suspensa, só com o nome do papel | Cards com nome **e descrição** de cada papel |
| Papéis oferecidos | Enfermeiro, Cuidador | Administrador, Enfermeira chefe, Enfermeiro, Cuidador, Médico, Familiar |
| Nutricionista e cozinha | Não | Não |
| Login | Campo "Login de Acesso" só leitura, que mostra o e-mail. Com o e-mail vazio, aparece o exemplo "Ex: joao.lima", que parece um nome de usuário e contradiz a dica "O login será o e-mail cadastrado". | Campo e-mail comum |

Os rótulos também misturam gêneros: "Enfermeira chefe", mas "Enfermeiro" (`common.roles`).

## Decisões

1. **`kitchen` entra junto:** confirmado em 2026-11-29.
2. **Papéis de acesso no cadastro de funcionário:** confirmado em 2026-11-30. São `nurse`, `head_nurse`, `caregiver`, `nutritionist`, `kitchen` e `doctor`. Fora ficam:
   - `admin`: acesso total, só pelo cadastro de usuário;
   - `familiar`: nunca é funcionário, só pelo cadastro de usuário.

   O papel não diz se a pessoa é funcionária. Médico e nutricionista podem ser **externos**: nesse caso, o acesso é criado pela tela de usuário, sem funcionário. Quando fazem parte da equipe, o acesso vem da tela de funcionário, por "Criar acesso" ou pelo vínculo da TASK-742, que usa o papel do funcionário. Sem `doctor` na lista, um médico da equipe vinculado perderia o papel de médico.

   Não dá para usar `UserRole::staffValues()`, que exclui `doctor` (a escala de funcionários não inclui médico). Definir uma lista própria, por exemplo `UserRole::employeeAccessValues()`.
3. **Só o admin cadastra funcionários:** confirmado em 2026-11-29. Hoje a API deixa a enfermeira criar e editar funcionários, inclusive dando acesso ao sistema, enquanto as telas são só do admin. Com a decisão 2, isso deixaria uma enfermeira criar uma conta de enfermeira-chefe pela API. A API passa a seguir as telas.

## Escopo

### Usuários (web)

- Acrescentar `nutritionist` e `kitchen` a `AVAILABLE_ROLES`. Atualizar o comentário do arquivo.
- Descrições dos novos papéis em `users.form.roleDescriptions`, com paridade pt-BR/en.
- O filtro de papel da lista de usuários passa a oferecer os novos papéis.

### Funcionários (API)

- `EmployeePolicy`: `create` e `update` passam a ser só do `admin`, e `delete` já é. Isso cobre também a foto do funcionário (`EmployeePhotoController` usa `update`). `viewAny` e `view` continuam aceitando a enfermeira da própria instituição (leitura).
- Rota web `funcionarios-detail`: `meta.roles` passa de `admin`, `nurse`, `caregiver` para `admin`, `nurse`, igual a `EmployeePolicy::view`. Hoje o cuidador abre a rota e a API recusa com 403.

- `StoreEmployeeRequest` e `UpdateEmployeeRequest`: `role` aceita a lista da decisão 2. Definir a lista uma vez (por exemplo, `UserRole::employeeAccessValues()`), sem repetir valores nas duas requests.
  - Exigir `role` na criação de acesso para funcionário sem usuário e na confirmação de vínculo da TASK-742. Quando a ficha já tem usuário, aceitar a edição com `access_enabled: true` e `role` omitido, preservando todos os papéis existentes.
  - Reutilizar a mesma lista no modal de vínculo da TASK-742. Até esta tarefa ser entregue, o modal oferece `nurse` e `caregiver`.
- `EmployeeService::linkUser`:
  - usar `UserRole::rolesToAssign()` ao criar e ao trocar o papel, como o `UserService`;
  - só trocar o papel quando o valor enviado for diferente do papel principal atual, lido com `$user->orderedRoleNames()->first()`.
- O `EmployeeResource` passa a devolver em `access.role` o papel principal com `orderedRoleNames()->first()`, e não mais `getRoleNames()->first()`. O `getRoleNames()` não garante a ordem; o `orderedRoleNames()` (`User.php`) põe `head_nurse` na frente de `nurse`, e o `UserResource` já usa esse método.

### Seletor de papel igual nas duas telas (web)

- Um componente só para escolher o papel, com **nome e descrição** de cada papel (os cards da tela de usuário), usado nas duas telas. Ele recebe a lista de papéis que cada tela oferece. Fica no módulo `users`, que é dono das descrições (`users.form.roleDescriptions`), e é exportado para `funcionarios`.
- O mesmo título nas duas telas, vindo do catálogo. Proposta: **"Perfil de acesso"**, que também substitui o texto fixo "Perfil de Acesso & Papel".
- Descrições novas para `nutritionist` e `kitchen`, em pt-BR e en. `doctor` já tem descrição.
- No celular, os cards ficam em uma coluna. A tela de usuário já faz isso (`grid-cols-1 sm:grid-cols-2`).
- Teclado e leitor de tela: os cards continuam sendo um grupo de opções exclusivas (`radio`), com o mesmo nome acessível do título.

### Funcionários (web)

- Card "Acesso ao Sistema": o campo de login mostra o e-mail do funcionário. Com o e-mail vazio, mostra "Preencha o e-mail acima" em vez de "Ex: joao.lima".

- `EmployeeRole` e as opções do formulário passam a ter os papéis da decisão 2, com os rótulos de `common.roles.*`.
- **Corrigir o bug:** ao editar, o formulário mostra o papel atual do usuário, qualquer que seja. Se o papel atual não estiver entre as opções (por exemplo `admin`), o formulário não envia `role` e mostra o papel como informação, sem permitir trocar por ali.

## Testes

### Pest (API)

- Criar e editar funcionário com acesso como `nutritionist`, `kitchen` e `head_nurse`. O `head_nurse` recebe também `nurse`.
- `doctor` é aceito como papel de acesso de funcionário.
- `admin` e `familiar` são recusados (422) como papel de acesso de funcionário.
- Editar uma ficha vinculada a um `admin` ativo com `access_enabled: true` e sem `role` dá 200 e mantém todos os papéis. Criar acesso ou confirmar um novo vínculo sem `role` dá 422.
- Confirmar vínculo com `head_nurse` pelo fluxo da TASK-742 atribui também `nurse`.
- Editar um funcionário `head_nurse` enviando `head_nurse` não remove `nurse`.
- `access.role` de um funcionário `head_nurse` + `nurse` é `head_nurse`, mesmo com os papéis atribuídos na ordem inversa (`nurse` primeiro).
- Isolamento entre instituições e RBAC continuam cobertos pelos testes existentes; acrescentar o caso novo onde o arquivo já testa papéis.
- Enfermeira: 403 ao criar, editar e trocar a foto de funcionário. Continua podendo listar e ver os da própria instituição.
- Testes atuais que usam a enfermeira para criar funcionário passam a usar o admin ou a esperar 403. Exemplos: `allows a nurse to create an employee` e `ignores facility_id sent by a nurse on create` (`EmployeeApiTest.php`), e o `postJson('/api/employees')` da enfermeira em `WingAssignmentTest.php`. Conferir também `Staff/StaffCoverageTest.php`.

### Vitest (web)

- Formulário de usuário: `nutritionist` e `kitchen` aparecem como opção, com rótulo e descrição; criar envia o papel certo.
- Lista de usuários: o filtro oferece os novos papéis.
- Router: o cuidador é mandado de volta ao início em `/funcionarios/:id`; a enfermeira abre.
- Formulário de funcionário:
  - as opções de acesso são as da decisão 2;
  - editar um funcionário `nutritionist` mostra Nutricionista selecionado e envia `nutritionist`;
  - editar uma ficha com usuário ativo e papel fora das opções mostra o papel em leitura e salva com `access_enabled: true` sem enviar `role`;
  - o modal de vínculo da TASK-742 oferece a lista ampliada de papéis de funcionário.
- Seletor de papel: mostra nome e descrição de cada papel recebido; marca o papel atual; emite o papel escolhido; é usado nas duas telas com listas diferentes.
- Campo de login do funcionário: com e-mail vazio, mostra o texto de orientação, não o exemplo.
- Paridade pt-BR/en.

### Comandos

- API: `docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.
- Web: `npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] As telas de usuário e de funcionário escolhem o papel com o mesmo componente, título e descrições.

- [ ] O admin cria e edita usuários nutricionista e cozinha pela tela de usuários.
- [ ] O admin cadastra uma funcionária com cargo Nutricionista e acesso como nutricionista, e ela entra no app com o menu de nutricionista.
- [ ] Editar e salvar um funcionário sem mexer no papel nunca muda os papéis do usuário.
- [ ] Um funcionário `head_nurse` continua com `nurse` depois de editado.
- [ ] Só o admin cria e edita funcionários, pela tela e pela API.

## Fora do escopo

- Acesso do familiar a relatórios do residente: ideia para o futuro, sem task por enquanto.
- Liberar a tela de Residentes para `nutritionist` (a API permite, a rota não). Fica para outra task.
- Ligar automaticamente o cargo (`EmployeePosition`) ao papel de acesso.
- Padronizar o gênero dos rótulos de papel ("Enfermeira chefe" × "Enfermeiro"): fica para decisão à parte, porque muda textos em todo o app.
- Abrir as telas de funcionário para a enfermeira (decidido: só o admin cadastra).
