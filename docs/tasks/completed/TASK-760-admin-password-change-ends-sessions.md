# TASK-760 — Encerrar as sessões quando o administrador troca a senha

**Status:** Concluída (na `develop`, `6eaa6cf`).\
**Branch:** `feature/TASK-760-admin-password-change-ends-sessions`\
**Depende de:** nada pendente. Independe da [TASK-758b](TASK-758b-login-code-hardening.md).\
**Referências:** `api/app/Services/UserService.php`, `api/app/Services/EmployeeService.php`, `api/app/Services/PasswordRecoveryService.php`, `web/src/modules/users/views/UserFormView.vue`, `web/src/modules/funcionarios/views/EmployeeFormView.vue`, `docs/modules/usuarios-e-funcionarios.md`.

## Contexto

Antes desta task, quando o administrador trocava a senha de alguém, quem já estava conectado continuava conectado, por até 7 dias. Se a troca foi por suspeita de acesso indevido, ela não tirava o invasor. As outras duas formas de mudar a senha já encerram sessões:

| Forma | Sessões | Link de redefinição pendente |
|---|---|---|
| Link de redefinição (TASK-757) | Encerra todas | Usado e apagado |
| Configurações (TASK-756) | Encerra as outras, mantém a atual | Apagado |
| Administrador, antes | **Nenhuma** | **Continua valendo** por até 60 minutos |

O administrador troca a senha em dois lugares, e os dois precisam mudar:

- tela de **usuários**: `UserService::update`;
- tela de **funcionários**, no usuário já vinculado: `EmployeeService::linkUser`.

## Decisão

**O administrador que troca a própria senha por uma dessas telas** continua conectado onde fez a troca, e as outras sessões dele são encerradas, como em Configurações.

## Escopo

### API

- Senha enviada nas duas telas: na mesma transação, **depois** de gravar a senha, apagar todos os tokens da pessoa (na própria conta, todos menos o atual) e o link de redefinição pendente. Gravar a senha primeiro trava a linha do usuário, como nos outros fluxos.
- Um só método para os dois serviços, sem repetir a regra. `changeOwnPassword` pode usá-lo, se não mudar o comportamento.
- Vale para qualquer senha enviada, mesmo igual à atual: a intenção é a mesma.
- Salvar **sem** senha (campo vazio, nulo ou ausente) não encerra nada. Mudar nome, e-mail, papel ou unidade também não.
- Vincular um usuário existente a uma ficha não troca a senha e continua sem encerrar sessões.

### Web

- Nos dois formulários, ao trocar a senha de um usuário que já existe, avisar junto ao campo: "Ao salvar, esta pessoa será desconectada de todos os dispositivos." Na própria conta: "Ao salvar, suas outras sessões serão encerradas." Sem diálogo novo.
- Textos em pt-BR e en.

### Documentação

- Regra em `docs/modules/usuarios-e-funcionarios.md`, na seção de senha e na tabela de efeitos.
- Atualizar o trecho sobre a troca pelo administrador na [TASK-758](../TASK-758-login-code-after-failure.md).

## Critérios de aceite e testes

- [x] Trocar a senha pela tela de usuários e pela de funcionários apaga todos os tokens da pessoa. O token antigo recebe 401 em `/api/me`, e a senha nova entra.
- [x] As sessões de outras pessoas, inclusive a do administrador que fez a troca, continuam.
- [x] O administrador que troca a própria senha, nas duas telas, continua conectado onde fez a troca e perde as outras sessões.
- [x] Um link de redefinição pedido antes da troca deixa de funcionar, inclusive se o e-mail mudar no mesmo salvamento.
- [x] Um link emitido para um endereço que a conta deixou não volta a valer se ela retornar a ele, mesmo em salvamentos separados.
- [x] Se outro salvamento mudar o e-mail enquanto a troca de senha está em andamento, o link do endereço atual também deixa de valer.
- [x] Salvar sem senha, mudar outros campos e vincular um usuário existente não encerram sessões.
- [x] Se o salvamento falhar, nem a senha nem as sessões mudam.
- [x] Quem não é administrador continua recebendo 403 nas duas telas, sem efeito nas sessões.
- [x] O aviso aparece só ao trocar a senha de um usuário existente, nos dois idiomas. Pest e Vitest cobrem os casos.

**Fora do escopo:** o administrador ver ou encerrar sessões sem trocar a senha, avisar a pessoa por e-mail, obrigar a troca no próximo login e a corrida entre um login em andamento e a troca com o código do login desligado, que já existe nos outros fluxos (com o código ligado, a 758a a impede).
