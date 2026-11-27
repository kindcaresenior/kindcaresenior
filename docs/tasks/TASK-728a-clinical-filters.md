# TASK-728a — Visão Clínica: filtros por alergia e por alertas do dashboard

**Status:** Planejada\
**Branch:** `feature/TASK-728a-clinical-filters`\
**Referências:** [TASK-727b](completed/TASK-727b-caregiver-allergies.md) (consulta de alergias em lote), `clinicalStore.ts`, `ClinicalNutritionView.vue`, `caregiverStore.ts` (carga paginada com teto e aviso), `GET /api/allergies`, `GET /api/nutrition/dashboard` (`NutritionDashboardService`), `web/e2e/nutrition-flow.spec.ts`.

## Objetivo

A Visão Clínica (`/nutrition/clinical`) deve permitir filtrar residentes por tipo de dieta, por alergias ou intolerâncias e pelos alertas nutricionais do dashboard. Hoje ela só tem "tipo de dieta" e "somente ativas", e os filtros valem apenas para a página carregada:

- `clinicalStore.load(page)` busca uma página de residentes (20 por página) e `filteredRows` filtra no navegador **só essa página**. Filtrar por dieta na página 1 esconde quem está nas outras páginas.
- A tela não mostra alergias, embora a nutricionista já possa consultá-las pelo `GET /api/allergies` (TASK-727b, só nomes).
- Não existe um critério de "risco nutricional" por residente. O sinal mais próximo são os alertas do dashboard.

## Decisões do MVP

- **"Em atenção":** um residente está em atenção quando aparece em pelo menos um dos dois alertas do dashboard. **Baixa ingestão** (`low_intake`) indica dois ou mais registros de refeição recusada ou com consumo de 25% nas últimas 24 horas. **Hidratação abaixo da meta** (`hydration_risk`) indica consumo inferior a 60% da meta no dia local, avaliado a partir das 15h no fuso do sistema. O texto de apoio do filtro explica as duas janelas. Um escore de risco (triagem, perda de peso) fica fora do escopo até haver um critério clínico definido.
- **Filtros sobre a casa inteira:** a tela passa a carregar todos os residentes (todas as páginas, com o mesmo teto de 20 páginas e o mesmo aviso de lista parcial da tela do cuidador) e pagina **no navegador**, 20 por página. Os filtros valem para a lista inteira, e a paginação mostra o resultado filtrado.

## Escopo

### Carga

- Carregar residentes (todas as páginas), prescrições ativas (como hoje), alergias em lotes de 100 (`GET /api/allergies`) e os alertas do dashboard (`GET /api/nutrition/dashboard`).
- A lista aparece assim que residentes e prescrições chegam. Alergias e alertas chegam depois e não bloqueiam a lista.
- Reaproveitar as regras da TASK-727b para alergias. `[]` só quando a resposta inclui a chave do residente com lista vazia. Enquanto o lote estiver em andamento, o estado é pendente. Ao terminar com erro ou sem a chave do residente, as alergias ficam indisponíveis. Descartar respostas de alergias e alertas de uma carga anterior.
- Enquanto os alertas do dashboard estiverem pendentes, desabilitar "Em atenção" e indicar que estão sendo carregados. Em caso de falha, manter o filtro desabilitado e exibir uma mensagem própria. Nos dois estados, exibir a lista com os demais filtros aplicados. Uma resposta bem-sucedida habilita "Em atenção", inclusive quando os dois grupos de alertas estão vazios.
- Paginação no navegador: manter "Página X de Y", `page-prev` e `page-next` (o E2E da TASK-727a avança por eles). Mudar um filtro volta para a página 1. Se os resultados mudarem e a página atual deixar de existir, voltar para a última página disponível, ou para a página 1 quando não houver resultados.

### Filtros

