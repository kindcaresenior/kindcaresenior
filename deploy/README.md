# Deploy na Hostinger (SSH + rsync)

Scripts para publicar o Kalea Senior na hospedagem compartilhada da Hostinger (plano Business), sem GitHub: os arquivos saem desta máquina por `rsync` sobre SSH. O plano completo, com o que muda no código e o checklist, está na [TASK-729](../docs/tasks/completed/TASK-729-hostinger-deploy.md).

| Arquivo | Para quê |
|---|---|
| `deploy.env.example` | Modelo das configurações de conexão. Copie para `deploy.env` (ignorado pelo git). |
| `lib.sh` | Funções compartilhadas: lê `deploy.env` e executa comandos no servidor. |
| `api/setup.sh` | Primeira publicação da API: confere o PHP, envia o `.env`, publica, aponta o `public_html` e imprime o cron. |
| `api/deploy.sh` | Publicações seguintes da API: rsync, Composer, migrations e caches. |
| `api/rsync-exclude.txt` | O que nunca vai para o servidor e o que o `--delete` não apaga lá (`.env`, `vendor/`, `storage/`, avatares). |
| `web/deploy.sh` | Build do frontend nesta máquina e envio do `web/dist` para o site do app. |

## Uso

```bash
cp deploy/deploy.env.example deploy/deploy.env   # uma vez; preencha os dados do hPanel

deploy/api/setup.sh --seed      # primeira vez (o --seed só na primeira!)
deploy/api/deploy.sh --dry-run  # mostra o que seria enviado ou apagado
deploy/api/deploy.sh            # publicações seguintes
deploy/web/deploy.sh            # frontend
```

Os scripts rodam a partir de qualquer pasta. Use uma chave SSH (hPanel → Avançado → Acesso SSH) para não digitar a senha a cada comando.

## Cuidados

