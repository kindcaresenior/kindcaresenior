# Repouso Care — Software Livre para Gestão de Casas de Repouso

Sistema open-source para gestão de instituições de longa permanência para idosos (ILPIs),
cobrindo prontuário eletrônico, gestão de medicamentos, escalas de cuidadores e portal
de comunicação com familiares.

## Stack

- **Backend / API**: PHP 8.3 + Laravel 12
- **Frontend**: Vue 3 + Vite + Pinia + Vue Router
- **Banco de dados**: MySQL / MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission (roles: admin, enfermeiro, cuidador, familiar)
- **Testes**: Pest (backend) + Vitest (frontend)
- **Licença**: MIT (ou GPLv3 — a definir, ver `docs/LICENSING.md`)

## Estrutura do repositório

```
repouso-care/
├── api/                        # Laravel — API REST
│   ├── app/
│   │   ├── Models/
│   │   ├── Http/
│   │   │   ├── Controllers/Api/
│   │   │   └── Requests/
│   │   ├── Policies/           # controle de acesso por papel
│   │   └── Services/
│   ├── database/
│   │   ├── migrations/
│   │   └── factories/
│   ├── routes/
│   │   └── api.php
│   └── tests/
│       └── Feature/
├── web/                        # Vue 3 — SPA
│   ├── src/
│   │   ├── modules/
│   │   │   ├── residentes/
│   │   │   ├── medicamentos/
│   │   │   ├── escalas/
│   │   │   └── portal-familiar/
│   │   ├── shared/
│   │   │   ├── components/
│   │   │   ├── composables/
│   │   │   └── stores/
│   │   └── router/
│   └── tests/
└── docs/
    ├── ARCHITECTURE.md
    ├── ROADMAP.md
    ├── LICENSING.md
    ├── CONTRIBUTING.md
    └── agent-tasks/            # backlog de tarefas prontas para agentes de IA
        ├── fase-0-fundacao/
        └── fase-1-residentes/
```

## Como este repositório é pensado para trabalho com agentes de IA

Cada arquivo em `docs/agent-tasks/` descreve **uma única tarefa fechada**: objetivo,
escopo exato, critérios de aceite e o que explicitamente *não* deve ser feito.
A ideia é que um agente de IA (ou uma pessoa) consiga pegar um arquivo, implementar
exatamente aquilo, e abrir um PR pequeno e revisável — sem depender de contexto
implícito do resto do sistema.

Ver `docs/ROADMAP.md` para a ordem sugerida das fases e `docs/CONTRIBUTING.md`
para o fluxo de contribuição.

## Aviso sobre dados sensíveis

Este sistema lida com dados de saúde (prontuário, alergias, medicação), que são
dados sensíveis segundo a LGPD (Lei 13.709/2018). Desde a Fase 0, todo módulo que
toca esses dados precisa prever: log de auditoria de acesso, controle de acesso por
papel, e mecanismo de exportação/anonimização. Isso está formalizado nas tarefas
de agente correspondentes.
