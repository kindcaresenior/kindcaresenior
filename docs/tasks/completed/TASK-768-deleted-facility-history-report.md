# TASK-768 — Consultar o histórico de instituições fechadas nos relatórios

**Status:** Concluída (na `develop`): [768a](TASK-768a-closed-facility-history-api.md) (`9f9ecf6`) e [768b](TASK-768b-closed-facility-history-web.md) (`0b8f11e`). Os critérios de aceite abaixo foram cumpridos pelas duas partes.\
**Branch:** `feature/TASK-768-deleted-facility-history-report`\
**Depende de:** [TASK-765](TASK-765-facility-delete-protection.md), que define como identificar uma unidade fechada.

**Sem transferências internas**, o piloto usa os vínculos existentes. A unidade de uma evolução é a do residente (`residents.facility_id`). Se a [TASK-769](../TASK-769-resident-transfer.md) entrar depois, ela precisa preservar a atribuição das evoluções à unidade em que ocorreram, conforme a decisão de histórico que ainda será confirmada lá (decisão 1 da 769). Esse ajuste e o aceite integrado pertencem à 769.

## Objetivo

Permitir que pessoas autorizadas consultem e exportem, só para leitura, o histórico de uma instituição fechada.

Os registros permanecem no banco. A 765 fecha sem excluir, com `closed_at` (decisão de 05/12), então o cadastro da unidade continua acessível pelas relações, sem `withTrashed`. O relatório atual usa a instituição da pessoa logada.

O cadastro permanece fechado durante a consulta e a exportação. O histórico continua associado à instituição original, inclusive quando outra instituição é criada depois do fechamento.

## Primeiro recorte: Evoluções de Enfermagem

O relatório já tem período, filtro por residente e exportação CSV. Ele valida a autorização e o isolamento de ponta a ponta antes de levar o seletor aos outros.

## Situação atual no código

| Ponto | Hoje | Consequência para a task |
|---|---|---|
| Acesso (`ReportPolicy`) | Admin, enfermagem e cuidador, todos com instituição vinculada. | A permissão para consultar outra unidade precisa de uma regra nova na API. |
| Consulta e CSV (`NursingEvolutionReportService`) | Usam `$request->user()->facility_id`. | Passam a usar a instituição autorizada. |
| Filtro por residente (`NursingEvolutionReportRequest`) | Valida o residente na unidade da pessoa. | Passa a validar na unidade selecionada. |
| Busca de residentes da tela | Usa `GET /api/residents`, a lista operacional, presa à unidade da pessoa. | Precisa de uma busca própria do relatório. A lista operacional não deve aceitar outra unidade. |
| Lista de instituições (`GET /api/facilities`) | Omite unidades com exclusão lógica. Pela 765, a unidade fechada continua fora da lista operacional. | Precisa de uma lista própria, com a mesma regra de acesso do relatório. |
| Conteúdo | Cada linha traz o texto completo da evolução e os sinais vitais. O CSV traz só o índice, sem o texto. | A consulta abre dado clínico, não só números. Hoje nem o admin abre residente de outra unidade (403). |
| Auditoria (`audit_logs`) | Grava pessoa, relatório e ação. Não há coluna de instituição, e `model_id` fica vazio nesse relatório. | Hoje não dá para saber qual unidade foi consultada (decisão 4). |
| Regra do projeto | `docs/modules/reports.md` diz que nenhum relatório aceita `facility_id` do cliente. | Documentar a exceção ali e no `AGENTS.md`. |

## Decisões (07/12/2026)

### 1. Quem pode consultar: permissão por pessoa

- Uma permissão nova do Spatie, `view closed facility history`, concedida a pessoas específicas. Ela exige **também** o papel `admin`: a permissão sozinha não abre nada, e o papel sozinho também não.
- Vale para **todas** as unidades fechadas. Não há concessão por unidade.
- No piloto não há tela para conceder: um comando artisan concede e revoga, e registra quem recebeu.
- Pela TASK-765, uma unidade só fecha sem usuários ativos. Então quem consulta é sempre alguém de fora dela.
- **Pessoa sem unidade vinculada (admin root):** pode usar o piloto se tiver a permissão. Ela escolhe a unidade antes de consultar; sem escolha, a API responde 422 no campo `facility_id`.
- A consulta da própria unidade continua com a regra atual (`ReportPolicy::viewNursingEvolutions`), para todos os papéis.

### 2. Seletor: a própria unidade e as fechadas (opção A)

O seletor mostra a própria unidade, se a pessoa tiver uma, e as unidades fechadas, se ela tiver a permissão. Outras unidades em operação nunca aparecem.

### 3. Registros: os mesmos de hoje (opção A)

Entram os mesmos registros da consulta atual, inclusive de residentes que saíram. Residentes e evoluções excluídos ficam fora.

