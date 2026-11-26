# TASK-607

## Contexto do Projeto

Última fase da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende de todas as anteriores: com TASK-601 a TASK-606 aplicadas, o app inteiro tem texto em catálogo.

Pressupostos já resolvidos (não refaça, não questione):

- Paridade de chaves pt-BR/en já é verificada por `src/i18n/__tests__/locales.test.ts` desde a TASK-601.
- `AGENTS.md` já tem a seção "Internationalization (web/, TASK-600)" com as regras.
- `api/` responde **português** em 6 mensagens de sucesso de foto (`'Foto atualizada com sucesso.'`, `'Foto removida com sucesso.'` em `ResidentPhotoController`, `EmployeePhotoController`, `UserPhotoController`) — violando a regra "English-only in `api/`" do `AGENTS.md`.

## Objetivo

Fechar a migração: consertar a conformidade do backend, fazer a varredura final de literais, documentar como **adicionar um idioma** e resolver (ou registrar como dívida) as falhas de teste pré-existentes.

## Escopo

1. **Backend (único ponto que pode tocar `api/`)**: as 6 mensagens de foto em português → inglês (`'Photo updated successfully.'`, `'Photo removed successfully.'`), mantendo a chave de tradução correspondente em `errors.api.*` no frontend. Rodar `docker compose exec api php artisan test` e `./vendor/bin/pint --test`.

2. **Guardrail de literais**: um teste que faz varredura em `src/**/*.vue` e `src/**/*.ts` e falha se encontrar string de texto visível fora dos catálogos, com allowlist curta e justificada (chaves de teste, `data-test`, classe CSS, URLs, `placeholder` de input nativo que não pode ser i18n por padrão do projeto). O teste precisa ser **acionável**: mensagem de falha mostrando arquivo:linha.

3. **Documentação de "adicionar um idioma"** em `AGENTS.md` e no README: criar `catalogs/<locale>/`, registrar em `SUPPORTED_LOCALES`, espelhar chaves — e o que **não** precisa mudar (o seletor do `AppTopbar` e os testes já são agnósticos).

4. **Dívida pré-existente**: as 9 falhas de `src/components/__tests__/MobileNav.test.ts` (os testes procuram um botão `aria-label="Abrir menu"` que não existe em `AppTopbar.vue`) existem desde antes da TASK-601. Decidir explicitamente: corrigir o teste ou corrigir o componente. Deixar a suíte verde **ou** registrar a dívida em `docs/tasks/` — não deixar ambiguidade.

5. **Verificação final**: `npm run test`, `npm run lint`, `npm run build` e a suíte do backend verdes; atualizar `docs/tasks/README.md` com o status das TASK-600 a TASK-607.

## Critérios de Aceite

- [ ] `api/` sem texto em português (6 mensagens de foto corrigidas) e suíte Pest + Pint verdes
- [ ] Teste de varredura de literais ativo, com allowlist justificada e mensagem de falha útil
- [ ] `npm run test` sem falhas (ou dívida registrada nominalmente)
- [ ] `npm run lint` e `npm run build` verdes
- [ ] Documentação de como adicionar um idioma, com o caminho de menos passos possível

## O que NÃO fazer nesta tarefa

- Não criar i18n no backend (nada de pacote de tradução, `Accept-Language` ou valor de enum traduzido)
- Não traduzir a documentação do repositório nem os comentários de código (AGENTS.md exige comentários em inglês no `api/`)
- Não mexer nas regras de validação do backend — só a mensagem de resposta
- Não mexer no layout/visual das telas
- Não reverter decisões das fases anteriores para "simplificar" o fechamento

## Entrega

PR com o título `TASK-607: fechamento da i18n (conformidade do backend, guardrails e documentação)`.

branch: `feat/i18n`