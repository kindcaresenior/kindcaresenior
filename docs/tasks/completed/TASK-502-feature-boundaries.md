# TASK-502 — Refatoração de Feature Boundaries e Eliminação de Dependências Cruzadas

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Backend**: Laravel 13 (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions) em `api/`
  - Testes: Pest via `docker compose exec api php artisan test`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
  - Testes: Vitest via `npm run test`
  - Padrão: Composition API com `<script setup lang="ts">`

## Motivação e Problema

A arquitetura feature-based foi adotada para organizar o código por domínio de negócio, mas a falta de regras claras de fronteiras está gerando acoplamento indevido entre features:

- `ResidentDetailView.vue` importa diretamente de `allergies/`, `health-records/`, `nursing-notes/` e `medications/`
- Componentes de uma feature são usados diretamente por outras features sem contratos definidos
- Stores são acessados cruzadamente sem qualquer validação
- Não há como garantir que mudanças em uma feature não quebrem outras
- Desenvolvimento paralelo de features por squads diferentes ficará inviável conforme o sistema cresce

## Escopo da Tarefa

### 1. Análise e Mapeamento de Dependências

- Identificar todas as importações cruzadas entre features no diretório `web/src/modules/`
- Criar diagrama ou documento descrevendo o estado atual das fronteiras
- Mapear quais componentes/stores de uma feature são usados por outras

### 2. Estabelecimento de Regras de Fronteiras

Definir regras claras sobre como features podem se comunicar:
- Permitir comunicação via eventos customizados ou store de feature específico
- Definir quais APIs públicas cada feature deve expor (através de `index.ts`)
- Documentar contratos públicos de cada feature

### 3. Refatoração de `ResidentDetailView.vue`

- Substituir imports diretos por mecanismo baseado em eventos ou composição
- Considerar uso de Provide/Inject para passar dados de residente
- Manter todas as funcionalidades existentes (abas, carregamento, etc.)

### 4. Criação de Interfaces Públicas de Features

- Criar arquivo `web/src/modules/{feature}/index.ts` para cada feature com sua API pública
- Mover tipos/componentes que outras features podem usar para `index.ts`
- Documentar como outras features devem consumir a feature

### 5. Adição de Testes

- Criar testes que validem a comunicação entre features
- Documentar padrões de uso através de testes
- Garantir que cada feature possa ser testada isoladamente

## Critérios de Aceite

1. **Mapeamento de Dependências**:
   - [x] Documento descrevendo todas as dependências cruzadas atuais foi criado
   - [x] Padrões de comunicação entre features foram definidos e documentados

2. **Regras de Fronteiras Estabelecidas**:
   - [x] Cada feature possui um arquivo `index.ts` com sua API pública claramente definida
   - [x] Componentes/stores internos não são mais exportados de forma que permita uso direto por outras features
   - [x] Mecanismo de comunicação entre features foi implementado e testado

3. **Refatoração de `ResidentDetailView.vue`**:
   - [x] Não há mais imports diretos de outras features
   - [x] Comunicação entre tabs/seções usa padrões adequados (eventos, slots, ou composição)
   - [x] Funcionalidades existentes foram preservadas

4. **Qualidade do Código**:
   - [x] Testes existentes continuam passando (`npm run test`)
   - [x] Não há quebra de funcionalidade visível para o usuário
   - [x] Estrutura de pastas permanece organizada

5. **Documentação**:
   - [x] Cada feature documenta seus pontos de integração
   - [x] Padrões de comunicação estão documentados no AGENTS.md

## O que NÃO fazer

- Não criar acoplamento cíclico entre features ao refatorar
- Não duplicar lógica que pertence a uma feature em outra
- Não quebrar a experiência do usuário (tabs devem continuar funcionando normalmente)
- Não alterar a API backend
- Não usar mecanismo de eventos complexos que atrapalhem a leitura simples do código

## Entrega

Abra o trabalho como um único PR com o título `TASK-502: Feature boundaries and cross-dependencies cleanup`.

branch: feature/TASK-502-feature-boundaries