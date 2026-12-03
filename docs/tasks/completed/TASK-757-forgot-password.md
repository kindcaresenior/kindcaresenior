# TASK-757 — Recuperar a senha pela tela de login

**Status:** Concluída (na `develop`, `2705382`). A homologação do e-mail é feita em cada instalação.\
**Branch:** `feature/TASK-757-forgot-password`, criada a partir da `develop` já com a TASK-756.\
**Depende de:** [TASK-756](TASK-756-change-own-password.md), já na `develop`, cujas regras de senha são reaproveitadas. Para publicar, cada instalação depende também dos requisitos descritos em [Requisitos por instalação](#requisitos-por-instalação).\
**Referências:** `web/src/modules/auth/views/LoginView.vue`, `web/src/router/index.ts`, `web/src/App.vue`, `api/app/Services/UserService.php`, `api/config/auth.php`, `api/config/mail.php`, `api/.env.example`, `api/routes/api.php`, `deploy/README.md`, `AGENTS.md`.

## Contexto

O link **Esqueci minha senha** aparece no login, mas o clique não inicia a recuperação. O Laravel já oferece o token de redefinição: tabela `password_reset_tokens`, validade de 60 minutos, uso único e intervalo de 60 segundos por conta. O ambiente de exemplo usa o mailer de log, e a API não conhece o endereço da Web.

## Decisões

- **Várias instalações:** o sistema é instalado por clientes diferentes, em hospedagens e arquiteturas diferentes. Nada no código depende de um provedor: servidor, TLS, credenciais, remetente, endereço da Web e fila vêm do ambiente. A Hostinger é só um exemplo de implantação.
- **Envio:** mailer do Laravel por SMTP. Sem PHPMailer: faria o mesmo envio com uma dependência a mais.
- **Idioma do e-mail:** só português. É uma exceção à regra de inglês na API, a registrar no `AGENTS.md`. As respostas da API continuam em inglês.
- **Fila deste e-mail:** sempre na tabela `jobs` do banco principal, na mesma transação do token, seja qual for o `QUEUE_CONNECTION` da instalação. Dispensa uma outbox própria: a tabela `jobs` já cumpre esse papel.
- **TLS:** exigido por padrão no SMTP. Dispensar é uma escolha explícita de cada ambiente.
- **Link aberto com sessão ativa:** a tela de nova senha abre mesmo assim, sem o menu do app.

## Escopo

### API

- Criar duas rotas públicas, cada uma com FormRequest:

  | Rota | Corpo | Sucesso |
  |---|---|---|
  | `POST /api/forgot-password` | `email` | 200 com `message` genérica |
  | `POST /api/reset-password` | `token`, `email`, `password`, `password_confirmation` | 200 com `message` |

- **Limite:** 6 requisições por minuto em cada rota, com contador próprio (`throttle:6,1,<prefixo>`). Sem o prefixo, o contador é o mesmo do login para visitantes do mesmo IP: quem errasse a senha seis vezes não conseguiria pedir a recuperação.
- **Não revelar contas:** a solicitação responde o mesmo status e a mesma mensagem para conta ativa, inativa, excluída, e-mail desconhecido e pedido repetido dentro de 60 segundos. Só a conta ativa recebe e-mail. Na redefinição, e-mail desconhecido, conta inativa e token inválido, expirado ou já usado respondem o mesmo 422 no campo `token`.
- **Tempo de resposta:** aplicar o mesmo piso de 1 segundo à emissão e à redefinição, incluindo a transação. Permitir aumentar esse piso por instalação.
- **E-mail:** notificação enviada pela fila e com o conteúdo criptografado (`ShouldQueue` e `ShouldBeEncrypted`). No envio direto, a demora ou a falha do SMTP só ocorreria com e-mails cadastrados e os revelaria. Sem a criptografia, o token ficaria legível na tabela de jobs.
- **Link:** `<WEB_URL>/redefinir-senha?token=…&email=…`, com os valores codificados. Criar a variável `WEB_URL` (lida por `config()`), com `http://localhost:5173` no `.env.example` e sem valor padrão no código. Aceitar o valor com ou sem barra final. Nunca montar o endereço a partir da requisição. Sem `WEB_URL`, vale a regra de falha operacional abaixo.
- **Conexão de fila `transactional`:** criar em `api/config/queue.php`, com driver `database`, `connection` nula (a conexão principal, a mesma de `users` e `password_reset_tokens`), tabela `jobs`, fila `default` e `after_commit` falso. A notificação usa sempre essa conexão. Com Redis, ou com `DB_QUEUE_CONNECTION` em outro banco, o worker poderia enviar o e-mail antes de o token existir, e um commit com falha deixaria sair um link inválido. Aqui, token e job são gravados juntos ou nenhum é.
- **Emissão do link:** em uma transação, bloquear o registro do usuário, consultar o intervalo de 60 segundos, criar o token e enfileirar o e-mail. O broker do Laravel consulta o intervalo antes de criar o token, sem bloqueio: dois pedidos simultâneos gerariam dois e-mails, e só o último link valeria.
- **Mesmo bloqueio nas três operações:** emissão, redefinição e troca em Configurações bloqueiam o registro do usuário. O bloqueio é a **primeira consulta** da transação e o status da conta é lido dele. No MariaDB, uma leitura comum feita antes fixaria uma visão antiga dos dados.
- **Falha operacional:** só contas ativas chegam a enfileirar, e um erro 500 ali revelaria que a conta existe. Se o enfileiramento ou o commit falhar, ou faltar `WEB_URL`:
  - responder o mesmo 200 com a mensagem genérica;
  - registrar a falha no log com `report()`, sem o token nem o link;
  - desfazer a transação, que leva junto o token e o job. Assim, nenhum e-mail sai e nenhum token novo bloqueia a próxima tentativa por 60 segundos. O tratamento do erro fica fora da transação, para alcançar também o commit.

  Uma falha que atinge qualquer e-mail, como o banco fora do ar, pode responder 500.
- **Nova senha:** `min:8`, `confirmed` e a recusa de senha em formato de hash da TASK-756, em uma regra única usada pelas duas telas. Manter os nomes dos campos, que o Laravel não altera removendo espaços.
- **Redefinição:** em uma transação, com o bloqueio acima, validar o token, gravar a senha pelo cast `hashed`, apagar o token de redefinição e revogar todos os tokens de acesso. De dois usos simultâneos do mesmo link, só o primeiro vale.
- Trocar a senha em Configurações (TASK-756) também apaga o token de redefinição pendente da conta.

### Web

- Trocar o link morto do login por um `RouterLink` para `/esqueci-senha` (`name: "forgot-password"`). A tela pede o e-mail e, após o envio, mostra a mensagem genérica, avisa que o e-mail pode levar alguns minutos e sugere conferir o spam.
- Criar `/redefinir-senha` (`name: "reset-password"`), com nova senha e confirmação, no mesmo comportamento da TASK-756: botão para mostrar a senha, aviso de divergência durante a digitação e envio ativo só com as duas iguais. Extrair o campo de senha para um componente compartilhado em vez de copiá-lo.
- Sem `token` ou `email` na URL, ou com o link recusado pela API, explicar que o link é inválido ou expirou e oferecer um novo pedido.
- As duas rotas são públicas. `/redefinir-senha` é a exceção ao redirecionamento de quem está conectado para `/dashboard`: usar uma chave em `meta`, lida pelo guard e por `App.vue`, que não exibe o menu do app nela.
- Após o sucesso, encerrar a sessão local, se houver, mesmo que seja de outra conta, e levar ao login com a confirmação de que a senha foi redefinida.
- Visual do login. Textos em `auth/messages.ts`, em pt-BR e en, e mensagens novas da API traduzidas em `shared/errors.ts`.

### Requisitos por instalação

Documentar em `docs/email.md`, sem depender de provedor. Cada instalação precisa de:

1. **SMTP** do provedor escolhido pelo cliente: `MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` e `MAIL_FROM_NAME`. O remetente é um endereço que o provedor autorize.
2. **TLS, no modo indicado pelo provedor:**
   - `MAIL_SCHEME=smtps`: TLS desde a conexão, em geral na porta 465.
   - `MAIL_SCHEME=smtp`: STARTTLS, em geral na porta 587. Sozinho, ele só usa TLS **se o servidor oferecer**; sem a oferta, usuário, senha e link seguiriam sem criptografia.
   - `MAIL_REQUIRE_TLS`: criar em `api/config/mail.php`, como `require_tls` do transporte `smtp`, com padrão `true`. O envio falha se a conexão não usar TLS. Só definir `false` para um SMTP de teste ou um relay em rede interna confiável, sem autenticação.

   Com `MAIL_SCHEME` vazio, o Laravel usa `smtps` na porta 465 e `smtp` nas demais. Os valores `tls` e `ssl` não são aceitos. Não desativar a verificação do certificado.
3. **`WEB_URL`** com o endereço público da Web daquele cliente, e `APP_NAME` com o nome exibido no e-mail.
4. **Worker da conexão `transactional`**, permanente ou agendado. O intervalo dele define quanto o e-mail pode demorar.
   - Com `QUEUE_CONNECTION=database` e sem mudar as variáveis `DB_QUEUE_*`, o worker atual já atende: as duas conexões leem a mesma tabela e a mesma fila.
   - Com Redis, SQS, `sync` ou `database` em outro banco, tabela ou fila, é preciso um worker a mais: `php artisan queue:work transactional`. Sem ele, os e-mails ficam parados em `jobs`. O restante da instalação continua na fila que escolheu.
5. **SPF, DKIM e DMARC** do domínio remetente, conforme o provedor.
6. **Validação** com a configuração realmente usada, como descrito em [Homologação](#homologação-de-cada-instalação).

Em `deploy/README.md`, que trata da Hostinger, incluir apenas o exemplo: `smtp.hostinger.com`, porta 587, valores conferidos no hPanel, caixa do domínio como remetente, worker pelo cron a cada 2 minutos e o aviso de que `sendmail` não funciona lá, pois `proc_open` é desativado. Remeter a `docs/email.md` para os requisitos.

### SMTP de teste no ambiente local

Documentar em `docs/email.md`. O `.env.example` continua com `MAIL_MAILER=log`: o projeto sobe e os testes passam sem servidor de e-mail. Para ver as mensagens:

- **Pré-requisito:** um SMTP de teste, como o MailHog, acessível pelos containers `api` **e** `queue`. O `docker-compose.yml` não inclui um.
- **Receita para um checkout novo:** subir o MailHog na rede do Compose e usar o nome do container, o que não depende do sistema operacional. O nome da rede varia com a pasta do projeto; conferir com `docker network ls`.

  ```bash
  docker run -d --name kindcare-mailhog \
    --network kindcaresenior_repouso_net \
    -p 127.0.0.1:8025:8025 mailhog/mailhog
  ```

  ```
  MAIL_MAILER=smtp
  MAIL_HOST=kindcare-mailhog
  MAIL_PORT=1025
  MAIL_REQUIRE_TLS=false
  ```

- **SMTP já em execução na máquina ou em outro projeto:** apontar `MAIL_HOST` para um nome que os dois containers resolvam. `host.docker.internal` costuma existir no Docker Desktop, mas o Compose do projeto não o declara e ele pode faltar no Docker Engine do Linux. Outra opção é ligar o container existente à rede com `docker network connect`.
- **TLS:** o MailHog não oferece TLS, por isso `MAIL_REQUIRE_TLS=false`. Essa linha não vai para instalações reais.
- **Conferência:** reiniciar `api` e `queue` depois de mudar o `.env`, testar a conexão a partir dos dois e abrir as mensagens em `http://localhost:8025`.
- **Exemplo da máquina atual:** o `kioskmenu-mailhog-1`, de outro projeto, responde em `host.docker.internal:1025`. Já foram conferidos o envio a partir da API, a conexão a partir da fila e a recusa do envio com `require_tls` ativo. Não é requisito do projeto.

### Outros documentos

- **`AGENTS.md`:** incluir as duas rotas públicas, a exceção do redirecionamento e a exceção do idioma do e-mail.
- **`docs/modules/usuarios-e-funcionarios.md`:** registrar a regra de recuperação junto da troca de senha.

## Critérios de aceite e testes

- [x] O fluxo parte do login e chega à tela de nova senha pelo link recebido. O link aponta para `WEB_URL`.
- [x] Conta ativa, inativa, excluída, e-mail desconhecido e pedido repetido recebem a mesma resposta. Só a conta ativa recebe e-mail, e o pedido repetido em 60 segundos não envia outro.
- [x] A sétima requisição em um minuto recebe 429 em cada rota. Esgotar o limite do login não bloqueia a recuperação, e vice-versa.
- [x] Com falha no enfileiramento, com falha no commit depois do enfileiramento ou sem `WEB_URL`, a conta ativa recebe a mesma resposta de um e-mail desconhecido. A falha é registrada sem token nem link, nem token novo nem job ficam gravados, nenhum e-mail sai e, corrigida a causa, um novo pedido imediato envia o e-mail.
- [x] Com `QUEUE_CONNECTION` em `redis` ou `sync`, e com `DB_QUEUE_CONNECTION` em outro banco, a notificação continua indo para a tabela `jobs` do banco principal.
- [x] O token não aparece legível no conteúdo do job.
- [x] Token inválido, expirado, reutilizado ou de outra conta, e conta desativada após o pedido, respondem 422 igual e não alteram a senha nem os tokens de acesso.
- [x] Senha curta, divergente ou em formato de hash responde 422, não altera a conta e não consome o link.
- [x] Com token válido, a nova senha permite login, inclusive com espaços nas pontas. A antiga falha, e todos os tokens de acesso da conta são revogados.
- [x] Trocar a senha em Configurações invalida um link pendente.
- [x] Com sessão ativa, `/redefinir-senha` abre sem o menu do app, e o sucesso leva ao login. As demais rotas públicas continuam redirecionando para `/dashboard`.
- [x] Pest cobre os casos da API com envio simulado. Vitest cobre navegação, guard, envio, link inválido, feedback, tradução das mensagens e paridade de idiomas.
- [x] Verificação local: fluxo completo com a API e o worker reais e um SMTP de teste, usando uma conta de teste.
- [x] O transporte SMTP exige TLS por padrão. Contra um servidor sem TLS, o envio falha antes da autenticação; com `MAIL_REQUIRE_TLS=false`, funciona.
- [x] Verificação no MariaDB, pois o SQLite dos testes ignora o bloqueio:
  - dois pedidos simultâneos para a mesma conta geram um só e-mail, e o link dele funciona;
  - de dois usos simultâneos do mesmo link, só um troca a senha;
  - com um pedido e uma troca em Configurações simultâneos, vale a ordem do bloqueio: o link emitido antes da troca deixa de funcionar;
  - com a conexão encerrada depois do enfileiramento e antes do commit, não restam token nem job, e o worker não envia nada.
- [x] Nenhum código, teste ou valor padrão depende de um provedor de hospedagem ou de e-mail.

## Verificações locais realizadas

- Pest focado em troca e recuperação de senha, Vitest de autenticação, Configurações, roteamento e locais, build da Web e Pint.
- API HTTP, worker e MailHog com conta fictícia e banco SQLite temporário. O link do e-mail permitiu redefinir a senha e entrar novamente. O transporte recusou o SMTP de teste sem TLS quando TLS era obrigatório.
- MariaDB 10.11 em base isolada. Duas emissões concorrentes criaram um job e um link válido. Dois usos concorrentes produziram uma troca. A troca em Configurações invalidou a emissão concorrente anterior. O encerramento da conexão antes do commit não deixou token nem job adicional.
- A revisão automatizada cobre o piso de resposta das duas rotas, a perda da transação após gravar o job, a configuração TLS do transporte, a confirmação no login e a ausência do menu com sessão ativa. O MailHog recebeu a mensagem em HTML e texto simples.
- O review confirmou no navegador o pedido, a entrega no MailHog, a abertura com sessão ativa e sem menu, a redefinição, o aviso no login, o acesso com a nova senha e a recusa do link reutilizado. A homologação com o SMTP de cada instalação continua pendente.

## Homologação de cada instalação

Fora do PR, antes de liberar o fluxo para o cliente, com o SMTP, a fila e a `WEB_URL` que serão usados:

- [ ] O e-mail chega a ao menos dois provedores externos, como Gmail e Outlook, fora do spam e com o remetente correto.
- [ ] O link abre a tela de nova senha no domínio daquele cliente, por HTTPS, inclusive em uma janela sem sessão.
- [ ] A redefinição termina e a nova senha permite o login.
- [ ] O worker atende a conexão `transactional`, processa o job no intervalo esperado e não há falhas em `failed_jobs`.
- [ ] `MAIL_REQUIRE_TLS` está ativo e a conexão com o provedor usa TLS. Com as mesmas configurações, mas apontando para um servidor de teste sem TLS e com credenciais fictícias, o envio falha em vez de seguir sem criptografia.

**Fora do escopo:** troca de senha com sessão ativa (TASK-756), redefinição administrativa, e-mail em outros idiomas, aviso por e-mail após a troca e a recusa de senha em formato de hash nos cadastros de usuário e funcionário.
