# TASK-763 — Ajustes em Ocupação, Estoque, Histórico e tela inicial

**Status:** Concluída (na `develop`, `21bd622`).\
**Branch:** `fix/TASK-763-reports-history-fixes`\
**Depende de:** nada pendente. Encontrada ao conferir o guia ([TASK-755c](../TASK-755c-guide-content.md)).\
**Referências:** `web/src/modules/reports/` (`messages.ts`, `views/StockReportView.vue`), `web/src/modules/home/views/` (`HistoryView.vue`, `Home.vue`), `web/src/router/index.ts`, `api/app/Policies/AuditLogPolicy.php`.

## 1. Ocupação diz que não há capacidade de leitos

O subtítulo diz "Não há taxa de ocupação: o modelo não guarda capacidade de leitos". O cadastro da unidade tem "Capacidade total de leitos", e a API já calcula a taxa de ocupação no resumo das unidades.

- Trocar o subtítulo, nos dois idiomas, por um que só descreva o relatório: "Residentes da instituição hoje, com admissões e altas do período."
- Mostrar a taxa de ocupação neste relatório é função nova e fica fora desta task.

## 2. Estoque tem um filtro de período que não filtra

O relatório de Estoque mostra "De", "Até" e os atalhos de dias, mas é uma foto do momento: a API usa as datas só para validar e dar nome ao CSV. A tela fica com dois botões "Aplicar", e um deles não muda nada.

- Tirar o filtro de período da tela. A API não muda.
- Manter a data de geração e trocar "Foto do momento — não depende do período" por "Foto do momento", nos dois idiomas.
- O guia deixa de explicar qual "Aplicar" usar.

## 3. Seta de voltar do Histórico com nome errado

O leitor de tela anuncia a seta do topo como "Página anterior", o mesmo nome do botão da paginação, mas ela leva à página inicial.

- Dar a ela um nome próprio: "Voltar para a página inicial".

## 4. Histórico abre para qualquer papel

A rota `/dashboard/history` não tem `meta.roles`, e a API só entrega os dados a `admin`, `nurse` e `caregiver`. Os outros papéis não têm link para ela, mas, pelo endereço, veem uma tela de erro.

- Usar `HISTORY_ROLES` em `meta.roles`, como nas outras telas. Quem não pode abrir é tratado pela regra atual do roteador.
- O tópico do guia passa a usar os papéis da rota e deixa de repetir a lista.

## 5. Cuidador vê "Novo Registro" na tela inicial

O botão leva ao cadastro de residente, que a rota e a API só liberam para `admin` e `nurse`. Ele aparece também para o cuidador.

- Mostrar o botão só para quem abre a rota `resident-new`, com o `canAccess` que a tela já usa.

## Implementação (05/12/2026)

- **Ocupação:** subtítulo novo nos dois idiomas. A captura `reports/occupancy` foi regenerada.
- **Estoque:** a tela não mostra mais o filtro de período, e o store continua enviando o período padrão. A data de geração diz "Foto do momento". No guia, o passo da busca deixou de explicar qual "Aplicar" usar.
- **Histórico:** a seta do topo se chama "Voltar para a página inicial", e o botão da paginação continua "Página anterior". A rota usa `HISTORY_ROLES` em `meta.roles`. O tópico do guia passou a ler os papéis da rota.
- **Tela inicial:** "Novo Registro" aparece só para quem abre a rota `resident-new` (`canAccess`).
- **Testes:** Ocupação, Estoque, Histórico, tela inicial e roteador, com os papéis que abrem e os que não abrem o Histórico. Os 8 testes novos falham com o código anterior.

### Ajustes do review (05/12/2026)

- **Nome do CSV de Estoque:** o store calculava as datas uma vez só. Com a sessão aberta de um dia para o outro, o CSV trazia o estoque atual com a data anterior no nome, e sem o filtro a pessoa não conseguia corrigir. Agora o Estoque usa as datas de hoje em cada carga e exportação e mantém busca, validade, mínimo e controlados.
  - Decisão (opção A): as datas continuam sendo enviadas, calculadas no navegador. O review sugeria omiti-las, mas o padrão da API usa o dia em UTC. Em São Paulo, depois das 21h, o nome sairia com a data de amanhã. A API não muda.
  - Teste em `useReportsStore.test.ts`, que falha sem a correção.
  - Segundo review: as datas recalculadas vão só nos parâmetros da requisição, e os filtros da tela ficam como estão. Antes, trocar `stock.filters` antes do download fazia a tela voltar à página 1. Há um teste para a exportação a partir da página 2.
- **`docs/modules/reports.md`:** deixou de dizer que o modelo não guarda capacidade de leitos. Agora diz que o relatório não exibe a taxa, que a capacidade existe no cadastro e que a taxa aparece no resumo das unidades.

## Critérios de aceite e testes

- [x] Ocupação não fala mais da falta de capacidade de leitos.
- [x] Estoque não mostra filtro de período; busca, filtros e CSV continuam funcionando.
- [x] A seta do topo e o botão da paginação do Histórico têm nomes acessíveis diferentes.
- [x] Nutrição, cozinha, médico e familiar não abrem o Histórico pelo endereço; administração, enfermagem e cuidador abrem.
- [x] O cuidador não vê "Novo Registro"; administração e enfermagem veem.
- [x] O guia e a captura `reports/occupancy` acompanham as mudanças.
- [x] Vitest, lint e build passam.
