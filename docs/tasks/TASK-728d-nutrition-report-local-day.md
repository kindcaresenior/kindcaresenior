# TASK-728d — Relatório nutricional: período e dias no fuso do sistema

**Status:** Planejada\
**Branch:** `feature/TASK-728d-nutrition-report-local-day`\
**Referências:** [TASK-727c](completed/TASK-727c-kitchen-hydration-day.md) (dia local), [TASK-727a](completed/TASK-727a-prescription-start-date.md) (início da vigência), [TASK-727d](completed/TASK-727d-meal-link-nutrition-menu.md) (fim exclusivo), `NutritionReportRequest`, `NursingEvolutionReportRequest`, `NutritionReportController`, `NutritionReportService`, `ResidentEvolutionReportService`, `api/tests/Feature/Reports/NutritionReportApiTest.php`.

## Objetivo

O relatório nutricional (`/reports/nutrition`) ainda trabalha em UTC, enquanto o dashboard e o total diário do cuidador usam o dia local desde a TASK-727c:

- **Período:** `DateRangeRequest` usa UTC tanto para preencher as datas omitidas quanto para calcular o intervalo de consulta. Em São Paulo, um relatório "de 01/11 a 30/11" começa às 21h de 31/10 e termina antes das 21h de 30/11 no horário local. Com isso, inclui as três últimas horas de 31/10 e omite as três últimas de 30/11.
- **Dias de hidratação:** `hydration_days_keys` usa `$log->recorded_at->toDateString()`, a data em UTC. Um registro às 22h conta para o dia seguinte.
- **Meta de hidratação:** o cálculo usa o fim de `to` em UTC para filtrar `valid_from`, e o início de `to` em UTC para filtrar `valid_until`. Isso mistura a data de início da prescrição com os instantes que delimitam o último dia do relatório.

## Escopo

- **Datas do relatório:** usar um único fuso de `SystemSettingsService` por requisição. Em `NutritionReportRequest`, se `to` for omitido, usar a data atual nesse fuso. Se `from` for omitido, usar 29 dias de calendário antes de `to`, inclusive quando `to` tiver sido informado. Preservar a validação de formato, ordem e limite atual de diferença entre datas. Campos inválidos devem produzir 422 antes do cálculo das fronteiras.
- **Limites da consulta:** manter as datas `from` e `to` separadas dos instantes usados nas consultas. Calcular a meia-noite local de `from`, a meia-noite local de `to` e a meia-noite local do dia seguinte a `to`, todas convertidas para UTC. Reusar a regra de `SystemSettingsService::localDay()` para avançar pelo calendário local em dias de 23 ou 25 horas. Refeições e hidratação usam `recorded_at >= início` e `recorded_at < fim exclusivo`.
- **Dias de hidratação:** contar as datas locais distintas de `recorded_at` com pelo menos um registro, usando o mesmo fuso do período. Preservar o cálculo de `hydration_percentage` pela média dos dias com registro dividida pela meta diária. Filtros de dieta e refeição continuam restritos às refeições.
- **Meta de hidratação do último dia:** escolher a prescrição elegível mais recente por `valid_from`. Interpretar a data UTC de `valid_from` como dia de início no calendário local, conforme a TASK-727a. A data deve ser anterior ou igual a `to`. Tratar `valid_until` como instante exclusivo. Se preenchido, deve ser posterior ao início local de `to` e ao início local da própria prescrição, para que uma prescrição encerrada antes de vigorar não seja selecionada. A meta pode vir de uma prescrição encerrada durante ou depois do último dia. A seleção histórica continua independente de `is_active`.
- **Compatibilidade da meta:** `valid_until` é armazenado como datetime sem marca de data civil. Aplique o mesmo critério de instante aos registros gravados às 00:00 UTC. Em São Paulo, `2026-05-31 00:00:00 UTC` cai na noite de 30/05 e não cobre 31/05. Ajustar o teste existente que trata esse valor como data sem horário, cobrindo explicitamente o último dia local. `ResidentEvolutionReportService` também chama `hydrationTargets()` e possui cobertura com `valid_from` legado gravado com horário. Preservar o comportamento desse consumidor ao adaptar a seleção do relatório nutricional.
- **Resposta e CSV:** retornar `period.from` e `period.to` como as datas efetivas em `YYYY-MM-DD`, inclusive quando preenchidas pelo padrão. JSON e CSV usam os mesmos limites, filtros e agregações. O nome `nutrition-YYYY-MM-DD.csv` continua usando a data civil de `to`. Preservar as colunas do CSV, a auditoria de exportação (`RecordAccessed`) e o isolamento entre unidades.
- Atualizar a seção de nutrição em `docs/modules/reports.md` junto com a implementação para documentar o período, a contagem de dias com hidratação e a seleção da meta no último dia local.
- **Outros relatórios:** manter `DateRangeRequest` e os contratos de ocupação, adesão a medicações e estoque. O estoque usa as datas para validação e nome do CSV, com linhas de uma posição atual. A tela nutricional continua enviando as datas iniciais calculadas no navegador. O padrão no fuso do sistema se aplica quando a API recebe a consulta sem essas datas.

