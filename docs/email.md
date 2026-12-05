# E-mail de recuperação de senha

Configure o `.env` da API de cada instalação. Use o endereço público HTTPS da Web do cliente em `WEB_URL` e o nome exibido no e-mail em `APP_NAME`.

| Variável | Valor |
|---|---|
| `MAIL_MAILER` | `smtp` |
| `MAIL_HOST`, `MAIL_PORT` | Servidor e porta do provedor |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | Credenciais fornecidas pelo provedor |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | Endereço autorizado e nome do remetente |
| `MAIL_SCHEME` | `smtps` para TLS desde a conexão (geralmente 465) ou `smtp` para STARTTLS (geralmente 587) |
| `MAIL_REQUIRE_TLS` | `true` por padrão. Use `false` apenas para SMTP de teste ou relay interno confiável e sem autenticação |

Com `MAIL_SCHEME` vazio, o Laravel usa `smtps` na porta 465 e `smtp` nas demais. Os valores `tls` e `ssl` não são aceitos. Mantenha ativa a verificação do certificado. Configure SPF, DKIM e DMARC para o domínio do remetente conforme o provedor.

As duas rotas de recuperação têm um tempo mínimo de resposta de 1 segundo após a validação do formulário. Em homologação, confira a folga com o custo de bcrypt e a carga da instalação. Se necessário, aumente `PASSWORD_RECOVERY_MIN_RESPONSE_MS` para manter margem sobre o tempo de processamento dos pedidos válidos.

O e-mail de recuperação usa a conexão `transactional` da fila, na tabela `jobs` do banco principal. O worker existente atende o fluxo se usa `QUEUE_CONNECTION=database` com os valores padrão de `DB_QUEUE_*`. Para Redis, SQS, `sync` ou uma fila `database` em outro banco, tabela ou nome de fila, mantenha também `php artisan queue:work transactional` em execução ou agendado. O intervalo do agendamento afeta o tempo de entrega.

Após alterar o ambiente, atualize o cache de configuração se usado e reinicie os processos da API e da fila. Antes de liberar o fluxo, valide a chegada fora do spam em dois provedores externos, confirme o remetente e abra o link no domínio HTTPS correto em uma janela sem sessão. Redefina a senha e entre com a nova. Confira o processamento do job e a ausência de falhas em `failed_jobs`. Com credenciais fictícias, verifique que um servidor de teste sem TLS é recusado quando TLS é exigido.

## Código de acesso no login

Com `LOGIN_CODE_ENABLED=true`, quem errou a senha há pouco também precisa de um código enviado por e-mail para entrar. O padrão é `false`. Libere o recurso por instalação depois de concluir a homologação abaixo.

O e-mail do código usa a mesma conexão `transactional` e os mesmos requisitos da recuperação de senha. O código vale 10 minutos desde o pedido, então o worker precisa entregá-lo em até 1 minuto. Com `MAIL_MAILER=log`, o e-mail inteiro, com o código, vai para o log: use só no ambiente local.

Os erros de senha, os logins abertos e o limite de códigos errados usam o Cache compartilhado por todos os processos da API. O reenvio grava a substituição na tabela `cache` do banco principal na mesma transação do job em `jobs`, inclusive quando o Cache principal usa Redis. Opções de Cache:

- `CACHE_STORE=database` (padrão) atende, com as tabelas `cache` e `cache_locks` em InnoDB.
- `CACHE_STORE=redis` também. Configure `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME` e `REDIS_PASSWORD`. Se o Redis for externo, use TLS, com `REDIS_URL=rediss://usuario:senha@host:porta` no lugar dessas variáveis. As credenciais ficam só no `.env`.
- Não use `array` nem `file`.

Uma instância de Redis de 25 MB basta. Antes de usá-la, confira:

- se aceita mais de um banco. O Cache usa o banco 1; se só houver o 0, defina `REDIS_CACHE_DB=0`;
- o limite de conexões simultâneas;
- se a política `noeviction` está ativa e há folga de memória. O descarte de chaves antes do prazo afeta a exigência de código e a suspensão.

O canal `login_code` grava envios, encerramentos por tentativas e suspensões em `storage/logs/login-code-AAAA-MM-DD.log`, com nível `info` e rotação diária de 14 dias. Os registros contêm o ID da conta, sem o código nem o identificador do desafio. O `LOG_LEVEL` da aplicação continua valendo para os demais canais. Se a gravação falhar, por disco cheio ou falta de permissão em `storage/logs`, o login e os limites continuam funcionando e o aviso vai para o log de erros do PHP.

### Homologar e ativar por instalação

1. Confira se os endereços cadastrados são reais, pertencem às pessoas da conta e recebem mensagens. Use uma conta de homologação com caixa acessível.
2. Configure o SMTP com TLS e o worker da conexão `transactional`. Prefira o worker permanente. Se for agendado, confira o cron real da instalação, com execução a cada minuto, e confirme a latência medida. Um cron a cada minuto sozinho pode deixar pouco tempo para o SMTP.
3. Ative `LOGIN_CODE_ENABLED=true` no ambiente de homologação. Atualize o cache de configuração se usado e reinicie a API e o worker. Erre uma senha, acerte na tentativa seguinte e confirme o acesso com o código. Meça do pedido até a chegada na caixa de entrada. O e-mail precisa chegar em até um minuto, fora do spam, com o remetente esperado. Faça também um reenvio e confirme com o código mais recente.
4. Depois da validação, aplique a mesma configuração na instalação. Se o e-mail parar, ajuste `LOGIN_CODE_ENABLED=false`, atualize o cache de configuração se usado e reinicie a API e o worker.

## Teste local

O ambiente de exemplo mantém `MAIL_MAILER=log`. O `docker compose up -d` também sobe o MailHog. Abra a caixa em http://127.0.0.1:8026. Para usar outra porta no navegador, defina `MAILHOG_WEB_PORT` no ambiente do Compose, incluindo a opção de usar o `.env` da raiz.

```dotenv
WEB_URL=http://localhost:5173
MAIL_MAILER=smtp
MAIL_HOST=mailhog
MAIL_PORT=1025
MAIL_REQUIRE_TLS=false
```

Aplique essas variáveis em `api/.env` e reinicie `api` e `queue`. Ambos acessam o SMTP em `mailhog:1025` pela rede interna do Compose.
