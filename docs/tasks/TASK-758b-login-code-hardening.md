# TASK-758b — Código no login: limites e abuso

**Status:** Planejada, para novo review. Decisões na [TASK-758](TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758b-login-code-hardening`\
**Depende de:** [TASK-758a](completed/TASK-758a-login-code-basic.md).

Fecha o que falta para ativar o código em produção.

## Escopo

- **Reenvio:** `POST /api/login/code/resend` (`challenge`), no mesmo bloqueio por conta. Gera novo código e invalida o anterior, sem zerar tentativas nem estender o prazo. Intervalo de 60 segundos, no máximo três reenvios e limite por IP próprio. Fora do intervalo ou acima do máximo, responde 429 sem efeito. Se o enfileiramento falhar, responde 503 e o código anterior continua valendo. Recusa por login encerrado usa o mesmo 422 com `challenge_ended` da 758a. Na Web, **Reenviar código** com contagem até liberar.
- **Limite diário**, com o `RateLimiter` do Laravel, pela chave da 758a (id da conta e versão da senha): dez códigos errados em 24 horas na mesma conta, somando todos os logins abertos, suspendem a entrada com essa senha até o fim das 24 horas, contadas do primeiro código errado, ou até a senha mudar. Quem chega aí sabe a senha e não tem o e-mail. O décimo erro encerra o login aberto (`challenge_ended: true`), e a tela já oferece **Esqueci minha senha**.
  - **A suspensão vem primeiro.** Com a senha certa, conferir a suspensão antes de decidir entre login direto, código e login aberto. Enquanto ela durar, a resposta é o mesmo 422 da senha errada, sem token e sem e-mail, mesmo que a exigência do código (até 3 horas) já tenha vencido.
- **Mudar a senha** encerra a suspensão, pela versão da senha, sem limpar o Cache. Quem não consegue entrar usa **Esqueci minha senha** (TASK-757).
- **Registro para suporte:** log do envio, do encerramento por tentativas e da suspensão, com o id da conta, sem código nem `challenge`.
- **Documentação:** roteiro de ativação em `docs/email.md` (código recebido em até 1 minuto, com worker permanente ou agendado; entrega validada fora do spam; e-mails cadastrados conferidos) e como desligar `LOGIN_CODE_ENABLED` se o e-mail parar. Regra em `docs/modules/usuarios-e-funcionarios.md`.

## Critérios de aceite e testes

- [ ] O reenvio respeita intervalo e máximo, invalida o código anterior e não zera as tentativas. Falha no enfileiramento mantém o código anterior. Reenvio e conferência simultâneos não deixam dois códigos válidos.
- [ ] O décimo código errado em 24 horas suspende a entrada, mesmo em logins diferentes. Com a conta suspensa, a senha certa recebe a mesma resposta da errada, sem token e sem e-mail.
- [ ] Vencida a exigência do código e com a suspensão ativa, a senha certa ainda recebe 422 e nenhum token é criado. Terminada a suspensão, o login volta a seguir a 758a.
- [ ] A redefinição da senha libera na hora. Um código errado em andamento que seja contado depois dela não suspende a senha nova, e o primeiro login com ela recebe 200 e token.
- [ ] Os logs não contêm código nem `challenge`.
- [ ] Pest e Vitest cobrem os casos, com paridade de idiomas.
- [ ] Homologação: login por código concluído na instalação, com o SMTP e o worker reais, e código recebido em até 1 minuto.