## Testes (Pest)

- Com o relógio em 27/11/2026 às 01:30 UTC em `America/Sao_Paulo`, verificar que a consulta sem datas usa `to=2026-11-26` e `from=2026-10-28`. Com apenas `to`, verificar que `from` depende da data informada. Cobrir também datas inválidas, invertidas e acima do limite aceito.
- Em São Paulo, para `from=to=2026-11-26`, incluir refeições e hidratações às 00:00 e 22:00 locais de 26/11. Excluir as de 25/11 às 23:59 e de 27/11 às 00:00. Conferir as datas civis de `period`.
- Contar como um dia as hidratações às 10h e 22h do mesmo dia local e como dois dias as de 25/11 às 22h e 26/11 às 10h, que compartilham a mesma data em UTC. Conferir o volume e a porcentagem calculada pelo novo número de dias.
- Em `America/New_York`, cobrir os dias de 23 horas (08/03/2026) e 25 horas (01/11/2026). Incluir registros no início e no fim de cada dia local e excluir o registro na meia-noite seguinte. No dia de 25 horas, dois registros na hora local repetida contam para o mesmo dia.
- Para a meta, incluir prescrição encerrada às 22h locais de `to` e excluir as encerradas exatamente no início de `to` ou antes de entrarem em vigor. Em São Paulo, a prescrição de `to + 1 dia` fica de fora mesmo que a meia-noite UTC já caia na noite de `to`. Em `Asia/Tokyo`, a de `to` entra mesmo quando o fim exclusivo em UTC cai na mesma data UTC. Manter o teste do relatório de evolução do residente com início legado gravado com horário.
- Comparar o CSV analisado com `by_resident` do JSON para o mesmo período e filtros, incluindo os totais, os dias e a porcentagem de hidratação. Conferir que o nome do arquivo contém a data civil de `to`, inclusive em um fuso em que a data UTC do fim exclusivo difere dela.
- Para um residente ativo com meta e alerta de hidratação, congelar o relógio depois das 15h locais e comparar o volume de um relatório de um dia com `daily-total` e `total_ml_today` do alerta. Usar o mesmo residente, unidade e data local.
- Preservar os testes de autorização, isolamento e auditoria de exportação (`RecordAccessed`) e rodar as suítes dos relatórios que compartilham o request ou a consulta de meta.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] A API usa as datas civis do fuso do sistema para os padrões e consulta da meia-noite inicial até a meia-noite seguinte ao último dia, com fim exclusivo, inclusive em dias de 23 ou 25 horas.
- [ ] JSON e CSV usam o mesmo período, as mesmas contagens de hidratação por dia local e a mesma meta calculada para o último dia. O JSON e o nome do CSV preservam as datas civis.
- [ ] Em um relatório de um dia, o volume de um mesmo residente coincide com o total diário do cuidador e com o valor do dashboard quando houver alerta de hidratação para ele.
- [ ] Os contratos de ocupação, adesão a medicações, estoque e evolução do residente são preservados.
- [ ] Testes e Pint passam.

## Fora do escopo

- Alterações no `DateRangeRequest` compartilhado e na seleção de meta da evolução do residente.
- Mudanças no frontend do relatório.
