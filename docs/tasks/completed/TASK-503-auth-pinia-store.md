# TASK-503 — Conversão do Auth Store para Padrão Pinia

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Backend**: Laravel 13 (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions) em `api/`
  - Testes: Pest via `docker compose exec api php artisan test`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
  - Testes: Vitest via `npm run test`
  - Padrão: Composition API com `<script setup lang="ts">`

## Motivação e Problema

O store de autenticação (`web/src/shared/stores/auth.ts`) utiliza um padrão de singleton reativo em vez de usar o `defineStore` do Pinia. Isso cria inconsistência com o resto da aplicação (onde todos os outros stores usam Pinia) e dificulta o teste, a extensão e a manutenção do estado de autenticação.

Padrão atual problemático:
- `auth.ts` usa `reactive()` manual e exporta funções helper diretamente
- Não segue o padrão Pinia (useStore pattern)
- Outros stores usam `defineStore` e funcionam de forma diferente
- Testes de autenticação não seguem o mesmo padrão dos testes de outros módulos
- Dificulta implementação futura de persistência de estado, plugins do Pinia, ou devtools

## Escopo da Tarefa

### 1. Frontend (`web/`)

#### A. Refatoração do Auth Store
- Substituir o padrão singleton reativo em `web/src/shared/stores/auth.ts` por `defineStore` do Pinia
- Manter toda a funcionalidade existente (login, logout, fetchMe, hydrate, setUser)
- Preservar o idempotente mecanismo de hydration
- Manter compatibilidade com o router guard existente

#### B. Atualização de Impostos
- Atualizar todos os imports de `useAuthStore` para funcionarem corretamente com o novo padrão Pinia
- O store deve ser acessível via `useAuthStore()` em qualquer parte da aplicação

#### C. Atualização do Main.ts
- Remover a lógica de inicialização manual do auth store do `main.ts`
- Deixar o hydration ser tratado exclusivamente pelo router guard
- O `main.ts` deve apenas montar o app e o store já estará disponível

#### D. Testes
- Atualizar testes existentes para seguirem o padrão Pinia
- Testar a função `hydrate()` continua idempotente
- Garantir que o router guard funcione corretamente com o novo store
- Garantir que `npm run test` passe 100%

## Critérios de Aceite

1. **Store Padrão Pinia**:
   - [x] `web/src/shared/stores/auth.ts` usa `defineStore("auth", ...)`
   - [x] Todas as funções (login, logout, fetchMe, hydrate, setUser) estão contidas no store
   - [x] O store é acessível via `useAuthStore()` em qualquer componente ou composable

2. **Compatibilidade**:
   - [x] Router guard continua funcionando sem alterações
   - [x] `usePermission` composable funciona sem alterações
   - [x] `App.vue` funciona sem alterações
   - [x] HTTP interceptor 401 continua funcionando

3. **Função Hydrate Preservada**:
   - [x] `hydrate()` continua idempotente (mesma Promise para múltiplas chamadas)
   - [x] Hydration funciona com token existente ou sem token
   - [x] Race conditions são evitadas

4. **Main.ts Simplificado**:
   - [x] Inicialização do auth store removida do `main.ts`
   - [x] Montagem do app permanece funcional

5. **Testes**:
   - [x] Testes do auth store atualizados para padrão Pinia
   - [x] `npm run test` passa 100%
   - [x] Testes do router guard continuam passando

## O que NÃO fazer

- Não alterar a lógica de autenticação (login, logout, fetchMe)
- Não mudar o comportamento do router guard
- Não remover o mecanismo de hydration idempotente
- Não alterar o localStorage ou o HTTP interceptor
- Não quebrar testes existentes

## Entrega

Abra o trabalho como um único PR com o título `TASK-503: Convert auth store to Pinia`.

branch: feature/TASK-503-auth-pinia-store