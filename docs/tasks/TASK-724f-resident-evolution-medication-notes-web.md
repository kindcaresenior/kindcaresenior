# TASK-724f — Relatório de Evolução do Residente (frontend): medicação e histórico de evoluções

**Status:** Planejada (depende da TASK-724c e da TASK-724d)  
**Branch:** `feature/TASK-724f-resident-evolution-medication-notes-web`  
**Referências:** [TASK-724c](completed/TASK-724c-resident-evolution-medication-api.md), [TASK-722b](completed/TASK-722b-nursing-evolution-report-web.md).  
**Template:** [desktop](assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](assets/TASK-724-relatorio-evolucao-residente-mobile.html), blocos 4 (medicação, versão mobile) e 5 (histórico).

## Objetivo

Completar a tela com o bloco de medicação e a lista de evoluções do residente.

## Medicação no período

- Três contadores: doses administradas, doses canceladas e doses não administradas, esta com a observação "horário vencido sem registro".
- Abaixo das canceladas, a lista dos motivos: "20/11 · Losartana 50 mg · Residente recusou".
- Lista "Medicamentos se necessário" com o número de vezes, ou "Nenhum uso no período".

## Histórico de evoluções

- Consome `GET /reports/nursing-evolutions` com `resident_id`, o período da tela e o filtro de turno. **Sem endpoint novo.**
- O filtro de turno fica no cabeçalho da lista (controle segmentado) e vale só para ela.
- **Extrair** a linha expandível da TASK-722b para um componente compartilhado em `modules/reports/components/`. Hoje ela está dentro de `NursingEvolutionReportView.vue`. As duas telas passam a usar o componente:
  - resumo dos sinais na linha fechada;
  - chips coloridos;
  - sinais vitais;
  - histórico em texto;
  - descrição;
  - rótulos acessíveis.
- Na lista do residente a coluna "Residente" não aparece. O componente recebe uma prop para escondê-la.
- Paginação com `ReportPagination`.

## Testes (Vitest)

- Medicação com e sem dados.
- Lista filtrada por turno, paginação e expansão.
- **Regressão da extração nas duas telas:**
  - os testes da TASK-722b continuam passando sem mudar o que verificam;
  - no relatório de evoluções e no do residente: filtro de período e de turno, paginação, expansão (`aria-expanded`/`aria-controls`), resumo na linha fechada, chips, sinais estruturados, nota antiga com sinais em texto e o "Registro original em texto" de sinais removidos;
  - screenshot das duas telas, no desktop e no celular, antes de fechar.

## Critérios de aceite

- [ ] A medicação mostra canceladas com motivo, sem falar em "recusada" como status.
- [ ] A linha de evolução é um componente só, usado pelos dois relatórios.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- CSV (TASK-724g).
