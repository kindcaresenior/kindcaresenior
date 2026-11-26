# TASK-724g — Relatório de Evolução do Residente: exportação CSV

**Status:** Concluída\
**Branch:** `feature/TASK-724g-resident-evolution-export`\
**Referências:** [TASK-722a](TASK-722a-nursing-evolution-report-api.md) (`CsvReportExporter`, proteção contra fórmulas).

## Objetivo

Exportar as aferições do residente no período, para quem precisa levar os números a uma planilha ou ao médico. API e botão da tela numa task só, porque os dois são pequenos.

## API: `GET /api/reports/resident-evolution/export`

- Usa o contrato comum da TASK-724a: request, período, policy e validade. `RecordAccessed` com ação `export` e `residentId`.
- Uma linha por registro, em ordem crescente de data, juntando dois tipos:
  - `vital_signs`: **todas** as aferições estruturadas do período, inclusive as que têm só glicemia ou só temperatura. A exportação usa o filtro comum (residente, período, validade) e **não** herda a seleção "com PA ou FC" do gráfico da TASK-724b;
  - `weight`: as pesagens `valid` do período. As marcadas como erro ficam fora.
- Colunas:
  - identificação do registro: `type`, `measured_at` (com o offset do fuso), `resident_id`, `resident_name`;
  - sinais vitais: `systolic`, `diastolic`, `heart_rate`, `temperature`, `oxygen_saturation`, `respiratory_rate`, `blood_glucose`;
  - peso: `weight_kg`, `height_cm`, `bmi`, `is_estimated`;
  - autor: `recorded_by` e `recorded_by_name` (ID e nome, como `author_id`/`author_name` no CSV de evoluções).
  - Colunas que não se aplicam ao tipo ficam vazias.
- Arquivo `resident-evolution-<resident_id>-<to>.csv`, via `CsvReportExporter::download()`.

## Tela

- Botão "Exportar CSV" no topo (TASK-724d), desativado sem residente, durante o carregamento ou com erro, reutilizando `downloadReportCsv`.

## Testes

- Pest:
  - ordem e tipos;
  - aferição só com glicemia e outra só com temperatura presentes no CSV, embora fora do gráfico de PA/FC;
  - peso marcado como erro fora;
  - colunas vazias por tipo;
  - fuso;
  - isolamento e auditoria.
- Vitest: botão, estados e erro de exportação.

## Critérios de aceite

- [x] O CSV tem só os registros válidos do residente no período.
- [x] `php artisan test`, `pint --test`, `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- PDF e impressão.
