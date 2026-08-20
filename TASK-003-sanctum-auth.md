# TASK-003: Autenticação com Laravel Sanctum

## Depende de
TASK-001 (projeto Laravel existente)

## Objetivo
Login/logout funcionando via Sanctum (autenticação por sessão para a SPA).

## Escopo
- Instalar e configurar `laravel/sanctum`
- Endpoints: `POST /api/login`, `POST /api/logout`, `GET /api/me`
- Middleware `auth:sanctum` protegendo rotas autenticadas
- Testes Pest: login com credenciais válidas/inválidas, logout, acesso a
  `/api/me` autenticado e não autenticado

## Critérios de aceite
- Todos os testes passam (`php artisan test`)
- `POST /api/login` com credenciais inválidas retorna 422 com mensagem de erro
- `GET /api/me` sem sessão retorna 401

## Não fazer
- Não implementar papéis/permissões ainda (TASK-004)
- Não implementar tela de login no Vue ainda (TASK-006)