- **Tipo de dieta** e **somente com prescrição ativa:** como hoje, agora sobre a lista inteira.
- **Com alergia ou intolerância:** mostra só residentes com pelo menos uma alergia confirmada. Com o filtro ligado, mostrar "Verificando alergias…" enquanto houver lotes pendentes. Se ainda não houver resultados confirmados, mostrar esse estado no lugar da mensagem de lista vazia. Contar no aviso "Alergias de N residentes não puderam ser verificadas" apenas os residentes cuja consulta terminou sem confirmação e oferecer "Tentar novamente".
- **Tentar novamente:** em caso de falha transitória (sem resposta, timeout, 5xx ou 429), repetir apenas os lotes que falharam. Se uma resposta vier sem a chave de um residente ou um lote for recusado com outro 4xx, recarregar a lista da Visão Clínica e consultar os dados complementares da nova carga. Durante a nova tentativa, os residentes consultados voltam ao estado pendente.
- **Em atenção:** mostra só residentes presentes em `low_intake` ou `hydration_risk`. Se aparecer nos dois grupos, o residente aparece uma vez, com os dois motivos.
- Os filtros se combinam (E).

### Linha do residente

- Tags de alergia como no cartão do cuidador: até duas, depois "+N". Mostrar "Verificando alergias…" enquanto o lote estiver pendente e "Alergias indisponíveis" quando a consulta terminar sem confirmação.
- Marca "Em atenção" com todos os motivos aplicáveis ("Baixa ingestão" e "Hidratação abaixo da meta"), inclusive com o filtro desligado.

### Textos

- Nenhum texto literal; chaves novas em pt-BR e en.

## Testes (Vitest)

- Filtro de dieta sobre a lista inteira: com 45 residentes em 3 páginas da API, filtrar por "Mole" mostra os da página 3 da API, e a paginação reflete o resultado filtrado. Mudar o filtro volta à página 1.
- Alergia: só residentes com alergia confirmada; residente com `[]` some; residente sem chave na resposta não aparece como "sem alergia" e dispara o aviso com contagem e "Tentar novamente".
- Nova tentativa após falha transitória: clicar em "Tentar novamente", verificar que apenas o lote afetado é repetido e que a resposta bem-sucedida atualiza os resultados e remove o aviso.
- Nova tentativa após chave ausente ou lote recusado: clicar em "Tentar novamente", verificar a recarga da lista e a consulta com os IDs atualizados. Se um residente tiver saído da lista e a página atual tiver deixado de existir, exibir a última página disponível dos resultados.
- Em atenção: residentes de `low_intake` e de `hydration_risk` aparecem com o motivo correspondente. Um residente presente nos dois grupos aparece uma vez com os dois motivos. Uma resposta bem-sucedida com grupos vazios habilita o filtro. Falha no dashboard mantém o filtro desabilitado com mensagem e deixa a lista utilizável.
- Combinação dos filtros (dieta + alergia + em atenção).
- Lista parcial: carga que para no teto mostra o aviso.
- Respostas atrasadas de alergias ou alertas de uma carga anterior não alteram a carga atual.
- A lista aparece antes de alergias e alertas chegarem. Ao ativar o filtro de alergias durante a carga, conferir o estado de verificação e a ausência de mensagem de lista vazia enquanto não houver resultados confirmados. Conferir que o aviso e a nova tentativa aparecem apenas para consultas encerradas sem confirmação, e que "Em atenção" fica indisponível enquanto os alertas estão pendentes.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`. Conferir que `web/e2e/nutrition-flow.spec.ts` continua encontrando o residente pela paginação (rodar o E2E depende de `migrate:fresh --seed`).

## Critérios de aceite

- [ ] Os filtros valem para todos os residentes carregados, não só para a página exibida.
- [ ] O filtro de alergias informa quando a verificação está em andamento e permite nova tentativa para consultas encerradas sem confirmação. Só uma lista vazia explícita da API confirma a ausência de alergias.
- [ ] O filtro "Em atenção" fica disponível após o sucesso da consulta e mostra todos os motivos aplicáveis. O texto de apoio explica baixa ingestão nas últimas 24 horas e hidratação no dia local, avaliada a partir das 15h no fuso do sistema.
- [ ] Nenhuma mudança na API nem nas permissões.
- [ ] Testes, lint e build passam.

## Fora do escopo

- Escore de risco nutricional (triagem, perda de peso, IMC). Exige um critério clínico definido.
- Filtrar por categoria da alergia (alimentar ou não): a consulta em lote devolve só os nomes.
- Busca ou filtros no servidor.
