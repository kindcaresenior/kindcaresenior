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

## Teste local

O ambiente de exemplo mantém `MAIL_MAILER=log`. Para receber a mensagem em um SMTP de teste, suba o MailHog em uma rede acessível por `api` e `queue`. Use `docker network ls` para conferir o nome da rede do Compose.

```bash
docker run -d --name kindcare-mailhog \
  --network kindcaresenior_repouso_net \
  -p 127.0.0.1:8025:8025 mailhog/mailhog
```

```dotenv
WEB_URL=http://localhost:5173
MAIL_MAILER=smtp
MAIL_HOST=kindcare-mailhog
MAIL_PORT=1025
MAIL_REQUIRE_TLS=false
```

Se já houver um SMTP de teste em outro projeto, conecte o container à rede do Compose ou use um nome resolvível pelos dois serviços. `host.docker.internal` pode estar disponível no Docker Desktop e depende da configuração do Docker Engine no Linux. Reinicie `api` e `queue`, confira a conexão a partir de ambos e abra as mensagens em http://localhost:8025.
