# TASK-724b — Relatório de Evolução do Residente (API): séries dos gráficos

**Status:** Concluída\
**Branch:** `feature/TASK-724b-resident-evolution-charts-api`\
**Referências:** [TASK-724a](TASK-724a-resident-evolution-overview-api.md) (período, validação e policy).\
**Template:** [desktop](../assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](../assets/TASK-724-relatorio-evolucao-residente-mobile.html), bloco 3 (quatro gráficos).

## Objetivo

Entregar os dados dos quatro gráficos do relatório: pressão e frequência cardíaca, peso, hidratação por dia e aceitação das refeições por dia.

## Endpoint `GET /api/reports/resident-evolution/charts`

Usa o contrato comum da TASK-724a: request, período, policy e auditoria (ação `view`).

```json
{
  "data": {
    "period": { "...": "igual à TASK-724a" },
    "vital_signs": [
      { "measured_at": "...", "systolic": 120, "diastolic": 80, "heart_rate": 74 }
    ],
    "weight": [
      { "measured_at": "...", "weight_kg": 58.7, "is_estimated": false }
    ],
    "hydration": {
      "target_ml": 1500,
      "days_met": 22,
      "days": [{ "date": "2026-10-26", "total_ml": 1620, "logs": 4 }]
    },
    "meals": {
      "refusals": 4,
      "refusal_meal_types": ["lunch", "dinner"],
      "days": [{ "date": "2026-10-26", "acceptance_percent": 85, "logs": 5, "refusals": 0 }]
    }
  }
}
```

### Regras

- **Sinais vitais:** `VitalSign` estruturados do período, em ordem crescente de `measured_at`. Esta série alimenta só o gráfico de PA e FC, então traz só aferições com PA ou FC. A glicemia aparece nos cards (TASK-724a) e no CSV (TASK-724g), não aqui. Com 90 dias o volume é pequeno, então não precisa de amostragem.
- **Peso:** registros `valid` do período, em ordem crescente.
- **Hidratação:**
  - um item para **cada dia** do período, somando `HydrationLog.amount_ml` pelo dia local no fuso do sistema;
  - **dia sem lançamento ≠ dia com volume baixo:** `logs` traz o número de registros do dia. Dia sem lançamento vem com `total_ml: null, logs: 0`. Volume registrado vem com o total, mesmo que pequeno;
  - `target_ml` = `hydration_target_ml` da **prescrição vigente no fim do período**, com a mesma regra do relatório de nutrição (`NutritionReportService`, `valid_from`/`valid_until`), reutilizada e não copiada. Não usar a prescrição "ativa hoje" do dashboard: o relatório descreve o período escolhido. `null` sem prescrição vigente ou com meta zero. O limite do fim do período é comparado em UTC, o fuso de armazenamento: uma prescrição iniciada na noite do último dia local já vale;
  - `days_met` = dias com lançamento e `total_ml >= target_ml`; `null` sem meta. Dia sem lançamento conta como não atingido.
- **Refeições:**
  - um item para cada dia do período. `acceptance_percent` = média do peso de aceitação dos registros do dia, usando `IngestionAcceptance::weight()`, sem copiar a regra; `null` em dia sem registro;
  - `refusals` conta os registros `refused`; `refusal_meal_types` lista os tipos de refeição distintos das recusas, pela refeição prescrita.
- Nenhum rótulo clínico.

## Testes (Pest)

- Ordem e filtro das séries; sinais excluídos e pesos marcados fora.
- Hidratação: dia sem lançamento (`null`, `logs: 0`) diferente de dia com volume baixo; soma pelo dia local (registro às 22h locais); meta da prescrição vigente no fim do período, inclusive quando a atual é outra; meta ausente; `days_met`.
- Refeições: média de aceitação com os pesos atuais, dia sem registro com `null`, recusas e tipos.
- Isolamento e auditoria.

## Critérios de aceite

- [x] Séries completas por dia, no fuso do sistema.
- [x] Peso só com registros válidos.
- [x] `php artisan test` e `pint --test` passam.

## Fora do escopo

- Renderização dos gráficos (TASK-724e).
