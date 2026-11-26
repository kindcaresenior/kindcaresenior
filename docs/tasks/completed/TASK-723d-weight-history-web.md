# TASK-723d — Registro de peso (frontend): histórico, marcação de erro e correção

**Status:** Concluída\
**Branch:** `feature/TASK-723d-weight-history-web`\
**Referências:** [TASK-723b](TASK-723b-weight-invalidation-api.md), [TASK-723c](TASK-723c-weight-web.md).

## Objetivo

Abrir o histórico de pesagens a partir do card "Peso" e permitir à enfermagem marcar um registro como erro ou corrigi-lo.

## Histórico

- Aberto pelo link "Ver histórico" do card. Usar modal ou painel lateral, com o mesmo padrão da ficha.
- Lista paginada com `include_invalid=true`, mais recente primeiro: data e hora, peso (com "estimado"), IMC, altura e quem registrou.
- Registros marcados aparecem riscados, com "Marcado como erro por Ana em 21/11: <motivo>".
- Um registro que corrige outro mostra "Corrige o registro de 20/11 (75,0 kg)", com os dados de `replaces`. Um registro marcado e corrigido mostra "Corrigido pelo registro de 20/11", com `replaced_by`. Não depende de o outro registro estar na mesma página.

## Ações (só `nurse`/`head_nurse` e `admin`)

- **Marcar como erro:** pede o motivo (obrigatório, mínimo de 5 caracteres). A confirmação explica: "O registro não será apagado. Ele deixa de contar no peso atual e nos relatórios."
- **Corrigir:** abre o formulário da TASK-723c preenchido com os valores do registro e pede o motivo. Envia a marcação com `replacement` numa única chamada.
- As ações não aparecem em registros já marcados.
- Depois de qualquer ação, o card e o histórico atualizam.

## Testes (Vitest)

- Lista com registro válido, marcado e de correção.
- Ações visíveis só para os papéis permitidos e só em registros válidos.
- Motivo obrigatório; envio com e sem `replacement`; erro 422 exibido.
- Card atualizado depois de marcar o registro atual.

## Critérios de aceite

- [x] O histórico mostra todos os registros, com os marcados identificados e o motivo.
- [x] A enfermagem marca e corrige sem apagar nada, e o card reflete a mudança.
- [x] `npm run test`, `npm run lint` e `npm run build` passam.

## Validação

- 1.671 testes passaram. Lint e build aprovados.
- Abertura do histórico, correção e marcação conferidas no Chromium em 360 px e 1280 px com respostas simuladas da API.

## Fora do escopo

- Gráfico e relatório (TASK-724).
