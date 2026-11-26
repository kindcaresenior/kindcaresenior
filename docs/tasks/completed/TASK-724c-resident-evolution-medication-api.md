# TASK-724c — Relatório de Evolução do Residente (API): medicação no período

**Status:** Concluída\
**Branch:** `feature/TASK-724c-resident-evolution-medication-api`\
**Referências:** [TASK-724a](TASK-724a-resident-evolution-overview-api.md), relatório de adesão (`MedicationAdherenceReportService`).\
**Template:** [desktop](../assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](../assets/TASK-724-relatorio-evolucao-residente-mobile.html), bloco 4 ("Medicação no período", versão mobile).

## Objetivo

Resumir as doses do residente no período: administradas, canceladas com o motivo e não administradas, mais o uso de medicamentos "se necessário".

## Endpoint `GET /api/reports/resident-evolution/medication`

Usa o contrato comum da TASK-724a: request, período, policy e auditoria.

```json
{
  "data": {
    "period": { "...": "igual à TASK-724a" },
    "scheduled": {
      "administered": 186,
      "cancelled": 4,
      "not_administered": 2,
      "cancellations": [{ "scheduled_at": "...", "medication": "Losartana 50 mg", "reason": "Residente recusou" }]
    },
    "as_needed": [{ "medication": "Dipirona 500 mg/ml", "times": 5 }]
  }
}
```

### Regras

- **Doses previstas** (`scheduled`): `MedicationSchedule` do residente com `scheduled_at` no período e prescrição do tipo `fixed`.
  - `administered`: status `administered`;
  - `cancelled`: status `cancelled`. `cancellations` lista até 20, do mais recente ao mais antigo, com o texto de `notes` como motivo;
  - `not_administered`: status `pending` ou `late` com `scheduled_at` **já vencido**. Doses futuras do período não contam.
- **Não existe status "recusada"**: recusa é um cancelamento com motivo. Não inventar o status.
- **"Se necessário"** (`as_needed`): doses `administered` de prescrições do tipo `sos` com **`administered_at`** no período (o instante real da dose). Hoje `administerPrn` grava `scheduled_at` e `administered_at` iguais, mas a regra depende só de `administered_at`. As doses são agrupadas pelo medicamento (nome e dosagem), da mais usada à menos usada, com empate desfeito pelo nome. Essas doses **não** entram nos contadores de `scheduled`.
- Medicamento com exclusão lógica continua aparecendo pelo nome.
- Prescrição excluída depois não apaga o histórico: as doses dela continuam nos contadores e em `as_needed`.

## Testes (Pest)

- Contadores por status; pendente futura fora de `not_administered`; `late` vencida dentro.
- Doses `sos` fora dos contadores e agrupadas em `as_needed`; dose `sos` com `administered_at` dentro e `scheduled_at` fora do período (montada no teste) entra.
- Limite e ordem de `cancellations`.
- Isolamento e auditoria.

## Critérios de aceite

- [x] Os contadores seguem as regras acima, sem status "recusada" inventado, e as doses "se necessário" ficam separadas.
- [x] `php artisan test` e `pint --test` passam.

## Fora do escopo

- Tela (TASK-724f).
- Status próprio de recusa de dose.
