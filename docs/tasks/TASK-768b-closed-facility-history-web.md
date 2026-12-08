# TASK-768b — Web: seletor de instituição no relatório de Evoluções de Enfermagem

**Status:** Planejada, para review. Depende da [TASK-768a](completed/TASK-768a-closed-facility-history-api.md).\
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

- [ ] Admin com a permissão escolhe uma unidade fechada, vê as evoluções do período e exporta o CSV.
- [ ] Sem a permissão, as unidades fechadas não aparecem, e a tela da própria unidade fica igual a hoje.
- [ ] Admin sem unidade vinculada vê o seletor vazio e só consulta depois de escolher.
- [ ] Trocar de unidade nunca mostra dados da anterior.
- [ ] Em outra unidade, não há ação de escrita nem link para a ficha.
- [ ] Guia, dica da equipe, `docs/modules/reports.md` e textos em pt-BR e en refletem a regra.
- [ ] Vitest, lint e build passam. Tela conferida a 360 e 1280 px.
