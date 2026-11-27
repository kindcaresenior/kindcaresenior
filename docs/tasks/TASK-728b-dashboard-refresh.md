# TASK-728b — Dashboard SeniorNutri: atualização automática

**Status:** Planejada\
**Branch:** `feature/TASK-728b-dashboard-refresh`\
**Referências:** `web/src/modules/nutrition/store.ts` (`useNutritionDashboardStore`), `SeniorNutriDashboardView.vue`, `SeniorNutriDashboardView.test.ts`, `getNutritionDashboard` (`api.ts`), `GET /api/nutrition/dashboard`.

## Objetivo

O dashboard (`/nutrition/dashboard`) busca dados ao abrir a tela. O botão "Tentar novamente" aparece quando a carga falha. Registros do cuidador que afetam os KPIs ou os alertas precisam aparecer sem recarregar a página. A tarefa também acrescenta o botão "Atualizar" ao dashboard carregado.

Hoje `load()` põe `loading = true`, o que troca o conteúdo pelo esqueleto de carregamento. Uma atualização automática não pode fazer a tela "piscar".

## Escopo

### Store

- Usar o esqueleto (`loading`) enquanto a consulta estiver em andamento e ainda não houver dados. Depois do primeiro sucesso, atualizar em segundo plano (`refreshing`), mantendo os KPIs e alertas visíveis.
- Todos os gatilhos usam a mesma proteção contra buscas simultâneas. Se houver uma em andamento, pular o disparo automático ou por retorno à aba, sem enfileirar. Desabilitar "Atualizar" e "Tentar novamente" enquanto a busca estiver em andamento.
- Definir um timeout para a consulta do dashboard no cliente. Ao atingir o prazo, liberar a próxima tentativa e tratar a falha como erro da primeira carga ou de atualização, conforme haja dados exibidos.
- Ao desmontar a tela, cancelar a busca em andamento e limpar o estado desse painel no store. Uma conclusão atrasada da montagem anterior, com sucesso ou erro, não pode modificar dados, horário ou indicadores da nova montagem. Ao trocar de sessão ou unidade, descartar a consulta e os dados anteriores antes de exibir o painel para o novo contexto.
- Atualizar `lastUpdatedAt` somente quando uma resposta válida for aplicada, com o instante em que foi recebida. Na primeira falha sem dados, manter o banner atual com "Tentar novamente". Se já houver dados, preservar KPIs, alertas e horário, e guardar o erro de atualização em separado. Limpar o aviso quando uma nova resposta válida for aplicada.

### Tela

- Ao abrir a tela com a aba visível (`document.visibilityState === "visible"`), iniciar a primeira consulta e programar a atualização automática a cada **60 segundos**. Se abrir com a aba oculta, iniciar a primeira consulta quando ela ficar visível.
- Ao ocultar a aba, parar o temporizador. Uma consulta já iniciada pode terminar, mas nenhuma nova consulta começa enquanto a aba estiver oculta. Ao voltar, se não houver consulta em andamento, buscar imediatamente quando ainda não houver sucesso ou quando tiverem passado **60 segundos ou mais** desde `lastUpdatedAt`. Com dados mais recentes, esperar o tempo restante até completar 60 segundos. Se já houver uma consulta em andamento no retorno, retomar a contagem a partir da volta à aba. Manter apenas um temporizador ativo.
- Ao desmontar a tela, parar o temporizador e remover o listener de `visibilitychange`.
- "Atualizar" e "Tentar novamente" consultam na hora e reiniciam a contagem a partir do início da tentativa aceita. Uma falha, inclusive na primeira carga, mantém a próxima tentativa automática programada enquanto a aba estiver visível.
- Mostrar "Atualizado às {horário}" a partir do primeiro sucesso, com hora e minuto formatados por `d()` de acordo com o idioma e o fuso do navegador.
- Erro em segundo plano: aviso discreto "Não foi possível atualizar. Mostrando dados das {horário}." com "Tentar novamente", usando a mesma formatação do horário da última atualização.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Testes (Vitest, com `vi.useFakeTimers`)

- Após 60 segundos visível, inicia nova busca. Enquanto a resposta está pendente, mantém KPIs e alertas visíveis. Ao concluir, atualiza ambos sem exibir o esqueleto.
- Montagem com a aba oculta: a primeira consulta só começa ao voltar à aba. Após uma carga bem-sucedida, ocultar a aba impede novas consultas. Voltar antes de 60 segundos aguarda o tempo restante, e voltar com 60 segundos ou mais consulta na hora. Alternar a visibilidade repetidamente mantém um único temporizador.
- Com uma consulta pendente, disparos automáticos e retornos à aba não iniciam outra, e as ações manuais ficam desabilitadas. Um timeout libera a próxima tentativa.
- Desmontar com uma consulta pendente cancela a busca. Avançar os timers e emitir `visibilitychange` depois da desmontagem não inicia novas buscas. Remontar com o mesmo Pinia, inclusive sob outra sessão ou unidade, inicia uma carga limpa. Uma conclusão atrasada da montagem anterior não altera dados, erro, horário ou estado de carregamento.
- Falha na primeira carga mantém o banner e permite recuperar pelo botão ou pela próxima atualização automática. Falha em segundo plano mantém KPIs, alertas e horário e mostra o aviso. O sucesso seguinte remove o aviso e atualiza os dados.
- "Atualizar" e "Tentar novamente" reiniciam a contagem. A próxima busca automática acontece 60 segundos depois do início da tentativa manual, sem disparo no horário anteriormente agendado.
- Com relógio de teste controlado, o horário exibido corresponde ao momento da resposta bem-sucedida e permanece igual durante uma tentativa pendente ou após uma falha.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Com a tela visível, o dashboard tenta atualizar a cada 60 segundos. Registros do cuidador que afetam os KPIs ou os alertas aparecem quando a API os reflete na resposta.
- [ ] A atualização preserva os dados enquanto busca, permite apenas uma consulta por vez e só inicia novas consultas com a aba visível. Sair da tela encerra o agendamento e invalida retornos daquela montagem.
- [ ] Uma falha de atualização preserva os dados e o horário da última resposta bem-sucedida, e permite recuperar manualmente ou na próxima tentativa automática.
- [ ] Nenhuma mudança na API.
- [ ] Testes, lint e build passam.

## Fora do escopo

- Atualização em tempo real por WebSocket ou SSE.
- Atualização automática em outras telas do módulo.
- Intervalo configurável.
