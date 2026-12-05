# Repouso Care - API Backend

Este diretório contém a API backend do Repouso Care, desenvolvida em Laravel 12/13.

## Requisitos
*   [Docker](https://www.docker.com/)
*   [Docker Compose](https://docs.docker.com/compose/)

## Desenvolvimento Local (Docker Compose)

O ambiente de desenvolvimento é orquestrado na raiz do projeto usando o Docker Compose.

### 1. Iniciar o ambiente
Na raiz do repositório, execute:
```bash
docker compose up -d --build
```
Isso iniciará:
*   A API Laravel rodando em `http://localhost:8000`
*   MariaDB 10.11 por padrão, acessível pelo host em `localhost:33061`
*   Serviço Redis acessível pelo host em `localhost:63791`

O backend conecta ao MariaDB dentro da rede do Compose usando
`DB_CONNECTION=mysql`, `DB_HOST=mysql` e `DB_PORT=3306`. A variável
`MARIADB_VERSION` permite selecionar outra versão da imagem.

O MariaDB usa o volume `mariadb_data`. Na primeira subida com esse volume,
execute as migrações e os seeders para preparar a base local. Os dados de
instalações antigas ficam no volume `mysql_data` e podem ser transferidos
por exportação e importação SQL.

### 2. Verificar a Saúde da API
Para garantir que o container da API subiu e a rota de verificação de integridade está respondendo:
```bash
curl -i http://localhost:8000/api/health
```
Resposta esperada (HTTP 200):
```json
{"status":"ok"}
```

### 3. Parar o ambiente
Para parar e remover os containers:
```bash
docker compose down
```

### 4. Executar Comandos do Artisan (dentro do container)
Para rodar comandos como migrations, seeders ou testes, use o `docker compose exec`:

*   **Rodar Migrations:**
    ```bash
    docker compose exec api php artisan migrate
    ```
*   **Rodar Testes (Pest/PHPUnit):**
    ```bash
    docker compose exec api php artisan test
    # Mais rápido, em 4 processos:
    docker compose exec api php artisan test --parallel --processes=4
    ```
*   **Acessar o Terminal do Container:**
    ```bash
    docker compose exec api bash
    ```

---

## Implantação no Render

O deploy da API Laravel é suportado no Render utilizando o `Dockerfile` na raiz do repositório.

### Como configurar no painel do Render:
1. Acesse o dashboard do Render e clique em **New** → **Web Service**.
2. Conecte o repositório do GitHub/GitLab do projeto.
3. Nas configurações do Web Service:
   * **Root Directory**: Deixe em branco (o Render usará o `Dockerfile` na raiz por padrão).
   * **Runtime**: Selecione `Docker`.
4. Adicione as seguintes **variáveis de ambiente (Environment Variables)** obrigatórias no painel do Render:
   * `APP_ENV`: `production`
   * `APP_KEY`: Chave do Laravel (gerada via `php artisan key:generate --show`)
   * `APP_DEBUG`: `false`
   * `DB_CONNECTION`: `mysql`
   * `DB_HOST`: Host do servidor MariaDB
   * `DB_PORT`: `3306`
   * `DB_DATABASE`: Nome do banco
   * `DB_USERNAME`: Usuário do banco
   * `DB_PASSWORD`: Senha do banco
   * `REDIS_HOST`: Host do serviço Redis (por exemplo, Render Redis)
   * `REDIS_PORT`: `6379`
   * `REDIS_CLIENT`: `phpredis`

O Render fará o build automaticamente usando o `Dockerfile` da raiz e exporá o serviço escutando dinamicamente na porta definida pela variável `$PORT`.