### 4. Auditoria: ID da instituição em `model_id` (opção A)

Hoje o evento é `RecordAccessed::dispatch('report.nursing-evolutions', null, null, $userId, $action)`. O ID da instituição consultada passa para `model_id`, inclusive na consulta da própria unidade. Sem migration nem evento novo.

## Escopo

A task foi dividida em [768a (API)](TASK-768a-closed-facility-history-api.md) e [768b (Web)](TASK-768b-closed-facility-history-web.md), com a API primeiro. O escopo abaixo é o geral; cada recorte detalha o seu.

**API**

- Uma única regra de autorização para listar instituições, buscar residentes, consultar e exportar. O ID enviado é só uma seleção a autorizar.
- Sem ID, o relatório usa a unidade da pessoa quando ela existe e está autorizada. Para uma pessoa sem unidade que esteja autorizada a usar o piloto, consulta, busca de residentes e exportação sem ID retornam 422 no campo `facility_id`.
- Instituição fora do permitido ou inexistente recebe a mesma recusa, para não revelar quais existem.
- A resposta traz o nome da instituição e indica se está fechada.
- **CSV:** duas colunas novas no fim, `facility_id` e `facility_name`, em todas as linhas e em toda exportação deste relatório, inclusive da própria unidade. Assim a instituição continua identificada se o arquivo for renomeado ou compartilhado. As colunas atuais mantêm a ordem, e o nome do arquivo não muda. Registrar a mudança de formato em `docs/modules/reports.md`.
- Auditoria da consulta e da exportação com a instituição, conforme a decisão 4.

**Web**

- Seletor de instituição, com o rótulo **Fechada** para as unidades fechadas. Aparece para quem tem mais de uma opção ou tem acesso ao piloto sem unidade vinculada. Usar a unidade da pessoa como seleção inicial quando estiver autorizada. Até haver uma seleção válida, aguardar a escolha para consultar, buscar residentes e habilitar a exportação.
- Nome da instituição e período visíveis no relatório.
- Trocar de instituição limpa o residente, recarrega as opções e volta à primeira página. Uma resposta atrasada da unidade anterior não pode aparecer na nova.
- Em consultas históricas a outras unidades, esconder **Nova evolução** e o link para a ficha. Quando a TASK-769 existir, respeitar também o acesso operacional à ficha de residentes transferidos, ainda que a consulta seja da própria unidade.
- Textos em pt-BR e en, guia de uso e `docs/modules/reports.md`. A dica de "Cadastrar e editar instituições" (`team.messages.ts`) diz que não há tela para consultar esse histórico e precisa mudar.

## Fora do escopo

- Restaurar, editar ou cadastrar em instituição fechada.
- **Outros relatórios.** Avaliar depois do piloto: Evolução do Residente, Adesão à Medicação, Nutrição e Movimentações de Estoque.
- **Ocupação:** mistura admissões e altas do período com os residentes ativos hoje. Antes de estender a consulta histórica, definir quais indicadores fazem sentido em uma unidade fechada.
- **Estoque atual:** mostra a posição de hoje.

## Critérios de aceite

- [x] Uma pessoa autorizada consulta as evoluções de uma instituição fechada no período escolhido, na tela e no CSV.
- [x] Sem autorização, a unidade não aparece no seletor, e a API recusa o ID enviado diretamente na busca de residentes, na consulta e na exportação. Há teste por papel.
- [x] Com duas unidades com registros no mesmo período, a busca de residentes, o resumo, a tabela, a paginação e o CSV mostram só a selecionada.
- [x] Se a decisão 1 permitir o piloto a uma pessoa sem unidade vinculada, o seletor abre sem consulta. A API recusa busca de residentes, consulta e exportação sem instituição, sem registrar uma consulta na auditoria.
- [x] Toda linha do CSV traz ID e nome da instituição, e as colunas anteriores mantêm a ordem.
- [x] O filtro recusa um residente de outra unidade, pelo vínculo atual (`residents.facility_id`). A atribuição por período fica para a TASK-769.
- [x] Instituição autorizada sem registros mostra o estado vazio. Consulta recusada mostra a mensagem de acesso.
- [x] A auditoria identifica a pessoa, a ação e a instituição, com teste dos eventos.
- [x] A unidade fechada fica disponível somente em consulta. Consultar ou exportar não a reabre nem permite editá-la. O aceite integrado com a transferência (residente transferido, origem fechada, evoluções do período da origem) pertence à TASK-769.
- [x] A consulta da própria unidade continua igual para todos os papéis.
- [x] Guia, documentação do módulo, `AGENTS.md` e textos em pt-BR e en refletem a regra.
- [x] Pest, Pint, Vitest, lint e build passam. Tela conferida a 360 e 1280 px.
