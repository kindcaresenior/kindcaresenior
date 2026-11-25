# TASK-724a — Relatório de Evolução do Residente (API): identificação e resumo do período

**Status:** Concluída\
**Branch:** `feature/TASK-724a-resident-evolution-overview-api`\
**Referências:** [TASK-722a](TASK-722a-nursing-evolution-report-api.md) (período, fuso e padrão de relatório), [TASK-723a](TASK-723a-weight-api.md), [Módulo de Relatórios](../../modules/reports.md).\
**Template:** [desktop](../assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](../assets/TASK-724-relatorio-evolucao-residente-mobile.html) (blocos 1 e 2).

## Objetivo

Primeiro endpoint do relatório de um residente: a identificação e os cards do período. Os gráficos, a medicação e a exportação vêm nas tasks seguintes. A lista de evoluções reutiliza `GET /reports/nursing-evolutions?resident_id=` (TASK-722a), sem endpoint novo.

## Contrato comum (criado aqui e reutilizado pela 724b, 724c e 724g)

**Request:** `ResidentEvolutionReportRequest`, um FormRequest que não herda o cálculo de datas da `DateRangeRequest`:
- `resident_id` obrigatório; `from` e `to` em `YYYY-MM-DD`, com padrão nos últimos 30 dias, incluindo hoje;
- Quando só `to` é informado, o padrão inclui os 30 dias que terminam nessa data. Quando só `from` é informado, o período termina hoje.
- **máximo de 90 dias inclusivos** (o maior atalho da tela); acima disso, 422;
- `resident_id` inexistente, de outra unidade ou com exclusão lógica → 422, com a mesma resposta para os três casos. A regra de unidade fica na validação (`Rule::exists(...)->where('facility_id', ...)->whereNull('deleted_at')`), **fora da policy**, porque o `Gate::before` libera o `admin` sem olhar a unidade;
- `authorize()` usa `ReportPolicy::viewResidentEvolution`.

**Período:** um objeto de valor `ResidentEvolutionPeriod`, montado pelo request:
- traz `from`, `to`, `timezone` e `days`, mais `startUtc` (`from 00:00` local) e `endUtc` (`to + 1 dia 00:00` local, **exclusivo**);
- todos os endpoints filtram com `>= startUtc AND < endUtc` e devolvem o mesmo bloco `period`.

**Autorização e auditoria:** a mesma ability e o mesmo `RecordAccessed` (seção abaixo) em todos os endpoints. Só a ação muda: `view` ou `export`.

**Validade:** pesagens `entered_in_error` e sinais vitais com exclusão lógica nunca entram em nenhum endpoint.

## Endpoint `GET /api/reports/resident-evolution/overview`

```json
{
  "data": {
    "period": { "from": "2026-10-26", "to": "2026-11-24", "timezone": "America/Sao_Paulo", "days": 30 },
    "resident": {
      "id": 3, "name": "...", "birth_date": "1939-05-24", "age": 87,
      "room": "308-A", "wing": { "id": 2, "name": "Ala Sul" },
      "care_status": "stable", "photo_url": null,
      "emergency_contact": { "name": "...", "phone": "..." },
      "diagnoses": [{ "id": 1, "condition": "Hipertensão arterial sistêmica", "status": "active" }],
      "allergies": [{ "id": 4, "name": "Dipirona", "severity": "severe" }]
    },
    "summary": {
      "notes": { "total": 64, "per_day": 2.1 },
      "blood_pressure": { "avg_systolic": 124, "avg_diastolic": 82, "peak": { "systolic": 145, "diastolic": 95, "measured_at": "..." } },
      "blood_glucose": { "avg": 112, "min": 88, "max": 164 },
      "oxygen_saturation": { "avg": 97, "min": 94 },
      "weight": {
        "current": { "weight_kg": 57.5, "bmi": 23.0, "is_estimated": true, "measured_at": "..." },
        "change": { "weight_kg": -1.2, "percent": -2.0, "days": 30 }
      }
    }
  }
}
```

### Regras

- **Diagnósticos:** `HealthRecord` com categoria `diagnosis` e status `active` ou `in_monitoring`, sem exclusão lógica. Só o texto de `condition`.
- **Alergias:** as do residente, com o `severity` do pivot.
- **Contato:** `emergency_contact_name` e `emergency_contact_phone` do residente; `null` se vazios.
- **Idade:** anos completos na data atual do fuso do sistema.
- **Evoluções:** `total` com a mesma regra de escopo da TASK-722a filtrada pelo residente. `per_day` = total ÷ dias do período, 1 casa.
- **Sinais vitais:** só `VitalSign` estruturados e sem exclusão lógica, com `measured_at` no período. Notas antigas com sinais em texto não entram. Médias arredondadas para inteiro; cada sinal usa só as aferições em que ele foi preenchido. Sem aferições, o bloco vem `null`.
- **Pico da PA:** a aferição com a maior sistólica; empate pela maior diastólica e depois pela mais recente.
- **Valores ausentes:** cada bloco de sinais é `null` quando não tem valores. Se só uma das duas pressões tiver dados, a média da outra fica `null`. Datas de aferição são devolvidas em ISO 8601 UTC.
- **Peso:**
  - `current` = o registro `valid` mais recente com `measured_at` até o fim do período (pode ser anterior ao `from`); `null` se não houver;
  - `change`, conforme o número de pesagens `valid` **dentro** do período:
    - duas ou mais: a última do período menos a primeira do período;
    - exatamente uma: essa pesagem menos a última `valid` anterior ao `from`; `null` se não houver anterior;
    - nenhuma: `change = null`. O `current` (anterior ao período) aparece com a sua data, sem variação. O card mostra "Sem pesagem no período".
  - `days` = diferença em dias de calendário no fuso do sistema entre as duas pesagens. Pesagens no mesmo dia têm diferença de zero dias;
  - registros `entered_in_error` nunca entram.
- Nenhum rótulo clínico ("normal", "na meta") na resposta.

## Autorização e auditoria

- `ReportPolicy::viewResidentEvolution`: `admin`, `nurse`, `caregiver`, com unidade.
- `RecordAccessed` com `modelClass: 'report.resident-evolution'`, `modelId: null`, **`residentId` preenchido** e ação `view`.

## Testes (Pest)

- Período: padrão, 90 dias aceito, 91 recusado, fuso cruzando a meia-noite UTC.
- `resident_id` inválido, de outra unidade e excluído.
- Diagnósticos filtrados por categoria e status; alergias com gravidade.
- Médias, mínimo e máximo com sinais parcialmente preenchidos; pico com empate; sinais excluídos fora.
- Peso: os três casos de `change` (duas ou mais, uma com e sem anterior, nenhuma com `current` anterior ao período); registro marcado como erro ignorado, inclusive quando é o mais recente.
- Autorização, isolamento e auditoria.

## Critérios de aceite

- [x] Identificação e resumo corretos para o período e o residente.
- [x] Registros de peso marcados como erro nunca entram.
- [x] `php artisan test` e `pint --test` passam.

## Fora do escopo

- Gráficos (TASK-724b), medicação (TASK-724c), CSV (TASK-724g), telas (TASK-724d a 724f).
