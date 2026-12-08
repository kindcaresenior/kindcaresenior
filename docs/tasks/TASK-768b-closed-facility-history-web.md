# TASK-768b — Web: seletor de instituição no relatório de Evoluções de Enfermagem

**Status:** Implementada na branch, aguardando revisão. Depende da [TASK-768a](completed/TASK-768a-closed-facility-history-api.md).\
**Branch:** `feature/TASK-768b-closed-facility-history-web`\
**Tarefa-mãe:** [TASK-768](TASK-768-deleted-facility-history-report.md), com as decisões de 07/12/2026.\
**Referências:** a tela do relatório de Evoluções de Enfermagem em `web/src/modules/reports/`, o store e o serviço que ela usa, `web/src/modules/help/guide/areas/team.messages.ts` (dica de "Cadastrar e editar instituições"), o guia de uso (`/documentacao`), `docs/modules/reports.md`.

## O que a API da 768a oferece

- `GET /api/reports/nursing-evolutions/facilities`: as unidades que a pessoa pode consultar, cada uma com `id`, `name`, `closed`, `closed_at` e `is_own`.
- `GET /api/reports/nursing-evolutions/residents?facility_id=&search=`: busca de residentes da unidade selecionada.
- Consulta e CSV aceitam `facility_id`. A resposta da consulta traz `data.facility` (`id`, `name`, `closed`).
- Sem unidade vinculada e sem `facility_id`: 422 no campo `facility_id`. Unidade não permitida: 403.

## Escopo

### 1. Seletor de instituição

- Carregar a lista de unidades ao abrir a tela.
- **Quando aparece:** se a lista tiver mais de uma unidade, ou se a pessoa não tiver unidade vinculada. Com uma unidade só, que é a própria, a tela fica como hoje, sem seletor.
- Unidades fechadas com o rótulo **Fechada**.
- **Seleção inicial:** a própria unidade (`is_own`), se estiver na lista. Pessoa sem unidade: nenhuma seleção.
- **Até haver uma seleção válida:** não consultar, não buscar residentes e manter a exportação desabilitada, com um texto pedindo a escolha.
- A seleção vai na URL (`facility_id`), como os outros filtros do relatório, e sobrevive ao recarregar a página.

### 2. Troca de unidade

- Trocar de unidade limpa o residente selecionado, recarrega as opções de residente e volta à primeira página.
- Uma resposta atrasada da unidade anterior (consulta ou busca de residentes) não pode aparecer na nova. Descartar respostas que não correspondem à seleção atual.

### 3. Busca de residentes

- O filtro de residente passa a usar a busca do relatório (`/api/reports/nursing-evolutions/residents`), com o `facility_id` selecionado. Deixa de usar `GET /api/residents`.

### 4. Cabeçalho, ações e estados

- Mostrar o nome da unidade e o período no relatório, com **Fechada** quando for o caso.
- Em consulta a **outra** unidade, esconder **Nova evolução** e o link para a ficha do residente. Na própria unidade, continuam como hoje.
- Unidade autorizada sem registros: o estado vazio atual.
- Consulta recusada (403): a mensagem de acesso, traduzida (`errors.api.unauthorized`).
- 422 em `facility_id`: tratar como "escolha uma instituição", sem mostrar o erro cru.
- A exportação CSV envia o `facility_id` selecionado.

### 5. Textos e documentação

- Todos os textos novos em `messages.ts` do módulo, em pt-BR e en (o teste de paridade de chaves precisa passar).
- **Guia de uso (`/documentacao`):** explicar a consulta de unidades fechadas, quem pode usar e onde fica o seletor.
- **Dica de "Cadastrar e editar instituições" (`help/guide/areas/team.messages.ts`):** hoje diz que "o aplicativo ainda não tem uma tela para consultá-los". Passar a apontar para o relatório de Evoluções de Enfermagem.
- `docs/modules/reports.md`: a parte da tela.

## Testes (Vitest)

- O seletor aparece com mais de uma unidade e para quem não tem unidade; não aparece com só a própria.
- Seleção inicial: a própria unidade; sem unidade, nenhuma, e nada é consultado nem buscado, com a exportação desabilitada.
- O rótulo **Fechada** aparece só nas unidades fechadas.
- Trocar de unidade limpa o residente, volta à página 1 e descarta a resposta atrasada da unidade anterior.
- A busca de residentes e o CSV enviam o `facility_id` selecionado.
- Em outra unidade, **Nova evolução** e o link da ficha somem; na própria, continuam.
- 403 mostra a mensagem de acesso traduzida.

## Fora do escopo

