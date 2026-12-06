# TASK-771 — Teste instável do roteador: volta à tela anterior após o login

**Status:** Implementada, para review. Decisão: opção A (06/12/2026).\
**Branch:** `test/TASK-771-flaky-router-login-redirect`\
**Referências:** `web/src/router/__tests__/router.test.ts` (`loginFrom` e o teste "volta à tela anterior após o login, com os filtros"), `web/src/router/index.ts` (rota `resident-evolution-report`), `web/src/modules/reports/views/ResidentEvolutionReportView.vue`.

## Problema

O teste "volta à tela anterior após o login, com os filtros" às vezes falha na suíte completa do Vitest (`npm run test`).

Em 05/12/2026, durante a TASK-763, ele falhou 2 vezes em 11 rodadas da suíte completa (cerca de 2.420 testes). Sozinho, ou junto com `src/router`, `src/modules/reports` e `src/modules/home`, passou em todas as rodadas. A mensagem de erro das rodadas que falharam não foi guardada.

Um teste que falha ao acaso faz a CI parecer quebrada sem motivo e ensina a ignorar falhas de verdade.

## Causa provável (a confirmar)

- O teste faz login com `redirect=/reports/resident-evolution?resident_id=3`. Em seguida, o helper `loginFrom` espera com `vi.waitFor` que a rota saia de `login`. O tempo padrão do `vi.waitFor` é de 1 segundo.
- A rota `resident-evolution-report` carrega a tela de verdade por `import()` dinâmico. Essa tela importa quatro gráficos e vários componentes. O arquivo de teste substitui por `vi.mock` outras telas carregadas assim (funcionários, medicamentos, nutrição, evoluções), mas não esta.
- Com a máquina ocupada pela suíte inteira, carregar a tela pode passar de 1 segundo. A navegação ainda não terminou, a rota continua `login` e o `vi.waitFor` desiste.
- As duas falhas aconteceram em rodadas pesadas. Uma delas foi logo depois de gerar as capturas do guia, com a API descartável e o servidor de desenvolvimento rodando.

## Primeiro passo: confirmar

1. Rodar a suíte completa várias vezes e guardar a saída de cada falha, para ler a mensagem.
2. Confirmar que a falha é o tempo esgotado do `vi.waitFor`, com a rota ainda em `login`.
3. Se a causa for outra, voltar a esta task antes de mudar o teste.

## Decisão (06/12/2026): opção A

| Opção | O que faz |
|---|---|
| **A (recomendada, revista no review de 06/12/2026)** | Duas mudanças juntas. **1.** Substituir `ResidentEvolutionReportView.vue` por um componente vazio com `vi.mock`, como o arquivo já faz com as outras telas. **2.** Em `loginFrom`, trocar o `vi.waitFor` por uma espera pelo fim da navegação de verdade (`router.afterEach`), registrada antes de enviar o formulário. Assim não há limite de 1 segundo: se a navegação nunca terminar, quem encerra é o limite geral do teste do Vitest. |
| **B** | Só o mock da tela, mantendo o `vi.waitFor`. Reduz a carga, mas o limite de 1 segundo continua. |
| **C** | Aumentar o tempo do `vi.waitFor` em `loginFrom`. A tela de verdade continua sendo carregada; fica mais raro, mas ainda depende da máquina. |

O review apontou que a opção A original, só com o mock, mantinha a espera de 1 segundo. Por isso ela passou a ser a B, e a A junta o mock e a espera pela navegação.

## Escopo

- Só `web/src/router/__tests__/router.test.ts`, conforme a opção escolhida.
- Os testes que usam `loginFrom` continuam conferindo a rota final, inclusive o filtro `resident_id=3`.
- Conferir se outro teste do mesmo arquivo navega para uma tela pesada que não foi substituída e tratar do mesmo jeito.

## Fora do escopo

- Mudar o roteador, a tela do relatório ou a configuração do Vitest.
- Procurar outros testes instáveis fora deste arquivo.

## Implementação (06/12/2026)

- **Causa confirmada:**
  - Com a máquina livre, 12 rodadas da suíte completa passaram.
  - Com carga (duas suítes completas e a do roteador ao mesmo tempo), a falha apareceu já na primeira rodada: `AssertionError: expected 'login' not to be 'login'`, no `vi.waitFor` de `loginFrom`.
  - O limite de 1 segundo esgotou antes do fim da navegação.
- **Correção, em `router.test.ts`:**
  - `ResidentEvolutionReportView.vue` foi substituída por um componente vazio com `vi.mock`.
  - `loginFrom` espera o fim da navegação que sai do login com `router.afterEach`, registrado antes de enviar o formulário. Não há mais o limite de 1 segundo.
  - Os três testes que usam `loginFrom` continuam conferindo a rota final, inclusive `resident_id=3`.
- **Outras telas:** só esse teste usava `loginFrom` com uma tela carregada sob demanda. Os outros dois terminam no `/dashboard`, importado direto. Os demais testes do arquivo usam `await router.push`, que já espera a navegação inteira.
- **Verificação:** com a mesma carga, 5 rodadas passaram, com 10 suítes completas e 5 do roteador.

## Critérios de aceite

- [x] A causa foi confirmada pela mensagem de erro, ou a task foi revista.
- [x] O teste continua conferindo que o login volta a `/reports/resident-evolution?resident_id=3`.
- [x] Com a opção A, `loginFrom` não depende de um limite curto de tempo: espera o fim da navegação, registrado antes do envio.
- [x] Como verificação complementar, a suíte completa passa em 10 rodadas seguidas.
- [x] Vitest, lint e build passam.
