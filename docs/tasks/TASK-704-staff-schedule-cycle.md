# Prompt para agente de IA — TASK-704

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12 (`./vendor/bin/pint --test`)

Pressupostos já resolvidos (não refaça, não questione): `StaffShift` com CRUD e salvamento semanal em lote (TASK-701) e o serviço de cobertura e cópia de escalas (TASK-702). Respeite estritamente o `AGENTS.md`: **código, enums, colunas, validações e mensagens de erro 100% em inglês**.

Esta é a **quarta tarefa do módulo de Escala de Funcionários (Staff Schedule)**. Ela corrige uma lacuna das tarefas 701 e 702 e deve ser concluída **antes** da tela da TASK-703.

## O que faltou: a escala 12x36 não estava coberta

### O problema

As tarefas 701 e 702 modelaram a escala como uma **grade semanal fixa**: cada bloco pertence a um `day_of_week` (0 a 6) e a mesma grade se repete **toda semana**. Isso atende escalas como **5x2** e **6x1**, mas **não atende a escala 12x36**.

Na 12x36 o funcionário trabalha 12 horas e folga 36, ou seja, **trabalha dia sim, dia não**. Como a semana tem 7 dias (número ímpar), os dias de trabalho **se invertem a cada semana**:

| | Dom | Seg | Ter | Qua | Qui | Sex | Sáb |
|---|---|---|---|---|---|---|---|
| **Semana A** | trabalha | folga | trabalha | folga | trabalha | folga | trabalha |
| **Semana B** | folga | trabalha | folga | trabalha | folga | trabalha | folga |

O padrão só se repete a cada **14 dias**. Uma grade Dom–Sáb única não consegue representar isso: ela mostraria, por exemplo, segunda, quarta e sexta **todas as semanas**, o que está errado. O cálculo de cobertura da TASK-702 herdava o mesmo erro.

### Como a lacuna foi identificada

Ao validar o desenho da tela (TASK-703) com um caso real: a Joana, em escala 12x36, entra às 07h e sai às 19h, com faixas de horário de trabalho e pausas dentro do dia:

| Horário | Tipo |
|---|---|
| 07:00–10:00 | trabalho |
| 10:00–10:30 | pausa |
| 10:30–12:00 | trabalho |
| 12:00–13:00 | pausa (almoço) |
| 13:00–16:30 | trabalho |
| 16:30–16:45 | pausa (descanso) |
| 16:45–19:00 | trabalho |

Os horários de **um dia** já cabiam no modelo (blocos `work` e `break` em sequência). O que **não cabia** era a **alternância entre semanas**.

## Tarefa: TASK-704 — Ciclo de escala de 1 ou 2 semanas (5x2, 6x1 e 12x36)

### Objetivo

Passar a representar escalas que se repetem a cada **1 semana** (5x2, 6x1, que continuam funcionando exatamente como antes) ou a cada **2 semanas** (12x36), mantendo o isolamento por `facility_id`, a detecção de sobreposição e a proteção contra gravações concorrentes.

### Como a 12x36 é incorporada ao projeto

Cada funcionário passa a ter um **ciclo de escala**: a duração do padrão que se repete e uma data de referência. Cada bloco passa a dizer **de qual semana do ciclo** ele é.

1. **Ciclo de 1 semana** (padrão, sem configuração): como nas tarefas 701/702. Todo bloco tem `week_index = 0`.
2. **Ciclo de 2 semanas** (12x36): os blocos têm `week_index` 0 ou 1 (Semana A e Semana B). A **data âncora** define qual é a semana A: a semana (de domingo a sábado) que contém a data âncora é a semana 0, a seguinte é a 1, a outra volta a ser a 0, e assim por diante (inclusive para datas anteriores à âncora).
3. Exemplo da Joana: domingo, terça, quinta e sábado na semana 0, e segunda, quarta e sexta na semana 1, cada dia com os sete blocos da tabela acima.

Para saber se alguém trabalha numa data específica, resolve-se a semana do ciclo daquela data e filtram-se os blocos com aquele `week_index` e aquele dia da semana.

