# TASK-722b — Relatório de Evoluções de Enfermagem (frontend)

**Status:** Concluída (branch `feature/TASK-722b-nursing-evolution-report-web`; o E2E `npm run test:e2e` não foi executado porque exige `migrate:fresh --seed`)  
**Branch:** `feature/TASK-722b-nursing-evolution-report-web`  
**Referências:** [TASK-722a — API do relatório](TASK-722a-nursing-evolution-report-api.md), [Módulo de Relatórios](../../modules/reports.md), [TASK-719 — Evolução Diária](TASK-719-daily-nursing-evolution.md), [TASK-721 — Sinais vitais no frontend](TASK-721-vital-signs-web.md).  
**Em paralelo:** os ajustes de interface da ISSUE-013 não dependem desta task.

## Objetivo

No hub **Relatórios**, o card **Evoluções de Enfermagem** abre uma lista paginada com resumo, filtros, leitura do registro e exportação CSV da listagem, consumindo os endpoints da TASK-722a. A task também libera o hub para o papel `caregiver`, que até agora não tinha acesso a nenhum relatório.

**Reutilizar** os componentes de `web/src/modules/reports/` (`ReportPeriodFilter` e `ReportPagination`) e, da ficha do residente, `parseNoteText` (`web/src/modules/nursing-notes/domain/note-format.ts`) e `resolveNoteVitals` (`web/src/modules/nursing-notes/domain/vitals.ts`).

## Rotas e navegação

- Registrar `/reports/nursing-evolutions` (`name: "reports-nursing-evolutions"`) com `meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] }`, espelhando `ReportPolicy::viewNursingEvolutions`.
- Acrescentar `caregiver` aos `roles` de:
  - a rota `/reports` em `web/src/router/index.ts` (e atualizar o comentário que hoje diz "admin/nurse/nutritionist");
  - o item de Relatórios do `AppSidebar.vue`;
  - o item de Relatórios do `MobileSecondaryMenu.vue` (e o comentário "só admin/nurse/nutritionist").
- Card novo em `REPORT_CARDS` (`web/src/modules/reports/constants.ts`) com `roles: ["admin", "nurse", "caregiver"]`, título e descrição em `reports.hub.cards.nursing-evolutions.*`.
- As rotas e os cards dos demais relatórios **não mudam**: um `caregiver` no hub vê só o card de Evoluções, e a rota de um relatório que não é dele segue redirecionando.

## Tela

### Filtros

- Período com `ReportPeriodFilter` (variante `plain`, sem moldura, com os atalhos num grupo segmentado) e atalhos de 7, 30 e 90 dias.
- **Primeira carga sem `from`/`to`:** a tela adota o `data.period` devolvido pela API.
- **Atalhos:** contam a partir do dia corrente no fuso do sistema (`data.period.timezone`), calculado a cada clique. Ficam desativados enquanto a tela ainda não recebeu o fuso (primeira carga ou falha inicial), para nunca usar o dia do navegador. Assim não ficam presos a um período histórico aplicado antes, nem ao dia em que a tela foi aberta quando ela fica aberta depois da meia-noite.
- Residente: busca pelo `GET /residents?search=` paginado, alcançando registros além da primeira página e incluindo residentes inativos e desligados (o `caregiver` já pode vê-los pela `ResidentPolicy::viewInactive`). Não derivar as opções das linhas do relatório, como faz hoje a tela de adesão.
- Turno: valores do enum (`morning`, `afternoon`, `night`) enviados como estão e traduzidos só no rótulo.
- Ao aplicar ou mudar um filtro, voltar à página 1 e **descartar respostas atrasadas** de consultas anteriores (contador de requisição ou `AbortController`).
- Um 422 da API aparece como erro traduzido no filtro, pelo `extractApiErrorLocalized`.

### Resumo e lista

