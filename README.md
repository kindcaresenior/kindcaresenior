# Kalea Senior — Software Livre para Gestão de Casas de Repouso

**KindCareSenior** é o codinome técnico do projeto.

Sistema open-source para gestão de instituições de longa permanência para idosos (ILPIs),
cobrindo prontuário eletrônico, gestão de medicamentos, escalas de cuidadores e portal
de comunicação com familiares.

## Stack

- **Backend / API**: PHP 8.3 + Laravel 13
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router
- **Banco de dados**: MariaDB por padrão. O Docker Compose usa MariaDB 10.11 e permite ajustar a versão com `MARIADB_VERSION`.
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission (roles: admin, enfermeiro, cuidador, familiar)
- **Testes**: Pest (backend) + Vitest (frontend)
- **Lint backend**: Laravel Pint (PSR-12)
- **Lint frontend**: ESLint + Prettier
- **Integração Contínua**: GitHub Actions (backend + frontend)

## Licença

Copyright (C) 2026 Marcelo Nenzinho (mcneillbr).

O código do Kalea Senior é distribuído sob a **GNU Affero General Public
License, versão 3 ou qualquer versão posterior** (`AGPL-3.0-or-later`).
Consulte o arquivo [LICENSE](LICENSE) para o texto integral da versão 3.
A marca Kalea Senior fica fora dessa licença.

### Componentes de terceiros

- **Nunito Sans**, por Vernon Adams, Cyreal e Jacques Le Bailly, licenciada sob
  SIL Open Font License 1.1. Os arquivos WOFF2 locais foram gerados dos fontes
  variáveis da versão 3.101, fixando os eixos usados pela interface. Consulte
  [`web/src/assets/fonts/NUNITO-SANS-OFL.txt`](web/src/assets/fonts/NUNITO-SANS-OFL.txt).
- **Material Symbols Outlined**, do Google, licenciada sob Apache License 2.0.
  O WOFF2 local foi gerado do fonte variável da versão 2.987, fixando os eixos
  usados pela interface. Consulte
  [`web/src/assets/fonts/MATERIAL-SYMBOLS-APACHE-2.0.txt`](web/src/assets/fonts/MATERIAL-SYMBOLS-APACHE-2.0.txt).

A origem de cada arquivo de fonte e como gerá-los de novo estão em
[`web/src/assets/fonts/README.md`](web/src/assets/fonts/README.md).

## Estrutura do repositório

```
kindcaresenior/
├── LICENSE                     # GNU Affero General Public License v3.0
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

---

### Badges de Status

![Backend CI](https://github.com/<org>/<repo>/actions/workflows/backend.yml/badge.svg)
![Frontend CI](https://github.com/<org>/<repo>/actions/workflows/frontend.yml/badge.svg)

### Como contribuir

Este repositório segue o fluxo de **TASK-007: CI pipeline (lint + Pest + Vitest)**.
Cada PR deve:

1. Manter os workflows do GitHub Actions passando (`backend.yml` e `frontend.yml`)
2. Observar a proteção de branch main (exigir passing dos checks `backend` e `frontend`)
3. Não conter segredos (senhas, chaves de API) nos commits — usar apenas valores de teste

Para mais detalhes, consulte `docs/agent-tasks/fase-0/TASK-007-CI-pipeline-lint-Pest-Vitest.md`.

---
*Repositório open-source para gestão de casas de repouso (ILPIs).*
