# TASK-758c — Segurança das sessões: validade e dispositivos

**Status:** Planejada — aguardando decisões.\
**Branch:** `feature/TASK-758c-session-security`\
**Depende de:** nada. Vale para todo login, com ou sem código.\
**Referências:** `api/app/Http/Controllers/Auth/LoginController.php`, `api/app/Http/Middleware/EnsureActiveUser.php`, `web/src/shared/http.ts`, `web/src/shared/stores/auth.ts`.

## Contexto

O token criado no login **não expira**: `sanctum.expiration` é nulo e nenhum token recebe prazo. Um aparelho perdido, ou um computador compartilhado sem **Sair**, continua com acesso aos dados de saúde até alguém trocar a senha ou desativar a conta. O código no login não resolve isso, porque só protege a entrada.

## Decisões pendentes

1. **Validade da sessão**
   - **A (recomendada): 12 horas sem uso, e no máximo 7 dias.** Cobre um turno e encerra aparelhos esquecidos.
   - **B: só um prazo fixo**, por exemplo 12 horas. É mais simples, mas pode encerrar a sessão no meio do trabalho.
2. **Dispositivos conectados à mesma conta**
   - **A (recomendada): vários, entrando um de cada vez.** A pessoa usa computador e celular, e Configurações permite encerrar os outros.
   - **B: um só.** Entrar em um dispositivo desconecta os demais. É mais seguro, mas atrapalha quem alterna entre computador e celular, e quem souber a senha consegue derrubar a pessoa.

## Escopo (1A e 2A)

- Prazos configuráveis por instalação, aplicados pela API. Sessão vencida responde 401, que a Web já trata levando ao login.
- Limpeza agendada dos tokens vencidos.
- Definir na implantação o que acontece com os tokens antigos, sem prazo: recomendo aplicar a mesma regra, o que desconecta quem estiver inativo.
- Em Configurações, **Sair dos outros dispositivos**, preservando a sessão atual.

## Critérios de aceite e testes

- [ ] Sessão em uso continua. Sessão parada além do prazo, ou além do máximo, recebe 401.
- [ ] Tokens antigos seguem a mesma regra.
- [ ] **Sair dos outros dispositivos** encerra só as demais sessões da própria conta.
- [ ] Pest e Vitest cobrem os casos, com paridade de idiomas.

**Fora do escopo:** lista detalhada de dispositivos, localização e aviso por e-mail de novo acesso.
