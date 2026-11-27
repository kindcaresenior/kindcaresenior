# TASK-727c — Cozinha e hidratação: residentes ativos no consolidado e dia local no total diário

**Status:** Concluída\
**Branch:** `feature/TASK-727c-kitchen-hydration-day`\
**Referências:** `KitchenProductionService`, `HydrationLogController::dailyTotal`, `HydrationDailyTotalRequest`, `NutritionDashboardService::localDay()`, `SystemSettingsService::timezone()`, `ResidentService`.

## Objetivo

Duas correções pequenas na API, cada uma com testes:

1. **O consolidado da cozinha conta quem não está na casa.** `getExceptionsList` e `getTrayLabelsData` filtram `resident.status = active`; `getProductionSummary` não. Mudar o status do residente (licença, internação, alta, transferência, óbito) não encerra a prescrição (`ResidentService` não toca nela), e um residente excluído (soft delete) também continua com a prescrição ativa. O total do consolidado pode incluir refeições sem etiqueta nem exceção correspondente.
2. **O total diário de hidratação usa o dia em UTC.** `dailyTotal` usa `today()` e `whereDate('recorded_at', …)`, ambos em UTC (`config/app.php`). O dashboard usa o dia no fuso do sistema (configuração global `default_timezone`, via `NutritionDashboardService::localDay()`). Em São Paulo, a partir das 21h o total do cuidador "zera" e só conta o que foi registrado depois das 21h, justamente quando a meta do dia importa.

## Cozinha

- Mover o filtro de residente ativo para `activePrescriptions()`, usado pelos três métodos: `whereHas('resident', status = active)`. O `whereHas` já ignora residentes excluídos (soft delete).
- Consolidado, exceções e etiquetas passam a ver exatamente o mesmo conjunto de prescrições.
- Não encerrar prescrições ao mudar o status do residente nesta tarefa (ver "Fora do escopo"): um residente que volta da internação reaparece com a mesma prescrição.

## Hidratação

- Interpretar `date` como data civil `YYYY-MM-DD` no fuso global do sistema, obtido por `SystemSettingsService::timezone()`. Quando não houver data, usar o dia atual nesse fuso.
- Construir a meia-noite da data escolhida e a meia-noite do dia seguinte no fuso do sistema. Converter os dois limites para UTC depois de calculá-los e consultar `recorded_at >= início` e `recorded_at < fim`.
- Compartilhar esse cálculo em PHP entre o total diário e o dashboard. O horário usado para verificar o corte das 15h no dashboard continua no fuso do sistema. A TASK-727c pode ser entregue de forma independente. Se a TASK-727a já estiver disponível, reaproveitar o cálculo PHP do dia de referência que atende `GET /api/system/today`.
- A resposta continua com `date` (agora a data local) e `total_ml`.
- Conferir no PR se outros endpoints do cuidador usam `today()` ou `whereDate` para "hoje" e listar o que fica para outra tarefa.

### Resultado da conferência

- O resumo de ingestão do cuidador retorna os últimos registros por `recorded_at`, sem filtro de dia. Os endpoints de criação registram o instante informado ou o instante atual.
- O relatório nutricional ainda agrupa dias de hidratação pela data UTC de `recorded_at` em `NutritionReportService`. A revisão desse agrupamento fica em outra tarefa. O relatório de evolução do residente já agrupa os registros no fuso do período.

## Testes (Pest)

### Cozinha

- Criar um residente com prescrição ativa para cada valor de `ResidentStatus::cases()`, incluindo `pre_admission`, e um caso separado de residente com status `active` excluído logicamente. Com refeições equivalentes nas fixtures, verificar que o consolidado conta somente as do residente ativo cujo cadastro continua disponível.
- O total do consolidado é igual ao número de etiquetas para o mesmo filtro de refeição.
- Isolamento entre unidades continua coberto.

### Hidratação

- Fixar o fuso em `America/Sao_Paulo` e o relógio em `2026-11-27 01:30:00 UTC` (26/11 às 22h30 locais). Gravar as fixtures com horários explícitos em UTC. Registros de 200 ml às 10h e 300 ml às 22h do dia 26 no fuso do sistema entram no total, e um registro de 150 ml às 23h locais do dia 25 fica de fora. Verificar `date = 2026-11-26` e `total_ml = 500` sem enviar `date`.
- Consultar `date=2026-11-25` com as mesmas fixtures e verificar `date = 2026-11-25` e `total_ml = 150`.
- Em um teste de fronteira com `date=2026-11-26`, usar registros exatamente em `2026-11-26 03:00:00 UTC` e `2026-11-27 03:00:00 UTC`. O primeiro entra e o segundo fica de fora.
- No cenário de 500 ml às 22h30 locais, usar um residente ativo com prescrição ativa e meta de 1.000 ml. Confirmar que o alerta de hidratação desse residente está presente no dashboard e que seu `total_ml_today` é igual aos 500 ml do total diário.
- Atualizar o teste `calculates the daily hydration total accurately` de `CaregiverIngestionHydrationApiTest.php` para usar relógio, fuso e instantes fixos. Fixar esses mesmos elementos nas demais asserções de total que dependem da data, incluindo o teste de isolamento em `Nutrition/MultiTenantIsolationTest.php`. Evitar o horário aleatório padrão da factory nessas asserções.
- Policy, isolamento e `RecordAccessed` do endpoint continuam cobertos.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [x] Consolidado, exceções e etiquetas da cozinha consideram só residentes ativos.
- [x] O total diário de hidratação do cuidador e o do dashboard usam o mesmo dia local, inclusive quando a data em UTC já é a do dia seguinte.
- [x] Uma consulta com `date` inclui a meia-noite local da data solicitada e exclui a meia-noite local seguinte.
- [x] Testes e Pint passam.

## Fora do escopo

- Encerrar ou suspender a prescrição automaticamente ao mudar o status do residente.
- Mudanças no frontend (a tela do cuidador já chama o endpoint sem `date`).
- Outros relatórios que usem dia em UTC (listar no PR, se houver).
