# TASK-729 — Deploy na Hostinger (hospedagem compartilhada, plano Business)

**Status:** Planejada\
**Branch:** `feature/TASK-729-hostinger-deploy`\
**Referências:** `deploy/` (scripts), `api/.env.example`, `api/bootstrap/app.php` (agendador), `api/config/cors.php`, `api/database/seeders/UserSeeder.php`, `docker-compose.yml` (processos de referência), `tmp/deploy-render.md` (estudo anterior, descartado).

## Objetivo

Publicar a API Laravel e o frontend Vue na hospedagem compartilhada da Hostinger, plano Business, sem GitHub: os arquivos saem da máquina de desenvolvimento por `rsync` sobre SSH, com os scripts de `deploy/`. O banco MySQL da Hostinger já foi criado e o `api/.env.production` já existe (ignorado pelo git).

O Render grátis foi descartado: não tem worker, cron, MySQL nem disco persistente no plano gratuito.

## O que a hospedagem oferece e o que muda

Segundo as páginas de suporte da Hostinger (planos Premium e acima): SSH, Composer 2 pré-instalado (`composer2`), cron sem limite de tarefas (horário em UTC), MySQL incluso (Business/Unlimited: 150 bancos de 3 GB), 2 CPUs e 3 GB de RAM, SSL grátis e sites ilimitados. O Business inclui Node.js, mas o build do frontend roda na máquina local para não depender dele.

| Processo no Docker Compose | Na Hostinger |
|---|---|
| `api` (`artisan serve`) | LiteSpeed/Apache servindo `api/public` (`public_html` vira um link para essa pasta) com o `.htaccess` do Laravel. |
| `queue` (`queue:work` contínuo) | Não há processo contínuo. Cron do hPanel a cada 2 minutos (`*/2 * * * *`): `php artisan queue:work --stop-when-empty --tries=3 --max-time=55`. |
| `scheduler` (`schedule:work`) | Cron do hPanel a cada 5 minutos (`*/5 * * * *`): `php artisan schedule:run`. Funciona porque todas as tarefas agendadas caem em múltiplos de 5 minutos (job de atrasos a cada 5 minutos, geração diária às 00:00 locais). Uma tarefa nova com outro intervalo exige baixar o cron para 1 minuto. |
| `mysql` | MariaDB 11.8 da Hostinger (`DB_HOST=localhost`). |
| `redis` | Não é usado: fila, cache e sessão ficam no banco. |
| Vite dev server | Build local (`npm run build`) e envio do `web/dist` para o `public_html` de outro site. |

### Layout no servidor

```
/home/<usuário>/domains/<API_DOMAIN>/
├── kindcaresenior-api/        ← destino do rsync (raiz do Laravel, .env, vendor/, storage/)
└── public_html -> kindcaresenior-api/public

/home/<usuário>/domains/<WEB_DOMAIN>/
└── public_html/               ← conteúdo de web/dist (index.html, assets/, .htaccess)
```

Assim o código, o `.env` e o `storage/` ficam fora da pasta pública. As fotos de perfil (`public/images/avatar`) ficam no disco da hospedagem e sobrevivem aos deploys (o rsync não as envia nem apaga).

Domínios: a API usa `solemn-teal-mole-73.hostingersite.com` (domínio temporário do primeiro site). O frontend precisa de um segundo site no hPanel; o domínio dele vai em `WEB_DOMAIN` (`deploy/deploy.env`). O login usa token Bearer (`web/src/shared/http.ts`), então API e frontend em domínios diferentes não exigem cookies compartilhados, só CORS.

## Resultado do primeiro deploy da API (27/11/2026)

A API foi publicada com `deploy/api/setup.sh` (sem `--seed`) em `https://solemn-teal-mole-73.hostingersite.com`: `/api/health` e `/up` respondem 200, as migrations rodaram, o login consulta o banco (422 com credencial errada), `/.env` e a pasta de avatares respondem 403 e `/composer.json` e `/artisan` caem no 404 do Laravel (código fora do `public_html`). O `public_html` original (`default.php` da Hostinger) ficou em `public_html.bak-20261127215954`.

O que o teste revelou, já refletido nos scripts e nesta task:

