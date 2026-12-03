# TASK-758b — Código no login: limites e abuso

**Status:** Planejada.\
**Branch:** `feature/TASK-758b-login-code-hardening`\
**Depende de:** [TASK-758a](TASK-758a-login-code-basic.md).

Fecha o que falta para ativar o código em produção.

## Escopo

- **Reenvio:** `POST /api/login/code/resend` (`challenge`), no mesmo bloqueio por conta. Gera novo código e invalida o anterior, sem zerar tentativas nem estender o prazo. Intervalo de 60 segundos, no máximo três reenvios e limite por IP próprio. Na Web, **Reenviar código** com contagem até liberar.
- **Limite diário:** dez códigos errados em 24 horas na mesma conta, somando todos os logins abertos, suspendem novos códigos até o fim do prazo ou a redefinição da senha. Quem chega aí sabe a senha e não tem o e-mail. A resposta orienta a redefinir a senha.
- **Troca de senha:** redefinir (TASK-757) ou trocar em Configurações (TASK-756) encerra o login aberto. A redefinição também zera os erros de senha e a suspensão.
- **Registro para suporte:** log do envio, do encerramento por tentativas e da suspensão, com o id da conta, sem código nem `challenge`.
- **Documentação:** roteiro de ativação em `docs/email.md` (entrega validada, worker permanente, e-mails cadastrados conferidos) e como desligar `LOGIN_CODE_ENABLED` se o e-mail parar. Regra em `docs/modules/usuarios-e-funcionarios.md`.

## Critérios de aceite e testes

- [ ] O reenvio respeita intervalo e máximo, invalida o código anterior e não zera as tentativas. Reenvio e conferência simultâneos não deixam dois códigos válidos.
- [ ] O décimo código errado em 24 horas suspende novos códigos, mesmo em logins diferentes. A redefinição da senha libera.
- [ ] Trocar ou redefinir a senha invalida o login aberto.
- [ ] Os logs não contêm código nem `challenge`.
- [ ] Pest e Vitest cobrem os casos, com paridade de idiomas.
- [ ] Homologação: login por código concluído na instalação, com o SMTP e o worker reais.