- O nome do produto nos e-mails vem do `.env` de cada instalação: `APP_NAME="Kalea Senior"` no assunto e no corpo, e `MAIL_FROM_NAME` no remetente (sem ele, herda o `APP_NAME`). Ao instalar ou alterar esses valores, publique, deixe o deploy refazer os caches e confira um e-mail de recuperação de senha ou de código de acesso.
- O `.env` do servidor vem de `api/.env.production` só na primeira vez. Depois disso, altere-o direto no servidor (`nano` via SSH) e rode `deploy/api/deploy.sh` para refazer os caches.
- `api/deploy.sh` coloca a API em manutenção (`artisan down`) antes de enviar os arquivos e a retira no fim. Se algum passo falhar, ela continua em manutenção até o problema ser corrigido e o deploy rodar de novo (ou `php artisan up` no servidor).
- No deploy da TASK-733a, suspenda as operações de estoque e de administração de doses e deixe as requisições iniciadas com a versão antiga terminar antes de publicar. Com a API em manutenção, a migração trava os medicamentos em ordem de ID, aguarda transações que já estejam gravando e registra os saldos com um horário de corte comum. Se o modo de manutenção falhar, o script aborta antes do rsync. Se a migração falhar, mantenha a manutenção e rode o deploy novamente. O preenchimento dos saldos iniciais pode ser retomado sem duplicar registros.
- No deploy da TASK-758c, quem estiver há mais de 12 horas sem usar o sistema, ou conectado há mais de 7 dias, precisa entrar de novo. Avise a equipe antes. Para outros prazos, defina `AUTH_SESSION_IDLE_MINUTES` e `AUTH_SESSION_MAX_MINUTES` (em minutos) no `.env` do servidor antes de publicar.
- O aceite dos Termos de Uso (TASK-781b) grava o endereço IP de quem aceita. Atrás de um proxy reverso (caso típico na Hostinger), defina `TRUSTED_PROXIES` no `.env` da API com a lista de IPs ou CIDRs dos proxies confiáveis separada por vírgulas. Confirme com o provedor quais endereços controlam o cabeçalho `X-Forwarded-For`. Sem essa configuração, o IP gravado é o da conexão com a API. O deploy recria o cache de configuração. A tela de aceite usa Web Crypto e requer HTTPS fora de localhost. Quando os Termos forem publicados como versão final, todo mundo aceita a revisão nova no primeiro acesso — avise a equipe.
- O convite por e-mail (TASK-781c) fica desligado por padrão. Para ligá-lo, homologue o e-mail da instalação (`docs/email.md`, seção "Convite por e-mail"), defina `INVITATIONS_ENABLED=true` no `.env` do servidor e rode `deploy/api/deploy.sh` para refazer o cache. Com `MAIL_MAILER=log` ele continua desligado. O `.htaccess` do frontend envia `Referrer-Policy: no-referrer` na página `/criar-senha` quando o Apache tem `mod_headers`; a própria página também declara a política. Depois do deploy do frontend, confira com `curl -sI https://<dominio-web>/criar-senha | grep -i referrer-policy` e confirme que recarregar `/dashboard` continua respondendo 200.
- O `rsync --delete` remove do servidor arquivos que não existem mais no repositório, exceto os listados em `api/rsync-exclude.txt`. Antes de mexer nessa lista, rode com `--dry-run`.
- A página inicial só mostra os links do GitHub quando `VITE_REPOSITORY_URL` está definida, em `deploy/deploy.env` ou em `web/.env` (TASK-751). Sem ela, os links somem.
- Para o link **Código-fonte (AGPL-3.0)** nos rodapés, use `VITE_SOURCE_CODE_URL` no `deploy/deploy.env` ou no `web/.env`. Aponte para o código correspondente à versão implantada, como uma tag, um commit ou um arquivo com o código-fonte. Preserve a URL raiz em `VITE_REPOSITORY_URL`, usada pelos links do GitHub e de sugestões.
- Sem `VITE_SOURCE_CODE_URL`, os rodapés usam `VITE_REPOSITORY_URL` como contingência. Use essa configuração apenas se a raiz der acesso ao código correspondente à versão implantada. Para versões modificadas, disponibilize esse código aos usuários da instalação. Os links de código-fonte ficam ocultos quando as duas variáveis estão vazias.
- O item 1.3 da Política de Privacidade (`/privacidade`) mostra a instituição controladora, o contato de privacidade e o encarregado configurados em `VITE_PRIVACY_CONTROLLER_NAME`, `VITE_PRIVACY_CONTACT_EMAIL`, `VITE_PRIVACY_DPO_NAME` e `VITE_PRIVACY_DPO_EMAIL`, no `deploy/deploy.env` ou no `web/.env` (TASK-754b). Cada valor vazio esconde a sua linha; sem nenhum, a página mostra um aviso genérico. Use aspas em valores com espaços. Os valores entram no build: depois de mudar a instituição ou o encarregado, rode `deploy/web/deploy.sh` de novo.
- As prévias de link (Open Graph) usam endereços absolutos a partir de `VITE_PUBLIC_URL`, que por padrão é `https://$WEB_DOMAIN` (TASK-752). Defina-a em `deploy/deploy.env` só se o site for servido em outro endereço.
- Os scripts publicam o que está no disco, inclusive mudanças sem commit (eles avisam). Publique a partir de um commit da `develop` ou da `main`.

## E-mail de recuperação na Hostinger

Siga os [requisitos de e-mail](../docs/email.md) e configure os dados da caixa conforme a configuração manual no hPanel. Um exemplo de SMTP é `smtp.hostinger.com` na porta `587`, com STARTTLS obrigatório e uma caixa autorizada do domínio como remetente. O cron de fila do setup roda a cada minuto. Se a fila padrão usar outro backend, agende também o worker da conexão `transactional`. Use SMTP porque o `sendmail` do Laravel exige `proc_open`, desativado nessa hospedagem.
