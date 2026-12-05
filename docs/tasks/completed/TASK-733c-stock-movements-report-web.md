# TASK-733c — Web: tela do relatório de movimentações de estoque

**Status:** Concluída (mergeada na `develop`, `c26c61c`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-733c-stock-movements-report-web`\
**Depende de:** [TASK-733b](TASK-733b-stock-movements-report-api.md) mergeada na `develop`.\
**Referências:** `web/src/modules/reports/` (`ReportsHubView.vue`, `StockReportView.vue`, `NursingEvolutionReportView.vue` como modelo de lista paginada com exportação, `api.ts`, `store.ts`, `messages.ts`, `constants.ts`), `web/src/router/index.ts`, `docs/modules/reports.md` (seção 7, padrões do frontend), [TASK-722b](TASK-722b-nursing-evolution-report-web.md).

## Contexto

A TASK-733b expõe o histórico de movimentações de estoque. Esta task cria a tela em `/reports`, ao lado do relatório de estoque atual.

## Escopo

### Rota e hub

- Rota `/reports/stock-movements`, `name: "reports-stock-movements"`, `meta: { requiresAuth: true, roles: ["admin", "nurse"] }`, igual ao relatório de estoque e à `ReportPolicy`.
- Card no hub de relatórios, ao lado de "Estoque", visível só para esses papéis.
- No relatório de estoque atual, um link para o histórico de movimentações.

### Tela

- **Início do histórico:** mostrar a data de `history_started_at` ("Histórico registrado a partir de …"), com a explicação de que movimentações anteriores não foram registradas. O marco é o primeiro movimento da instituição e não depende dos filtros (TASK-733b). Quando `history_started_at` é `null` (instituição sem nenhum movimento), a linha do marco diz que ainda não há movimentações registradas.
- **Estado vazio:** decidido **só pela ausência de resultados do filtro** (`rows` vazio na primeira página e `pagination.total` 0), nunca por `history_started_at`. Mostrar "Nenhuma movimentação no período e nos filtros escolhidos", mantendo o marco do histórico visível. Assim uma instituição criada depois do deploy, que não tem saldo inicial mas já tem entradas, vê o histórico normalmente.
- **Filtros:** período (padrão: o mês atual até hoje), medicamento e tipo (vários). O filtro vai para a query string, como nos outros relatórios, e volta para a página 1 ao mudar.
  - Na query string e na chamada à API: `from`, `to`, `medication_id`, `type[]` (um parâmetro por tipo) e `page`, no formato definido na TASK-733b.
  - O seletor de medicamento busca em `GET /api/reports/stock-movements/medications?search=…`, ou seja, no próprio histórico, e não no catálogo. Assim encontra também medicamentos que já saíram do catálogo.
  - Ao abrir uma URL com `medication_id`, a tela resolve o rótulo com `GET /api/reports/stock-movements/medications?ids[]=<id>`, porque o medicamento pode não estar entre as 50 opções da busca. Se o ID não vier na resposta (sem movimento na instituição), o filtro é removido da URL e a tela carrega sem ele.
- **Resumo:** `summary.entries` (total recebido por medicamento e unidade) e `summary.deductions` (total baixado, com a quantidade não coberta), como a TASK-733b devolve. Deixar claro que o resumo vale para todo o filtro, não só para a página.
- **Lista:** data e hora, tipo, medicamento, variação com sinal e unidade, saldo antes e depois, lote, validade e armário (nas entradas), residente (nas baixas) e autor. Paginação do servidor.
  - O saldo inicial aparece com rótulo próprio e um destaque discreto. A troca de unidade mostra a unidade anterior e a nova.
  - Baixa que não cobriu a dose mostra a quantidade pedida e a descontada.
  - Os nomes de medicamento, dosagem, armário, residente e autor são sempre os que o relatório devolve, ou seja, os gravados no movimento. A tela não busca nomes no catálogo nem em outros stores, então um cadastro renomeado ou excluído depois continua aparecendo com o valor original.
  - O saldo inicial não tem autor: mostrar "Sistema" (texto do catálogo), não um campo vazio.
- **Exportação:** botão de CSV com os mesmos filtros, pelo fluxo de download que os relatórios já usam. O arquivo é o que a API gera, com os nomes gravados nos movimentos.
- **Aviso:** texto curto de que o relatório é operacional e não substitui a escrituração oficial de medicamentos controlados.
- Estados de carregando, vazio e erro, como nos outros relatórios. Erros 403 e 422 traduzidos, nunca exibidos crus.

### i18n e formatação

- Textos em `web/src/modules/reports/messages.ts`, em pt-BR e en. Os rótulos dos tipos usam o valor da API como chave (`reports.stockMovements.types.entry` etc.).
- Datas e números com `d()`/`n()`, nunca com locale fixo. As quantidades chegam como string decimal com ponto (`"-2.00"`): converter para número só na hora de formatar, mantendo o sinal de `quantity_change`. As unidades usam as chaves de unidade de estoque que já existem, com queda para o valor cru quando a unidade não tem chave.
- Os tipos do contrato (linha, resumo, paginação e opções) ficam em `web/src/modules/reports/api.ts`, espelhando a TASK-733b.
- Usar só os tokens do `@theme` de `web/src/style.css`.

## Testes (Vitest)

- Rota: admin e nurse acessam; os outros papéis não veem o card nem entram na rota.
- Carrega com o mês atual, e os filtros vão para a query string (`type[]` repetido) e voltam para a página 1.
- Marco do histórico: mostra a data; com `history_started_at` `null`, mostra que ainda não há movimentações.
- Estado vazio: aparece com `rows` vazio e `total` 0, mesmo com `history_started_at` preenchido; **não** aparece quando há linhas e `history_started_at` é de uma instituição sem saldo inicial (primeira entrada).
- URL com `medication_id`: chama as opções com `ids[]`, mostra o rótulo mesmo fora das 50 primeiras opções e, com ID não resolvido, remove o filtro.
- Quantidades: string `"-2.00"` exibida com sinal e formatada pelo locale.
- Resumo por medicamento e unidade, com duas unidades do mesmo medicamento em linhas separadas.
- Lista: saldo inicial identificado (com "Sistema" como autor), troca de unidade e baixa não coberta.
- Valores originais: com uma resposta em que os nomes do movimento diferem dos do catálogo carregado (usuário, medicamento e armário renomeados), a lista mostra os nomes do movimento.
- Seletor de medicamento: chama o endpoint de opções do histórico com o texto digitado, mostra um medicamento que não está no catálogo e filtra por ele.
- Paginação chama a API com a página certa.
- Exportação usa os mesmos filtros.
- Erros 403 e 422 traduzidos.
- Paridade de chaves pt-BR/en.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Admin e nurse acessam o histórico pelo hub de relatórios e pelo relatório de estoque.
- [ ] A tela mostra desde quando há histórico, e o estado vazio depende só dos resultados do filtro, nunca esconde movimentos de uma instituição sem saldo inicial.
- [ ] Uma URL com `medication_id` reabre o relatório com o medicamento filtrado e identificado.
- [ ] Os filtros, o resumo e a exportação respondem quanto entrou de cada medicamento no período.
- [ ] O saldo inicial, a troca de unidade e a baixa não coberta são identificáveis.
- [ ] Com usuário, medicamento e armário renomeados depois de uma entrada, a tela e o CSV continuam mostrando os valores originais.
- [ ] O filtro de medicamento encontra entradas de medicamentos que já saíram do catálogo.
- [ ] O aviso sobre controlados aparece na tela.
- [ ] Deploy na Hostinger com `deploy/web/deploy.sh`, depois do deploy da TASK-733b.

## Fora do escopo

- Histórico na tela do medicamento.
- Gráficos.
- Livro de controlados no formato oficial e saldo por lote.