### Modelo de dados

**Nova tabela `staff_schedule_cycles`** (uma linha por funcionário fora do padrão de 1 semana; sem linha = ciclo de 1 semana)

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| facility_id | foreignId, constrained('facilities') | isolamento por instituição |
| user_id | foreignId, unique, constrained('users'), cascadeOnDelete | funcionário |
| cycle_weeks | unsignedTinyInteger, default 1 | duração do ciclo em semanas: `1` ou `2` |
| anchor_date | date, nullable | domingo que inicia a semana 0; obrigatório quando `cycle_weeks > 1`. Gravado sempre normalizado para o domingo da semana informada |
| timestamps |  |  |

**Alteração em `staff_shifts`**

| campo | tipo | observação |
| --- | --- | --- |
| week_index | unsignedTinyInteger, default 0 | semana do ciclo (base 0). Os blocos já existentes ficam com `0` e continuam válidos |

### Regras de negócio

* **Tamanho máximo do ciclo:** 2 semanas (`StaffCycle::MAX_WEEKS`). A semana começa no domingo, como `day_of_week`.
* **`week_index` deve ser menor que `cycle_weeks`** do funcionário.
* **Sobreposição (`StaffShiftOverlap`):** a linha do tempo passa a ser circular sobre o **ciclo inteiro**, não só sobre uma semana.
  * O mesmo horário no mesmo dia da semana A e da semana B **não** conflita (é exatamente a 12x36).
  * Um plantão noturno do último dia do ciclo invade a manhã do primeiro dia do ciclo seguinte (sábado da semana B invade o domingo da semana A).
  * Mantêm-se as regras anteriores: blocos pausados não conflitam; `break` só conflita com `break`; `work` e `on_call` conflitam entre si.
* **Encurtar o ciclo** (de 2 para 1 semana) é recusado enquanto o payload ainda tiver blocos da semana B. Quem encurta remove esses blocos **no mesmo salvamento**.
* **Ciclo de 2 semanas exige data âncora.**
* **Concorrência:** salvar a grade, o ciclo, criar/editar blocos e copiar escalas continuam serializados por uma trava na linha do funcionário, e a checagem de conflito acontece dentro dela.

### Contrato da API

**Salvar a grade e o ciclo (alterado):** `PUT /api/users/{user}/weekly-schedule`

Aceita, além de `blocks`, os campos opcionais `cycle_weeks` (1 ou 2) e `anchor_date` (`Y-m-d`). Se omitidos, mantém-se o ciclo atual. Grade e ciclo são gravados na **mesma transação**. Cada bloco aceita `week_index` (padrão 0).

```json
{
  "cycle_weeks": 2,
  "anchor_date": "2026-11-15",
  "blocks": [
    { "day_of_week": 0, "week_index": 0, "start_time": "07:00", "end_time": "10:00", "block_type": "work" },
    { "day_of_week": 0, "week_index": 0, "start_time": "10:00", "end_time": "10:30", "block_type": "break", "notes": "Rest" },
    { "day_of_week": 1, "week_index": 1, "start_time": "07:00", "end_time": "10:00", "block_type": "work" }
  ]
}
```

A resposta traz a grade em `data` (agora com `week_index` em cada bloco) e o ciclo em `meta.cycle`.

**Ler o ciclo (novo):** `GET /api/users/{user}/schedule-cycle`

```json
{ "data": { "user_id": 12, "cycle_weeks": 2, "anchor_date": "2026-11-15", "current_week_index": 1 } }
```

Sem ciclo configurado devolve `cycle_weeks: 1`, `anchor_date: null`, `current_week_index: 0`. Permissões: `admin` e `nurse` leem o de qualquer funcionário da instituição; `caregiver`, `nutritionist` e `kitchen` só o próprio; `familiar` e outra instituição recebem 403.

**Blocos individuais (alterado):** `POST` e `PUT /api/staff-shifts` aceitam `week_index`, validado contra o ciclo do funcionário. `GET /api/staff-shifts` ganha o filtro `week_index`.