- Mudanças na API (TASK-768a).
- Seletor em outros relatórios.
- Tela para conceder a permissão.

## Critérios de aceite

- [x] Admin com a permissão escolhe uma unidade fechada, vê as evoluções do período e exporta o CSV.
- [x] Sem a permissão, as unidades fechadas não aparecem, e a tela da própria unidade fica igual a hoje.
- [x] Admin sem unidade vinculada vê o seletor vazio e só consulta depois de escolher.
- [x] Trocar de unidade nunca mostra dados da anterior.
- [x] Em outra unidade, não há ação de escrita nem link para a ficha.
- [x] Guia, dica da equipe, `docs/modules/reports.md` e textos em pt-BR e en refletem a regra.
- [x] Vitest, lint e build passam. Tela conferida a 360 e 1280 px.

## Implementação

- `api.ts`: `facility_id` em `NursingEvolutionFilters`, `facility` na resposta da consulta, tipo `NursingEvolutionFacilityOption` e as chamadas `fetchNursingEvolutionFacilities` e `fetchNursingEvolutionResidents` (`facility_id` e `search`).
- `NursingEvolutionReportView.vue`: carrega a lista de unidades antes de consultar. O seletor "Instituição" aparece com mais de uma opção ou sem a própria (`is_own`); fechadas como "Nome (Fechada)". Seleção inicial: o `facility_id` da URL, se estiver na lista, senão a própria; um ID fora da lista sai da URL. Sem seleção, nada é consultado nem buscado, a exportação fica desativada, a busca e o residente ficam desativados e a tela pede a escolha; filtros mudados antes da escolha esperam por ela.
- Troca de unidade (`selectFacility`): grava `facility_id` na URL com `router.replace`, limpa o relatório na tela, o residente, a busca e as opções, volta à página 1 e invalida as respostas pendentes (versão da consulta e da busca; a busca confere também a unidade). A chave de filtros inclui `facility_id`.
- Busca de residentes por `GET /api/reports/nursing-evolutions/residents` com o `facility_id` selecionado; sai o "Carregar mais", porque a API devolve até 20 por busca sem paginação (a chave `reports.evolution.more` foi removida).
- Consulta e CSV enviam sempre o `facility_id` selecionado, inclusive o da própria unidade.
- Acima dos indicadores, o nome de `data.facility`, a etiqueta "Fechada" quando for o caso e o período. Em outra unidade, "Nova evolução" some e `NursingEvolutionRow` recebe `hide-resident-link` (prop nova) para esconder "Ver ficha do residente".
- 403 (consulta, CSV ou lista de unidades) mostra `errors.api.unauthorized`; 422 em `facility_id` volta ao pedido de escolha, sem mensagem da API. Falha ao carregar a lista mostra um aviso com "Tentar novamente".
- Textos novos em `reports/messages.ts` (pt-BR e en). Guia: tópico novo "Consultar as evoluções de uma instituição fechada" em Relatórios (`roles: ["admin"]`). A dica de "Cadastrar e editar instituições" aponta para o relatório. `docs/modules/reports.md` ganhou a parte da tela na seção 7.
- Testes: `NursingEvolutionReportView.test.ts` passou a montar com um router em memória e a separar as respostas de lista de unidades, busca de residentes e consulta; os testes antigos foram ajustados (`facility_id` na consulta e no CSV, busca de residentes no lugar do "Carregar mais") e foi criado o bloco "facility selection".

### Ajustes da revisão

- **422 sem saída:** o seletor também aparece quando não há unidade escolhida. Antes, com só a própria unidade na lista, um 422 em `facility_id` mostrava "Escolha uma instituição" sem seletor.
- **Erro de CSV da unidade anterior:** a exportação ganhou contador de versão, que a troca de unidade invalida. Um erro de uma exportação pendente da unidade anterior não aparece mais na nova.
- **Unidade própria fechada:** "Nova evolução" e o link da ficha só aparecem na própria unidade **em operação**. Um vínculo residual com uma unidade fechada (`is_own` e `closed`) fica só para leitura.
- Um teste para cada ajuste; os três falham sem a correção.

## Resultado da validação

- Vitest: 156 arquivos e 2.437 testes passaram (`npm run test`), inclusive a paridade de chaves e os testes do guia.
- Lint (`npm run lint`) sem erros e build (`npm run build`, com `vue-tsc`) concluído.
- Tela conferida no Chromium do Playwright, com a API simulada (a stack Docker não estava no ar), a 360 e a 1280 px: própria unidade com seletor, unidade fechada e admin sem unidade. Sem rolagem horizontal. O E2E não foi executado.

