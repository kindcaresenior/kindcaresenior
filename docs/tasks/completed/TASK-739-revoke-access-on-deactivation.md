# TASK-739 — API: quem é desativado ou sai perde o acesso

**Status:** Concluída (mergeada na `develop`, `b4f1bcb`).\
**Branch:** `fix/TASK-739-revoke-access-on-deactivation`\
**Depende de:** nada.\
**Prioridade:** alta (segurança).\
**Ordem de execução:** TASK-739 → TASK-742 → TASK-738 → TASK-740, uma de cada vez, cada uma partindo da `develop` com a anterior já mergeada. Todas mexem no `EmployeeService` ou no `UserService`. A TASK-741 é independente.\
**Relacionadas:** [TASK-742](TASK-742-link-user-to-employee.md) (e-mail e vínculo entre usuário e funcionário), [TASK-738](TASK-738-assign-nutritionist-role.md), [TASK-740](../TASK-740-employee-list-server-side.md). Saíram do mesmo levantamento das telas de usuário e funcionário (2026-11-29).\
**Regras do módulo:** [`docs/modules/usuarios-e-funcionarios.md`](../../modules/usuarios-e-funcionarios.md). Ao concluir, atualize a coluna "Situação" de lá.\
**Referências:** `api/app/Http/Controllers/Auth/LoginController.php`, `api/app/Services/UserService.php`, `api/app/Services/EmployeeService.php` (`deactivateUser`, `delete`, `linkUser`), `api/bootstrap/app.php`.

## Contexto

O login já recusa usuário inativo (`LoginController`). Mas a sessão de quem já estava logado continua valendo:

- Não há validade para os tokens (não existe `config/sanctum.php`, então `expiration` é `null`).
- Nenhum middleware confere o status do usuário a cada requisição.

**Reproduzido em 2026-11-29**, no banco descartável da TASK-734: um cuidador com token ativo foi desativado e continuou recebendo 200 em `GET /api/me` e `GET /api/residents`.

Na prática:

| Ação do admin | O que acontece hoje |
|---|---|
| Desativa um usuário (tela de usuários) | Ele não faz login de novo, mas segue usando o app no aparelho em que já estava logado. |
| Desliga o acesso de um funcionário | O usuário fica inativo, mas a mesma falha acima vale. |
| Desativa um funcionário (botão do detalhe) | Só o funcionário muda de status. O usuário ligado continua ativo e entra normalmente. |
| Exclui um funcionário | O funcionário some, o usuário ligado continua ativo e entra normalmente. |

Os erros 500 de e-mail repetido entre usuário e funcionário saíram desta task e estão na [TASK-742](TASK-742-link-user-to-employee.md).

## Escopo

### 1. Usuário inativo não usa a API

- Middleware no grupo autenticado (`auth:sanctum`) que responde **401** quando o usuário do token não está `active`, com mensagem em inglês (ex.: `"Account inactive."`). O frontend já trata 401 levando ao login.
- Ao desativar um usuário por qualquer caminho, apagar os tokens dele (`$user->tokens()->delete()`). O middleware cobre o caso de algo passar sem revogar.
  - Caminhos: `UserService::update` com `status: inactive`, `EmployeeService::deactivateUser` e os itens 2 e 3 abaixo. Em cada caminho, persistir o status e apagar os tokens na mesma transação.
- A tela de usuários também permite ao admin desativar um usuário vinculado a funcionário. Essa operação preserva o status e os dados do funcionário.

### 2. Desativar funcionário desativa o acesso

- Ao salvar um funcionário com status final `inactive`, a desativação prevalece mesmo que o payload também envie `access_enabled: true`. O usuário ligado fica inativo e perde os tokens. Sem usuário ligado, a operação salva apenas o funcionário, sem criar acesso.
- Em criação ou edição com status final `inactive`, `access_enabled: true` não torna `role` ou `password` obrigatórios, pois a operação não cria nem habilita acesso.
- Alterar apenas o status do funcionário para `active` mantém o usuário inativo. O formulário só pode voltar a habilitar o acesso com `access_enabled: true` quando o status final do funcionário for `active`.
- A autorização atual permanece. Admin pode alterar ou excluir em qualquer unidade (TASK-709), e a enfermeira continua restrita à própria unidade nas operações que sua policy permite.

### 3. Excluir funcionário desativa o acesso

- `EmployeeService::delete` desativa o usuário ligado e apaga os tokens, na mesma transação.

## Testes (Pest)

- Usuário desativado pela API de usuários: o token antigo recebe 401 em `/api/me` e em uma rota de dados, e os tokens dele são apagados.
- Desativar usuário vinculado pela API de usuários mantém a ficha ativa e revoga os tokens do usuário.
- Middleware: um usuário inativo com token criado diretamente recebe 401.
- Desligar o acesso, desativar e excluir o funcionário: o usuário ligado fica inativo, sem tokens, e recebe 401.
- Salvar `status: inactive` com `access_enabled: true`: a ficha é salva, o usuário permanece ou fica inativo, todos os tokens são removidos e o token antigo recebe 401. Se a ficha ainda não tem usuário, salvar assim não cria um.
- Enviar `access_enabled: true` para funcionário que continua inativo não libera acesso. Reativar apenas a ficha mantém o usuário inativo. Com a ficha ativa, religar o acesso reativa o usuário sem restaurar os tokens antigos.
- Admin de outra unidade pode desativar e excluir o funcionário, com revogação também nesses casos. Enfermeira de outra unidade recebe 403 e deixa a ficha, o usuário e os tokens intactos.
- Login continua recusando inativo (teste existente segue verde).

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Desativar um usuário encerra a sessão dele em todos os aparelhos na próxima requisição.
- [ ] Desativar ou excluir um funcionário tira o acesso do usuário ligado.
- [ ] Enviar a desativação da ficha junto com `access_enabled: true` mantém a ficha e o usuário inativos, com os tokens revogados.

## Fora do escopo

- Validade (expiração) para os tokens. Pode ser uma task própria.
- Tela para o admin ver ou encerrar sessões.
- Mudanças no frontend: o 401 já leva ao login.
- E-mail e vínculo entre usuário e funcionário (TASK-742).
