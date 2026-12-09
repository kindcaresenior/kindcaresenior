# TASK-781c — Convite por e-mail para criar a própria senha

**Status:** Planejada — revisada. Depende da [TASK-781a](completed/TASK-781a-temporary-password.md).
**Branch:** `feature/TASK-781c-email-invitation`
**Visão geral:** [TASK-781](TASK-781-account-first-access.md) (D1, D16).
**Referências:** `api/app/Services/UserService.php`, `api/app/Http/Requests/StoreUserRequest.php`, `api/app/Services/PasswordRecoveryService.php` e `api/app/Notifications/PasswordResetLink.php` (modelo de e-mail em português e de resposta genérica), `api/config/auth.php`, serviço `queue` do Compose, `web/src/modules/users`, `web/src/modules/auth/views` (visual da redefinição de senha), `deploy/`.

## Contexto

Com a 781a, toda conta nasce com senha provisória que o administrador passa à pessoa. Onde o e-mail funciona, é melhor que só a pessoa conheça a senha: o administrador envia um convite e ela cria a senha pelo link.

## Decisões

- **Flag da instalação** `INVITATIONS_ENABLED` (`config('auth.invitations.enabled')`, default `false`). Quem instala liga depois de configurar e testar o e-mail. Com `MAIL_MAILER=log` o convite fica desligado mesmo com a flag ligada, porque o link iria para o log. O estado efetivo chega ao frontend pelo `/me` (`features.invitations`).
- **Tabela própria** `user_invitations`, sem usar o broker de recuperação de senha: o convite tem estado, autor e prazo próprios, e um token de recuperação nunca pode ser aceito como convite (nem o contrário).
- **Token (D16):** 32 bytes de `random_bytes`, codificado para URL; no banco só o SHA-256; validade de **48 horas**; uso único; revogação imediata; consumo atômico.

## Escopo — API

1. **Tabela `user_invitations`:** `id`, `user_id` (FK), `invited_by` (FK para `users`, nulo se o autor for excluído), `token_hash` (único), `expires_at`, `sent_at`, `send_failed_at`, `accepted_at`, `revoked_at`, timestamps. Estado derivado: pendente, enviado, falha no envio, aceito, vencido, revogado.
2. **Criação com convite:** `StoreUserRequest` aceita `send_invitation` (boolean). Flag desligada e `send_invitation = true` → 422. Com convite, `password` não é aceito; sem convite, continua obrigatório (781a).
3. **Conta convidada:** senha aleatória que ninguém conhece, sem pendência de troca. Um convite novo revoga o anterior do mesmo usuário.
4. **Envio pela fila, criptografado:** a notificação `UserInvitation` (texto em português) implementa `ShouldQueue` e `ShouldBeEncrypted`, como a `PasswordResetLink`, para o link não ficar legível na tabela `jobs` nem em `failed_jobs`. Vai com novas tentativas. Sucesso grava `sent_at`; falha definitiva grava `send_failed_at` e chama `report()` sem dados pessoais nem token.
5. **Link:** `https://<app>/criar-senha#token=<token>`. O token vai depois do `#`, que o navegador não envia ao servidor, então não aparece em log de acesso. Nenhum log da aplicação grava o token.
6. **Reenviar:** `POST /api/users/{user}/invitation` (administrador, mesma regra de unidade da edição): revoga o convite anterior e cria outro. Recusa conta que já criou a senha.
7. **Revogar:** `DELETE /api/users/{user}/invitation`.
8. **Aceitar:** `POST /api/invitations/accept` (público, com `throttle`): token, senha e confirmação, com a política da 781a. Numa transação, com a linha do usuário bloqueada (`lockForUpdate`, o mesmo bloqueio das outras gravações de senha): confere que a conta ainda espera o primeiro acesso (`password_changed_at` nulo, ativa, não excluída) e consome o convite com um único `UPDATE ... SET accepted_at = now() WHERE token_hash = ? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`; só se uma linha mudou a senha é gravada, com `password_changed_at = now()`. Qualquer falha → a mesma resposta genérica. Não abre sessão.
9. **Revogação automática**, na mesma transação da mudança: trocar o e-mail, desativar ou excluir o usuário, e **qualquer gravação de senha** (recuperação por e-mail, redefinição pelo administrador, troca da própria senha) revoga o convite pendente.
10. `.env.example` e `deploy/` documentam `INVITATIONS_ENABLED`.

## Escopo — Web

1. **Novo usuário:** caixa "Enviar convite por e-mail". Flag desligada: a caixa aparece **desabilitada**, com a explicação. Marcada, esconde os campos de senha.
2. **Lista e edição de usuários:** estado do convite (enviado, falha no envio, vencido) e ações "Reenviar convite" e "Cancelar convite".
3. **Página `/criar-senha`** (pública): lê o token do `#`, apaga-o da barra de endereço (`history.replaceState`) e o envia no corpo do `POST`. Visual da redefinição de senha, requisitos da 781a. A página responde com `Referrer-Policy: no-referrer` (meta tag e, se possível, cabeçalho do servidor).

## Critérios de aceite

- [ ] Flag desligada: caixa desabilitada e API recusa `send_invitation`.
- [ ] Flag ligada: usuário criado sem senha conhecida; e-mail com o link; a pessoa cria a senha e o login não pede troca.
- [ ] Token vencido, usado, revogado ou substituído por reenvio é recusado com resposta genérica; duas aceitações simultâneas do mesmo token resultam em uma só.
- [ ] Um token de recuperação de senha não é aceito como convite.
- [ ] Depois que a senha da conta é definida por outro caminho (recuperação, administrador), o convite pendente é recusado.
- [ ] Com `MAIL_MAILER=log`, o convite aparece desligado e a API recusa `send_invitation`.
- [ ] Falha no envio aparece para o administrador; reenviar funciona.
- [ ] O banco guarda só o hash; o token não aparece em logs da aplicação, no payload da fila (`jobs`), nos registros de falha (`failed_jobs`) nem na URL enviada ao servidor. Testes conferem cada um.
- [ ] Trocar o e-mail, desativar ou excluir revoga o convite.
- [ ] Testes Pest (com `Notification::fake()` e `Queue::fake()`), RBAC e isolamento entre unidades em reenviar e revogar; testes Vitest do formulário, da lista e da página.
- [ ] `docs/modules/usuarios-e-funcionarios.md` e guia de uso atualizados.

## Para a revisão

1. Quantas tentativas e qual intervalo na fila antes de marcar falha?
2. A lista de usuários deve permitir filtrar por convites pendentes?

**Fora do escopo:** convite pela ficha do funcionário ("Criar acesso"), convite em massa, convite para familiares, link copiável, teste de envio de e-mail pela interface.
