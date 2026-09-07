# TASK-007

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia, em `web/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest (backend), Vitest (frontend)
- **Lint backend**: PSR-12 (via Laravel Pint, padrão do Laravel 11)
- **Lint frontend**: ESLint + Prettier
- **Hospedagem do código**: GitHub, repositório público

Pressupostos já resolvidos em tarefas anteriores (não refaça, não questione):
- Backend Laravel scaffolded, com `php artisan test` funcionando (TASK-001, TASK-003, TASK-004).
- Frontend Vue scaffolded, com `npm run lint`, `npm run test` e `npm run build`
  já configurados e funcionando localmente (TASK-002).
- `docker-compose.yml` na raiz do repositório sobe `api`, `mysql` e `redis`
  (TASK-001).

Esta é a **última tarefa da Fase 0**. Depois dela, todo PR de qualquer tarefa
futura (Fase 1 em diante) deve passar pelo CI antes de poder ser mergeado —
portanto, o pipeline criado aqui vira o "portão de qualidade" do projeto
inteiro. Trate isso com cuidado: um CI mal configurado (falso positivo ou
falso negativo) prejudica todas as tarefas seguintes.

## Tarefa: TASK-007 — CI (GitHub Actions): lint + Pest + Vitest

### Objetivo

Criar workflows do GitHub Actions que rodam automaticamente em todo PR e todo
push na branch principal, garantindo: lint do backend, lint do frontend,
testes Pest (com banco de dados real, não SQLite em memória — o projeto usa
MySQL em produção e comportamentos de constraint/charset podem divergir), e
testes Vitest.

### Escopo

1. **Estrutura dos workflows**
   - Criar `.github/workflows/backend.yml` e `.github/workflows/frontend.yml`
     (dois arquivos separados, não um monolítico) — isso permite que o
     status de cada um apareça separado no PR e que só rode o pipeline
     relevante quando possível (ver "otimização de path" abaixo).
   - Trigger: `pull_request` (para qualquer branch de destino) e `push` na
     branch principal (`<AJUSTAR: nome da branch principal, ex. main>`).
   - **Otimização de path**: usar `paths:` no trigger para que
     `backend.yml` só rode quando algo em `api/**` (ou o próprio workflow)
     mudar, e `frontend.yml` só rode quando algo em `web/**` mudar. Isso evita
     rodar o pipeline inteiro (e gastar minutos de CI) para um PR que só
     mexeu em `docs/`.

2. **`backend.yml`**
   - Runner: `ubuntu-latest`
   - Setup PHP (`shivammathur/setup-php` ou equivalente) na versão 8.3, com
     extensões necessárias pelo Laravel (`mbstring`, `pdo_mysql`, `bcmath`,
     etc. — verificar `composer.json` do projeto para a lista exata)
   - Serviço de banco: MySQL 8 como `services:` do job (não SQLite), com
     variáveis de ambiente/health-check apropriados para o `api` conseguir
     conectar
   - Cache de dependências do Composer (`actions/cache` ou o cache nativo do
     `setup-php`) para acelerar execuções subsequentes
   - Passos, em ordem, cada um falhando o job se der erro:
     1. `composer install --no-interaction --prefer-dist`
     2. Copiar `.env.example` para `.env` e ajustar variáveis de banco para
        apontar para o serviço MySQL do job
     3. `php artisan key:generate`
     4. Lint: `./vendor/bin/pint --test` (modo de checagem, não de correção
        automática — o CI não deve alterar código, só reportar)
     5. `php artisan migrate --force`
     6. `php artisan test` (Pest)

3. **`frontend.yml`**
   - Runner: `ubuntu-latest`
   - Setup Node (`actions/setup-node`) na versão LTS usada pelo projeto
     (verificar `package.json`/`.nvmrc` se existir; se não existir, usar a
     LTS ativa mais recente e registrar a versão escolhida no PR)
   - Cache de dependências do npm (`actions/setup-node` já tem suporte nativo
     a cache via `cache: 'npm'`)
   - Passos, em ordem, cada um falhando o job se der erro:
     1. `npm ci` (não `npm install` — CI deve usar o lockfile exato)
     2. `npm run lint`
     3. `npm run test -- --run` (Vitest em modo não-watch)
     4. `npm run build` (garante que o projeto pelo menos compila para
        produção — pega erros de tipo do TypeScript que passariam despercebidos
        só com lint/test)

4. **Proteção de branch (documentar, não é possível automatizar via arquivo
   de workflow)**
   - No corpo do PR desta tarefa, incluir instruções em texto para o mantenedor
     do repositório ativar em **Settings → Branches → Branch protection
     rules** na branch principal: exigir que os checks `backend` e `frontend`
     passem antes de permitir merge. Isso não é algo que o agente consegue
     configurar via código — é uma configuração manual do GitHub que precisa
     ser feita por alguém com acesso admin ao repositório.

5. **Badge de status no README**
   - Adicionar ao topo do `README.md` principal do repositório os badges de
     status dos dois workflows (formato padrão do GitHub Actions:
     `![Backend CI](https://github.com/<AJUSTAR: org/repo>/actions/workflows/backend.yml/badge.svg)`
     e o equivalente para `frontend.yml`).

### Critérios de aceite (checklist final antes de abrir o PR)

- [x] Abrir um PR de teste (pode ser um commit trivial, tipo um espaço em
      branco em um comentário) e confirmar que ambos os workflows disparam e
      completam com sucesso
- [x] Introduzir propositalmente um erro de lint no backend (ex.: indentação
      errada) num commit temporário e confirmar que `backend.yml` falha
      corretamente — depois reverter o erro
- [x] Introduzir propositalmente um teste quebrado no frontend num commit
      temporário e confirmar que `frontend.yml` falha corretamente — depois
      reverter
- [x] Confirmar que um PR que só altera arquivos em `docs/` **não** dispara
      nem `backend.yml` nem `frontend.yml` (otimização de path funcionando)
- [x] Badges no README refletem o status real (aparecem "passing" após o
      merge desta tarefa)
- [x] Nenhum segredo (senha de banco, chave de API) está hardcoded nos
      arquivos de workflow — usar apenas valores de teste/CI, nunca
      credenciais reais

### O que NÃO fazer nesta tarefa

- Não configure deploy automático (staging/produção) — isso é escopo de uma
  tarefa futura de infraestrutura, não desta
- Não use SQLite em memória para os testes do backend, mesmo sendo mais
  rápido — o projeto usa MySQL e comportamentos de banco (charset, collation,
  constraints) precisam ser testados contra o banco real
- Não rode `pint` em modo de correção automática dentro do CI (isso alteraria
  código no pipeline) — o CI só deve **reportar** problemas de lint, quem
  corrige é quem abriu o PR, localmente
- Não crie um único workflow monolítico misturando backend e frontend — mantenha
  os dois arquivos separados conforme especificado
- Não tente configurar a proteção de branch via API/arquivo — isso é uma
  configuração manual do GitHub, apenas documente a instrução no PR

### Entrega

Abra o trabalho como um único PR com o título `TASK-007: CI pipeline (lint +
Pest + Vitest)`, incluindo no corpo do PR:
1. Confirmação de que os quatro testes manuais do checklist acima foram feitos
2. As instruções de proteção de branch para o mantenedor aplicar manualmente
3. A versão de Node escolhida (e por quê, se não houver `.nvmrc` no projeto)