- **PHP:** o SSH usa PHP **8.5** (`/usr/bin/php`), com todas as extensões necessárias.
- **`proc_open` desativado:** a Hostinger bloqueia `proc_open`, `exec`, `shell_exec`, `system`, `popen` e `symlink` no PHP. Efeitos:
  - o Composer não consegue rodar os scripts de pós-instalação: o `deploy.sh` usa `composer2 install --no-scripts` e roda `php artisan package:discover` à parte;
  - o `schedule:run` executa cada `$schedule->command(...)` num processo separado (Symfony Process) e falha. Os `$schedule->job(...)` rodam no mesmo processo e funcionam. Ver seção 1;
  - a fila não pode ser disparada pelo agendador: ela tem uma entrada própria no cron.
- **Banco:** é MariaDB 11.8, não MySQL 8. Do servidor, só `localhost`/`127.0.0.1` aceitam o usuário; `srv1056.hstgr.io` é o acesso remoto e recusa a conexão.
- **`APP_KEY`:** a chave do `.env.production` decodificava em 387 bytes (o Laravel exige 32), e toda rota que usa criptografia respondia 500 ("Unsupported cipher or incorrect key length"). Foi gerada uma chave nova de 32 bytes no `.env.production` e no `.env` do servidor (o banco ainda estava vazio).

Depois disso, as duas entradas de cron foram cadastradas no hPanel (agendador a cada 5 minutos, fila a cada 2), os itens 1 a 3 abaixo foram implementados e o `setup.sh --seed` criou os papéis, os catálogos, a instituição e o admin; o login do admin pela API funciona. Com `APP_ENV=production`, o gancho `created` do `User` recusava todo usuário salvo antes do papel (inclusive pelo `UserService`, que atribui o papel logo depois): passou a só registrar um aviso no log depois da transação.

## Resultado do deploy do frontend (27/11/2026)

O SPA foi publicado com `deploy/web/deploy.sh` em `https://app.residencialflowersgarden.com.br`, um subdomínio com pasta própria (`domains/app.residencialflowersgarden.com.br/public_html`), separada da API e do site principal. O build aponta para `https://solemn-teal-mole-73.hostingersite.com/api`, e o `.env` da API recebeu `CORS_ALLOWED_ORIGINS=https://app.residencialflowersgarden.com.br` (com backup do `.env` anterior no servidor).

Conferido num navegador: login do admin, dashboard, e `/nutrition/clinical`, `/residentes` e `/configuracoes` abertos direto pelo endereço (o `web/public/.htaccess` manda as rotas para o `index.html`), sem erros no console nem respostas 5xx. Um preflight de outra origem recebe a origem do app no `Access-Control-Allow-Origin` e é bloqueado pelo navegador.

## Escopo

### 1. Agendador sem processos filhos (`api/bootstrap/app.php`)

O `medications:generate-schedule` da meia-noite está registrado com `$schedule->command(...)`, que exige `proc_open` e falha na Hostinger. Os jobs (`MarkOverdueMedicationSchedulesJob`) não são afetados.

- Registrar a geração diária para rodar no mesmo processo do `schedule:run` (ex.: `$schedule->call(fn () => Artisan::call('medications:generate-schedule'))` ou um job equivalente), mantendo a meia-noite do fuso do sistema, um nome legível no `schedule:list` e `withoutOverlapping()`.
- O mesmo vale para qualquer comando agendado no futuro: documentar a regra no próprio `bootstrap/app.php`.
- A fila (`RecordAuditLog`, `MarkOverdueMedicationSchedulesJob`) é consumida pela segunda entrada do cron (`queue:work --stop-when-empty --tries=3 --max-time=55`), sem mudança de código. O Docker continua com o serviço `queue`.

### 2. CORS restrito (`api/config/cors.php`)

- `allowed_origins` passa a vir de `CORS_ALLOWED_ORIGINS` (lista separada por vírgula), com padrão `*` para o ambiente local continuar igual.
- Em produção: `CORS_ALLOWED_ORIGINS=https://<WEB_DOMAIN>`.

### 3. Seeder de produção (`api/database/seeders/ProductionSeeder.php`)

O `DatabaseSeeder` cria cadastros de demonstração, e o `UserSeeder` usa `Facility::factory()`, que depende do `fakerphp/faker` (`require-dev`). Com `composer install --no-dev`, esse seeder falha no servidor.

