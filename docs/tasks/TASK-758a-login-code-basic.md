# TASK-758a — Código no login: fluxo básico

**Status:** Planejada — aguardando as decisões da [TASK-758](TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758a-login-code-basic`\
**Depende de:** [TASK-757](completed/TASK-757-forgot-password.md) na `develop`.\
**Referências:** `api/app/Http/Controllers/Auth/LoginController.php`, `api/routes/api.php`, `web/src/modules/auth/views/LoginView.vue`, `web/src/modules/auth/api.ts`, `web/src/shared/stores/auth.ts`.

O menor fluxo completo. O que protege o código em si entra já aqui, pois não dá para acrescentar depois sem refazer: uso único, prazo, tentativas e um login aberto por conta.

## Escopo

### API

- **Ativação:** `LOGIN_CODE_ENABLED`, lida por `config()`, com padrão `false`. Desligada, o login funciona exatamente como hoje.
- **Contagem de erros** no Cache, pela chave do hash do e-mail normalizado, também para e-mails desconhecidos. Vale por 30 minutos desde o último erro e zera após login completo. Somar a tentativa antes de conferir a senha, em operação atômica, para que tentativas simultâneas não escapem da contagem.
- **`POST /api/login`:**

  | Situação | Resposta |
  |---|---|
  | Senha errada, e-mail desconhecido ou conta inativa | a mesma de hoje (422) |
  | Senha certa, menos de N erros anteriores | a mesma de hoje (200, `token` e `user`) |
  | Senha certa, N erros anteriores ou mais | 202 com `message` e `challenge`, **sem token**, e o código vai por e-mail |

- **Login aberto:** um registro por conta no Cache, com o hash do `challenge` (aleatório e opaco), o hash do código de 6 dígitos (`random_int`), o prazo de 10 minutos e as tentativas. Um novo pedido substitui o registro: a tela anterior e o código dela deixam de valer. Entre dois envios à mesma conta, esperar ao menos 60 segundos; antes disso, responder 429 sem mexer no login aberto.
- **`POST /api/login/code`** (`challenge`, `code`): confere o código e o status da conta e responde como o login de hoje.
  - Código errado, vencido ou já usado, tela substituída e conta desativada respondem o mesmo 422 no campo `code`. Nunca 401.
  - Cinco códigos errados encerram o login aberto, e a pessoa volta à senha.
- **Sem concorrência:** criar, substituir e conferir usam o mesmo `Cache::lock` por conta, do início da leitura até gravar ou apagar o registro e criar o token. Quem não obtém o bloqueio em poucos segundos recebe 429, sem efeito.
- **Limite por IP** com contador próprio na rota do código.
- **E-mail** em português, pela conexão `transactional`, com conteúdo criptografado: código, prazo e orientação de trocar a senha se a pessoa não tentou entrar. Gravar o registro antes de enfileirar. Se o enfileiramento falhar, apagar o registro, registrar a falha sem o código e responder 503.
- FormRequest, Service e `UserResource`. Mensagens da API em inglês.

### Web

- Depois do 202, a tela de login mostra o campo do código (`inputmode="numeric"`, `autocomplete="one-time-code"`), avisa que o e-mail pode demorar e oferece **Voltar** à senha.
- Login encerrado, vencido ou substituído por outra tela: explicar e voltar à senha. O `challenge` fica só na memória da página.
- Depois do código, seguir o mesmo caminho do login de hoje, inclusive o `redirect`.
- Textos em pt-BR e en e mensagens novas em `shared/errors.ts`.

### Documentação

- `docs/email.md`: variável, Cache compartilhado entre os processos da API (não usar `array`) e aviso de que a ativação em produção espera a 758b.

## Critérios de aceite e testes

- [ ] Desligada, nenhuma resposta do login muda e nenhum código é enviado.
- [ ] Senha certa sem N erros entra direto. Com N erros, recebe 202 sem token, e só o código conclui o login.
- [ ] Senha errada nunca envia e-mail. Conta ativa, inativa e e-mail desconhecido recebem a mesma resposta antes e depois de N erros.
- [ ] Com duas telas, só a última conclui. O código de uma não funciona na outra.
- [ ] Dois pedidos simultâneos deixam um só login aberto e um só e-mail. Dois envios simultâneos do código certo geram um só token.
- [ ] Tentativas simultâneas de senha não passam de N sem o código.
- [ ] Código errado, vencido, reutilizado ou de conta desativada responde o mesmo 422 e não gera token. O quinto erro encerra o login aberto.
- [ ] O código não aparece no job, no Cache nem no log. Falha no enfileiramento responde 503 e não deixa registro.
- [ ] Pest cobre a API. Vitest cobre as duas etapas, erros, volta, `redirect` e paridade de idiomas.
- [ ] Verificação no navegador com duas telas, API, worker e SMTP de teste, e dos casos simultâneos com o Cache no MariaDB.

**Fora do escopo:** o que está na 758b e na 758c.