**Cobertura (alterado):** `GET /api/staff/coverage`

* Novo parâmetro `date` (`Y-m-d`): cada funcionário é contado conforme a semana do **seu** ciclo naquela data. A resposta inclui `date`.
* `day_of_week` sem `date` passa a significar esse dia **da semana atual**. Sem nenhum dos dois, usa-se hoje.
* `date` e `day_of_week` juntos devem concordar entre si.
* Continua valendo: o bloco conta no dia em que **começa**.

**Cópia (alterado):** `POST /api/staff/copy-schedule`

* **Escala inteira:** o destino substitui os blocos e adota o **ciclo** da origem. O parâmetro opcional `anchor_date` define a semana 0 do destino, para dar ao colega a **alternância oposta** (um trabalha quando o outro folga). Por padrão usa a âncora da origem.
* **Um único dia:** só vale entre funcionários com a **mesma duração de ciclo** (senão 422); copia o dia nas semanas do ciclo, preservando `week_index`. `anchor_date` não é aceito nesse caso.
* A resposta traz o ciclo do destino em `meta.cycle`.

### Escopo (implementado)

1. Migrations: `staff_schedule_cycles` e `week_index` em `staff_shifts`.
2. Model `StaffScheduleCycle` (+ factory) com normalização da âncora para domingo; relação `User::scheduleCycle()`; `week_index` em `StaffShift`.
3. `App\Support\StaffCycle` (cálculo da semana do ciclo, imune a fuso/horário de verão) e `StaffShiftOverlap` com ciclo.
4. `StaffShiftService`: ciclo atual, resumo do ciclo, validação de `week_index`, sincronização de grade + ciclo.
5. `StaffCoverageService`: `getCoverageForDate()` (o `getDailyCoverage()` permanece como atalho para o dia da semana atual); cópia com ciclo.
6. Requests, Resource, Policy (`viewCycle`), Controller e rotas (`GET /api/users/{user}/schedule-cycle`).
7. Testes Pest em `tests/Feature/Staff/StaffCycleTest.php`, usando o caso real da Joana (12x36 com pausas e almoço).

### Critérios de aceite

* [x] `docker compose exec api php artisan test` — todos os testes passam, inclusive os de 701/702 sem alteração.
* [x] `docker compose exec api ./vendor/bin/pint --test` — código 100% aderente ao PSR-12.
* [x] Uma escala 12x36 pode ser salva (grade + ciclo) numa única chamada e devolve os mesmos dados ao ser lida.
* [x] A cobertura de uma data conta o funcionário 12x36 apenas nos dias da semana certa do ciclo.
* [x] Escalas 5x2 e 6x1 existentes continuam funcionando sem nenhuma migração de dados.

### O que NÃO fazer nesta tarefa

* Não crie telas Vue (a grade com **Semana A / Semana B** é tratada na TASK-703).
* Não implemente exceções por data (folgas pontuais, trocas de plantão, feriados) nem períodos de vigência da escala.
* Não implemente ciclos com mais de 2 semanas.
* Não calcule conformidade trabalhista (CLT, acordo coletivo): os totais de horas são informativos.

### Limites conhecidos

* O ciclo cobre 1 ou 2 semanas. Escalas com ciclos maiores exigiriam aumentar `StaffCycle::MAX_WEEKS` e revisar as validações.
* A escala continua sendo um **modelo recorrente**: não existe calendário com datas materializadas. A pergunta "quem trabalha neste dia?" é respondida calculando a semana do ciclo da data.
* A cobertura atribui o plantão noturno ao dia em que ele **começa**; não conta a madrugada seguinte como cobertura efetiva.

### Entrega

Prepare as alterações para commit seguindo Conventional Commits (`feat: add 2-week schedule cycles (12x36) to staff shifts, coverage and copy`) e aguarde aprovação antes de commitar/pushar.

branch: `feature/TASK-704-staff-schedule-cycle`

---
