# TASK-002: Scaffold do projeto Vue 3 + Vite

## Contexto
Depende do `docker-compose.yml` existir (TASK-001), mas pode ser feito em paralelo
se a API ainda não estiver pronta — o frontend não precisa da API rodando para
este scaffold.

## Objetivo
Criar o projeto em `web/` com Vue 3, Vite, TypeScript, Vue Router, Pinia e
ESLint/Prettier configurados.

## Escopo
- `npm create vite@latest web -- --template vue-ts`
- Instalar e configurar: `vue-router`, `pinia`, `eslint`, `prettier`
- Estrutura de pastas conforme `docs/ARCHITECTURE.md`:
  `src/modules/`, `src/shared/components`, `src/shared/composables`,
  `src/shared/stores`, `src/router/`
- Rota inicial `/` renderizando uma tela "Repouso Care" simples
- `src/shared/http.ts`: client HTTP (axios ou fetch wrapper) apontando para
  `VITE_API_URL` (variável de ambiente)

## Critérios de aceite
- `npm run dev` sobe o projeto sem erro
- `npm run build` gera build de produção sem erro
- `npm run lint` passa sem warnings

## Não fazer
- Não implementar tela de login ainda (TASK-006)
- Não criar nenhum módulo de negócio (residentes, medicamentos etc.)