- Criar `ProductionSeeder` que chama o `PermissionSeeder` e cria a primeira instituição e o admin **sem factories**, com `firstOrCreate` (rodar duas vezes não duplica).
- Ler e-mail e senha do admin e o nome da instituição por `config()` (ex.: `config/app.php` → `admin.email`, `admin.password`, `admin.facility_name`, vindos de `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FACILITY_NAME`), pelo mesmo motivo do cache de config. Sem e-mail ou senha, falhar com mensagem clara.
- Avaliar quais seeders são catálogos necessários em produção (ex.: `AllergySeeder`, `EmployeePositionSeeder`) e chamá-los no `ProductionSeeder` só se não usarem factories nem dados fictícios.

### 4. Rotas da SPA (`web/public/.htaccess`)

Sem regra de reescrita, atualizar `/dashboard` ou `/nutrition/clinical` devolve 404. Criar `web/public/.htaccess` (copiado para `dist/` no build) que serve arquivos e pastas existentes e manda o resto para `/index.html`. O `deploy/web/deploy.sh` interrompe o envio se `dist/.htaccess` não existir.

### 5. Variáveis de produção (`api/.env.production`, fora do git)

Ajustar antes do primeiro `setup.sh`:

| Variável | Valor |
|---|---|
| `APP_DEBUG` | `false` (o `setup.sh` recusa `true`) |
| `APP_URL` | `https://<API_DOMAIN>` |
| `APP_KEY` | própria de produção, `base64:` + 32 bytes (`php artisan key:generate --show` ou `openssl rand -base64 32`), não a do ambiente local |
| `LOG_CHANNEL` / `LOG_LEVEL` | `daily` (com `LOG_DAILY_DAYS=14`) / `error` |
| `DB_HOST` | `localhost` (confirmado no teste; `srv1056.hstgr.io` recusa a conexão vinda do próprio servidor) |
| `CORS_ALLOWED_ORIGINS` | `https://<WEB_DOMAIN>` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_FACILITY_NAME` | usados uma vez pelo `ProductionSeeder`; depois, remover a senha do `.env` do servidor e trocá-la pelo app |
| `REDIS_*`, `AWS_*` | podem sair (não usados) |

Atualizar `api/.env.example` com as novas chaves (`CORS_ALLOWED_ORIGINS`, `ADMIN_FACILITY_NAME`), com valores de desenvolvimento.

### 6. Scripts de deploy (`deploy/`, já criados nesta task)

Ver `deploy/README.md`. Resumo:

- `deploy/api/setup.sh [--seed]`: confere PHP ≥ 8.3 e extensões, envia `api/.env.production` como `.env` (só se o servidor ainda não tiver um; recusa `APP_DEBUG=true`), roda o `deploy.sh`, troca o `public_html` por um link para `kindcaresenior-api/public` (guardando o original como `public_html.bak-*`), roda o `ProductionSeeder` com `--seed`, gera as doses do dia (`medications:generate-schedule --upcoming-only`) e imprime o comando do cron.
- `deploy/api/deploy.sh [--dry-run]`: manutenção ligada, `rsync --delete` com `deploy/api/rsync-exclude.txt`, `composer2 install --no-dev`, `migrate --force`, `optimize:clear` + `optimize`, `queue:restart`, arquivo `REVISION` com o commit, manutenção desligada.
- `deploy/web/deploy.sh [--dry-run]`: `npm ci`, build com `VITE_API_URL=https://<API_DOMAIN>/api` e `rsync --delete` do `dist/` (preservando `.well-known/`).

### 7. Documentação

- `docs/deploy-hostinger.md`: guia de operação (pré-requisitos no hPanel, primeira publicação, deploys seguintes, rollback, onde ver logs). Pode reaproveitar `deploy/README.md`.
- Remover `tmp/deploy-render.md` ou marcar como descartado.

## Primeira publicação (passo a passo)

1. **hPanel:**
   - PHP 8.3 no site da API (Avançado → Configuração do PHP), com as extensões `pdo_mysql`, `bcmath`, `gd`, `mbstring`, `openssl`, `fileinfo`.
   - SSH ativado e chave pública cadastrada.
   - Segundo site criado para o frontend; SSL ativo nos dois.
