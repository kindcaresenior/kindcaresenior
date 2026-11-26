# TASK-723c — Registro de peso (frontend): card na ficha e formulário

**Status:** Concluída\
**Branch:** `feature/TASK-723c-weight-web`\
**Referências:** [TASK-723a](TASK-723a-weight-api.md), [TASK-721 — Sinais vitais no frontend](TASK-721-vital-signs-web.md) (padrão do card na visão geral).

## Objetivo

Mostrar o peso atual na visão geral da ficha do residente e permitir registrar uma nova pesagem.

## Estrutura

- Módulo `web/src/modules/anthropometry/` com `api.ts`, `store.ts`, `messages.ts` (pt-BR e en) e `components/`, no mesmo formato de `modules/vital-signs/`.
- Card em `modules/residentes/views/sections/OverviewSection.vue`, ao lado do card de sinais vitais.
- **Fuso:** vem de `meta.timezone` do `latest` (TASK-723a), inclusive sem pesagens. Não usar `/settings`, que é só do admin.

## Card "Peso"

- Com registro:
  - "57,5 kg", com a marcação "estimado" quando `is_estimated`;
  - "IMC 22,4 · 162 cm";
  - "Medido em 20/11/2026 por Ana Souza", com a data no fuso do sistema;
  - variação em relação ao anterior: "−0,6 kg desde 21/10", ou nada sem anterior.
- Sem registro: "Nenhum peso registrado".
- Botão "Registrar peso" para `admin`, `nurse` e `caregiver`. O link "Ver histórico" entra na TASK-723d.
- Estados de carregamento e erro, como o card de sinais vitais.

## Formulário (modal ou painel)

- Data e hora, padrão "agora" no fuso do sistema.
- Peso (kg) e altura (cm). A altura vem preenchida com a do registro atual.
- Opção "Peso estimado (sem balança)".
- Observação opcional.
- Prévia do IMC enquanto digita, só para exibir. O valor salvo é o da API.
- **Aviso contra erro de digitação:** se o peso diferir mais de 10% do atual, mostrar antes de salvar "Diferença de 18,0 kg em relação ao último registro (20/11). Confira o valor." O aviso pede confirmação, mas não bloqueia.
- Erros de validação da API traduzidos com `extractApiErrorLocalized`.
- Ao salvar, o card atualiza sem recarregar a ficha.

## Regras do projeto

- Nenhum texto literal no `.vue`. Chaves em pt-BR e en (teste de paridade).
- Datas e números com `d()` e `n()`.
- Alvos de toque de 44 px e layout que funcione no celular.

## Testes (Vitest)

- Card com registro, sem registro, estimado, com e sem variação.
- Botão visível por papel.
- Formulário: altura preenchida, prévia do IMC, aviso acima de 10% com confirmação, erro 422 exibido, card atualizado depois de salvar.

## Critérios de aceite

- [x] O card mostra o peso atual, o IMC, a data, o autor e a variação.
- [x] O registro funciona no desktop e no celular.
- [x] `npm run test`, `npm run lint` e `npm run build` passam.

## Validação

- 1.661 testes passaram. Lint e build aprovados.
- Fluxo verificado no Chromium em 360 px e 1280 px com respostas da API simuladas.

## Fora do escopo

- Histórico, marcação de erro e correção (TASK-723d).
- Gráfico de peso (TASK-724e).
