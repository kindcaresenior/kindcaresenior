# TASK-758c — Validade da sessão

**Status:** Concluída (na `develop`, `d8f71fe`). Decisões na [TASK-758](../TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758c-session-expiration`\
**Depende de:** nada. Vale para todo login, com ou sem código.\
**Referências:** `api/app/Providers/AppServiceProvider.php`, `api/app/Http/Controllers/Auth/LoginController.php`, `api/bootstrap/app.php`, `api/app/Http/Controllers/Auth/AuthenticatedSessionController.php`, `web/src/shared/http.ts`, `web/src/shared/stores/auth.ts`, `web/src/router/index.ts`, `web/src/modules/auth/views/LoginView.vue`.

## Contexto

O token criado no login **não expira**: `sanctum.expiration` é nulo e nenhum token recebe prazo. Um aparelho perdido, ou um computador compartilhado sem **Sair**, continua com acesso aos dados de saúde até alguém trocar a senha ou desativar a conta.

Além do token, o login abre uma sessão por cookie quando a requisição informa uma origem confiável para o Sanctum (por padrão, `localhost` e o endereço da API). A Web não usa esse cookie, mas a origem pode ser forjada fora do navegador. Em teste, com o token já apagado, o cookie ainda recebeu 200 em `/api/me`. Vencer ou encerrar só o token não bastaria.

Neste recorte e na 758d, "sessão" é o token de um login.

## Escopo

- **Somente token**, mantendo o Sanctum: retirar `EnsureFrontendRequestsAreStateful` do grupo `api` em `bootstrap/app.php`. Login e logout deixam de criar, renovar ou encerrar sessão por cookie. Remover `AuthenticatedSessionController`, que não tem rota. Cookies já emitidos deixam de ser aceitos. A resposta do login e a Web não mudam por isso.
- **Prazos:** 12 horas sem uso e 7 dias desde o login, o que vencer primeiro. Configuráveis por instalação no ambiente, lidos por `config()`.
- **Aplicação na API**, para todas as rotas autenticadas, com a extensão do Sanctum que decide se o token vale (`authenticateAccessTokensUsing`). O uso vem de `last_used_at`, que o Sanctum já atualiza a cada requisição; sem uso, vale `created_at`. Preservar as demais validações do Sanctum.
- **Sessão vencida** responde 401. Na Web, levar ao login com o aviso de que a sessão expirou e voltar à mesma tela depois de entrar. O login já recebe `redirect`, mas hoje só o usa para a nutrição e leva o resto a `/dashboard`: passar a aceitar qualquer rota interna da aplicação e ignorar endereço externo. A permissão da rota continua com o guard.
- **Tokens antigos** seguem a mesma regra. Na atualização, quem estiver inativo há mais de 12 horas, ou conectado há mais de 7 dias, entra de novo. Avisar isso nas notas de implantação.
- **Limpeza** diária dos tokens vencidos pelo agendador, com `call()` e sem processo filho, como as outras tarefas.

O vencimento não contraria a decisão 6: entrar em um dispositivo nunca desconecta outro. O prazo é de cada sessão e foi definido na decisão 5.

## Critérios de aceite e testes

- [x] Login com origem confiável (`Referer` ou `Origin`) não devolve cookie de sessão. Um cookie de sessão autenticada, sem token, recebe 401 nas rotas protegidas.
- [x] Login, logout, redefinição e troca de senha continuam funcionando pela Web.
- [x] Sessão em uso continua depois de 12 horas. Parada por mais de 12 horas, ou com mais de 7 dias, recebe 401.
- [x] A requisição recusada não renova a sessão vencida.
- [x] Tokens antigos seguem a mesma regra. Um novo login não altera as outras sessões.
- [x] Os prazos mudam pelo ambiente.
- [x] A limpeza remove só tokens vencidos.
- [x] A Web avisa que a sessão expirou e volta à tela anterior após o login. `redirect` externo ou inexistente leva a `/dashboard`.
- [x] Pest e Vitest cobrem os casos, com paridade de idiomas.

**Fora do escopo:** ver e encerrar sessões ([TASK-758d](../TASK-758d-session-management.md)), renovação de token, aviso antes de expirar e migração para cookie HttpOnly.