2. `cp deploy/deploy.env.example deploy/deploy.env` e preencher (`WEB_DOMAIN` inclusive).
3. Ajustar `api/.env.production` (seção 5).
4. `deploy/api/setup.sh --seed` e conferir `https://<API_DOMAIN>/api/health`.
5. Cadastrar no hPanel (Avançado → Cron Jobs, "Personalizado") os dois comandos que o `setup.sh` imprime:
   - a cada 5 minutos (`*/5 * * * *`): `/usr/bin/php /home/<usuário>/domains/<API_DOMAIN>/kindcaresenior-api/artisan schedule:run >> /dev/null 2>&1`
   - a cada 2 minutos (`*/2 * * * *`): `/usr/bin/php /home/<usuário>/domains/<API_DOMAIN>/kindcaresenior-api/artisan queue:work --stop-when-empty --tries=3 --max-time=55 >> /dev/null 2>&1`
6. `deploy/web/deploy.sh` e abrir `https://<WEB_DOMAIN>`.
7. Entrar como admin, trocar a senha e tirar `ADMIN_PASSWORD` do `.env` do servidor.

## Testes (Pest e Vitest)

- **Agendador:** nenhum evento do schedule é um comando em processo separado (nenhum `CommandEvent`/`Event` com `command` preenchido); a geração diária continua à meia-noite do fuso do sistema e, ao disparar, gera as doses do dia; o job de atrasos continua a cada 5 minutos.
- **CORS:** com `CORS_ALLOWED_ORIGINS=https://app.test`, um preflight de `https://app.test` recebe `Access-Control-Allow-Origin` e um de outra origem não recebe. Sem a variável, o comportamento atual (`*`) continua.
- **ProductionSeeder:** cria os papéis do `UserRole`, uma instituição e um admin ativo com o papel `admin`; rodar duas vezes não duplica nada; não cria residentes nem outros cadastros de demonstração; sem e-mail ou senha, falha com mensagem clara.
- **Frontend:** `npm run build` gera `dist/.htaccess`.
- Rodar as suítes completas: `docker compose exec api php artisan test`, `docker compose exec api ./vendor/bin/pint --test`, `npm run test`, `npm run lint` e `npm run build` (em `web/`).

## Critérios de aceite

- [ ] `GET https://<API_DOMAIN>/api/health` retorna 200, e `https://<API_DOMAIN>/.env` e `/composer.json` retornam 404 (código fora do `public_html`).
- [ ] Login do admin funciona no frontend publicado, e atualizar `/dashboard` e `/nutrition/clinical` não dá 404.
- [ ] Uma requisição da origem do frontend passa no CORS; de outra origem, não.
- [ ] Uma operação auditada (ex.: abrir um registro de saúde) gera linha em `audit_logs` em até 2 minutos, sem worker contínuo.
- [ ] Doses atrasadas são marcadas em até 7 minutos (agendador a cada 5 e fila a cada 2), e as doses do dia são geradas à meia-noite do fuso do sistema.
- [ ] Uma foto de perfil enviada continua disponível depois de um novo `deploy/api/deploy.sh`.
- [ ] `deploy/api/deploy.sh --dry-run` não lista `.env`, `vendor/`, `storage/` nem `public/images/avatar` para envio ou exclusão.
- [ ] O banco tem backup ativo no hPanel, e uma restauração foi testada num banco separado.

## Fora do escopo

- GitHub Actions, deploy automático ou Git no servidor (os arquivos vão só por rsync).
- Domínio próprio (o temporário `*.hostingersite.com` basta para homologação; trocar depois é só ajustar `deploy.env`, `APP_URL`, `CORS_ALLOWED_ORIGINS` e refazer o build do frontend).
- Envio real de e-mail (`MAIL_MAILER=log` continua).
- Redis, Docker e qualquer processo contínuo no servidor.

## Pontos a confirmar no servidor

- ~~Se o hPanel aceita `public_html` como link simbólico~~: aceita (confirmado no primeiro deploy).
- Se o cron aceita intervalo de um minuto (a documentação não informa).
- ~~Qual binário `php` o SSH usa~~: `/usr/bin/php`, PHP 8.5. Conferir no hPanel se o PHP do site também está em 8.3 ou superior.
- Se o servidor encerra o `queue:work` antes dos 55 segundos (limite de processos da hospedagem).

## Observação

`api/repouso_care` é um banco SQLite antigo versionado por engano (desde os commits de autenticação). Fica fora do deploy pelo `rsync-exclude.txt`; avaliar removê-lo do repositório em outra task.