- Cartões **Evoluções registradas** (`total_notes`) e **Residentes com registro** (`residents_with_notes`).
- Colunas: data e hora, residente, turno e autor. Cada registro é um `article` rotulado pelo nome do residente, e data, turno e autor ficam numa `dl` com rótulos `sr-only`, já que o cabeçalho visual das colunas é `aria-hidden`.
- Enquanto carrega uma consulta com outros filtros, os indicadores, a contagem, a lista e a paginação anteriores ficam ocultos (`aria-busy`); só a troca de página mantém o resultado anterior na tela. Horário formatado com `d()` **no fuso `data.period.timezone`**, não no fuso do navegador. O `recorded_at` já chega com offset; usar a opção `timeZone` do formato.
- Autor `null` mostra um rótulo traduzido ("Autor indisponível"). É só um fallback defensivo: pelo schema, a nota sempre tem autor.
- **Paginação no servidor.** **Não usar `useReportPagination`**: ele pagina localmente (`total = rows.length` e `slice`), então trataria as 25 linhas recebidas como o conjunto inteiro. Reaproveitar só o componente `ReportPagination`, alimentado por `data.pagination` (`current_page`, `last_page`, `total`, `per_page`), e fazer uma nova consulta com `page` ao mudar de página, mantendo os filtros. A mesma regra de descartar respostas atrasadas vale para a troca de página.
- **Lista própria, sem `ReportTable`.** O visual aprovado (templates `nursing-evolutions.html` e `nursing-evolutions.mobile.html` do Google Stitch) usa colunas no desktop e cards no celular, com o detalhe dentro do registro. A tela monta essa lista diretamente, e o `ReportTable` dos outros relatórios não muda.
- **Linha expandível.** Botão de expandir com `aria-expanded` e `aria-controls` (ligado só com o painel aberto), alcançável por Tab e acionado por Enter/Espaço.
- O detalhe mostra a descrição, a avaliação e os sinais vitais com `parseNoteText` + `resolveNoteVitals` e os mesmos rótulos da ficha do residente: notas antigas com sinais no texto, sinais estruturados e sinais removidos (`removed` continua removido, sem cair no texto antigo; o bloco em texto aparece só como "Registro original em texto", com todos os blocos e linhas como foram gravados (não só os campos que o parser legado reconhece), separado da aferição ativa e fora do resumo da linha fechada, como na ficha). A descrição é renderizada como texto (sem `v-html`).

### Estados e exportação

- Carregamento, erro com **Tentar novamente** e mensagem de ausência de resultados.
- **Exportar CSV** no cabeçalho, enviando os filtros aplicados (o período efetivo, o residente e o turno).
- **+ Nova evolução** no cabeçalho leva ao painel `/evolucoes` (TASK-719), e o detalhe tem **Ver ficha do residente**. As duas rotas aceitam os mesmos papéis do relatório.
- Todos os textos, estados, rótulos e o formato de data em pt-BR e en, nos catálogos do módulo (`reports/messages.ts`), mantendo a paridade de chaves.

## Testes

- **Vitest** (`web/src/modules/reports/__tests__/NursingEvolutionReportView.test.ts` e ajustes nos existentes):
  - primeira carga sem datas adota o `period` da API; atalhos de 7/30/90 dias;
  - filtros de residente (busca além da primeira página) e turno; aplicar filtro volta à página 1;
  - resposta atrasada de uma consulta anterior é descartada;
  - paginação no servidor: com `total: 123` e 25 linhas, o controle mostra 5 páginas, e mudar de página dispara uma consulta com `page` e os mesmos filtros;
  - expansão da linha com nota legada, nota com sinais estruturados e nota com sinais removidos; autor indisponível;
  - estados de carregamento, erro com nova tentativa e vazio;
  - exportação envia os filtros aplicados;
  - horário formatado no fuso do relatório.
- `ReportsHubView.test.ts`: `caregiver` vê **apenas** o card de Evoluções; os outros papéis mantêm os cards que já viam.
- `AppSidebar.test.ts` e `MobileNav.test.ts`: o item Relatórios aparece para o `caregiver`.
- Teste de rota: `caregiver` acessa `/reports` e `/reports/nursing-evolutions`, e é redirecionado nas rotas dos outros relatórios.
- **Playwright** (`web/e2e/`): um `caregiver` em largura móvel (390 px) abre o menu, entra no hub, abre o relatório, aplica um filtro, expande uma linha pelo teclado e exporta o CSV.

## Critérios de aceite

- [ ] Uma pessoa com apenas o papel `caregiver` chega ao hub pelos menus desktop e móvel, vê só o card de Evoluções, abre o relatório e exporta o CSV da sua unidade.
- [ ] As rotas e os cards dos demais relatórios seguem suas permissões específicas.
- [ ] O período inicial e os horários seguem o fuso do sistema devolvido pela API.
- [ ] A expansão da linha exibe notas legadas e estruturadas com os rótulos da ficha do residente, e sinais removidos seguem removidos.
- [ ] Filtros, expansão e paginação funcionam por teclado e no celular.
- [ ] Os testes cobrem filtros, paginação, concorrência de consultas, expansão da linha, estados de erro/vazio e exportação, e o E2E confere o fluxo em largura móvel.
- [ ] `npm run test`, `npm run lint`, `npm run build` e `npm run test:e2e` passam em `web/`.

## Fora do escopo

- Qualquer mudança na API (TASK-722a).
- Editar evoluções, pendências históricas por dia, taxa de cumprimento, gráficos clínicos, PDF/XLSX.
- **Elementos dos templates sem dado na API, fora deste relatório neste momento:** o filtro "Tipo de registro", os cards de intercorrências e de cobertura COFEN, leito, prontuário e idade do residente, COREN do autor, a classificação clínica dos sinais vitais, a assinatura ICP-Brasil, o selo "auditado" e o botão "Imprimir". O Google Stitch acrescenta dados de exemplo aos templates; a tela segue a aparência deles só com os dados que a API da TASK-722a devolve.
