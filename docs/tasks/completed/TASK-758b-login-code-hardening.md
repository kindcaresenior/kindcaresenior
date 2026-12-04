# TASK-758b — Código no login: limites e abuso

**Status:** Concluída (na `develop`, `ae250c8`) e homologada na primeira instalação em 04/12/2026. Decisões na [TASK-758](../TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758b-login-code-hardening`\
**Depende de:** [TASK-758a](TASK-758a-login-code-basic.md).

Fecha o que falta para ativar o código em produção.

## Escopo

- **Reenvio:** `POST /api/login/code/resend` (`challenge`), no mesmo bloqueio por conta. Gera novo código e invalida o anterior, sem zerar tentativas nem estender o prazo. Intervalo de 60 segundos, no máximo três reenvios e limite por IP próprio. Fora do intervalo ou acima do máximo, responde 429 sem efeito. Se o enfileiramento falhar, responde 503 e o código anterior continua valendo. Recusa por login encerrado usa o mesmo 422 com `challenge_ended` da 758a. Na Web, **Reenviar código** com contagem até liberar.
- **Limite diário**, com o `RateLimiter` do Laravel, pela chave da 758a (id da conta e versão da senha): dez códigos errados em 24 horas na mesma conta, somando todos os logins abertos, suspendem a entrada com essa senha até o fim das 24 horas, contadas do primeiro código errado, ou até a senha mudar. Quem chega aí sabe a senha e não tem o e-mail. O décimo erro encerra o login aberto (`challenge_ended: true`), e a tela já oferece **Esqueci minha senha**.
  - **A suspensão vem primeiro.** Com a senha certa, conferir a suspensão antes de decidir entre login direto, código e login aberto. Enquanto ela durar, a resposta é o mesmo 422 da senha errada, sem token e sem e-mail, mesmo que a exigência do código (até 3 horas) já tenha vencido.
- **Mudar a senha** encerra a suspensão, pela versão da senha, sem limpar o Cache. Quem não consegue entrar usa **Esqueci minha senha** (TASK-757).
- **Registro para suporte:** log do envio, do encerramento por tentativas e da suspensão, com o id da conta, sem código nem `challenge`.
- **Documentação:** roteiro de ativação em `docs/email.md` (código recebido em até 1 minuto, com worker permanente ou agendado; entrega validada fora do spam; e-mails cadastrados conferidos) e como desligar `LOGIN_CODE_ENABLED` se o e-mail parar. Regra em `docs/modules/usuarios-e-funcionarios.md`.

## Critérios de aceite e testes

- [x] O reenvio respeita intervalo e máximo, invalida o código anterior e não zera as tentativas. Falha no enfileiramento mantém o código anterior. Reenvio e conferência simultâneos não deixam dois códigos válidos.
- [x] O décimo código errado em 24 horas suspende a entrada, mesmo em logins diferentes. Com a conta suspensa, a senha certa recebe a mesma resposta da errada, sem token e sem e-mail.
- [x] Vencida a exigência do código e com a suspensão ativa, a senha certa ainda recebe 422 e nenhum token é criado. Terminada a suspensão, o login volta a seguir a 758a.
- [x] A redefinição da senha libera na hora. Um código errado em andamento que seja contado depois dela não suspende a senha nova, e o primeiro login com ela recebe 200 e token.
- [x] Os logs não contêm código nem `challenge`.
- [x] Pest e Vitest cobrem os casos, com paridade de idiomas.
- [x] Homologação: login por código concluído na instalação, com o SMTP e o worker reais, e código recebido em até 1 minuto.

## Resultado da validação local

- Com MariaDB descartável, worker Laravel e MailHog, o primeiro e-mail chegou em 0,42 s com cache Redis e 0,43 s com cache de banco. O reenvio chegou em 1,72 s e 1,81 s, respectivamente, incluindo uma espera simulada de 1 s dentro da transação. A confirmação concorrente com o código anterior recebeu 422 nos dois casos, inclusive após a liberação antecipada do bloqueio no Redis. Só o código mais recente concluiu o login.
- O código substituto e seu job de e-mail são gravados na mesma transação no banco principal. O teste de rollback provoca uma falha na gravação do código após o job ser enfileirado e confirma que o job é revertido e o código anterior continua válido.
- O reenvio também mantém o intervalo de 60 segundos para abrir outro desafio, inclusive após cancelar, esgotar tentativas ou vencer o desafio atual. O envio e o prazo de espera são gravados na mesma transação.
- Envios, encerramentos por tentativas e suspensões são gravados no canal `login_code`, mesmo quando a instalação usa `LOG_LEVEL=error`. A gravação ocorre depois da transação: uma falha no log não desfaz a contagem de erros nem muda a resposta.
- A validação local usa MailHog. A entrega fora do spam e o worker ou cron de cada instalação precisam ser conferidos com o provedor real antes de ativar a funcionalidade.

## Resultado da homologação (04/12/2026)

Na primeira instalação (hospedagem compartilhada, SMTP do provedor na porta 465, fila e cache no banco), na versão `cdb3a8f`:

- O login por código foi concluído com uma conta real, 54 segundos depois de o código entrar na fila. O tempo inclui a entrega, a leitura do e-mail e a digitação.
- O envio ficou registrado no canal `login_code`, sem jobs com falha.
- `LOGIN_CODE_ENABLED=true` ficou ativo na instalação.
- O reenvio não foi usado nessa homologação. Ele está coberto pelos testes e pela validação local.

Outras instalações seguem o roteiro de `docs/email.md` antes de ativar o código.
