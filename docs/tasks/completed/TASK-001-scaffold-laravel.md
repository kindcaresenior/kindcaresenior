# TASK-001: Scaffold do projeto Laravel + Docker Compose

## Contexto
Início do repositório. Ainda não existe nenhum código em `api/`.

## Objetivo
Criar o projeto Laravel 12 em `api/` e um `docker-compose.yml` na raiz que suba
api (PHP-FPM + Nginx ou `php artisan serve`), MySQL 8 e Redis.

## Escopo
- `composer create-project laravel/laravel api` (ou equivalente)
- Configurar `.env.example` com variáveis de MySQL e Redis
- `docker-compose.yml` na raiz com serviços: `api`, `mysql`, `redis`
- Endpoint de health-check: `GET /api/health` retornando `{"status": "ok"}`
- README curto em `api/README.md` explicando como subir localmente

## Critérios de aceite
- `docker compose up` sobe os três serviços sem erro
- `curl localhost:8000/api/health` retorna 200 e `{"status":"ok"}`
- `.env.example` não contém segredos reais

## Não fazer
- Não instalar Sanctum, Spatie Permission ou qualquer coisa de negócio (outras tarefas)
- Não criar nenhuma migration além das padrão do Laravel
