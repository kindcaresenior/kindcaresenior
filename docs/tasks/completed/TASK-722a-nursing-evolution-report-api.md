# TASK-722a — Relatório de Evoluções de Enfermagem (API)

**Status:** Concluída (mergeada na `develop`, `3f643f4`)  
**Branch:** `feature/TASK-722a-nursing-evolution-report-api`  
**Referências:** [Módulo de Relatórios](../../modules/reports.md), [TASK-312 — Relatórios](TASK-312-reports-module.md), [TASK-719 — Evolução Diária](TASK-719-daily-nursing-evolution.md), [TASK-720 — Sinais vitais na API](TASK-720-vital-signs-api.md).  
**Continuação:** [TASK-722b — tela do relatório](../TASK-722b-nursing-evolution-report-web.md), que depende desta task.

## Objetivo

Expor a consulta das evoluções de enfermagem (`NursingNote`) registradas na unidade ao longo de um período, com resumo, listagem paginada e exportação CSV do índice de registros. A fonte inclui as notas do formulário rápido (TASK-719) e da ficha do residente. Esta task cobre só o backend: a tela e a liberação do hub no frontend ficam na TASK-722b.

**Reutilizar** o padrão de API/CSV da TASK-312 (`Reports/*Controller`, `Reports/*Request`, `Reports/*Service`, `CsvReportExporter`), a policy `ReportPolicy` e o contrato de sinais vitais da TASK-720 (`VitalSignResource`, status `none`/`recorded`/`removed`).

## Filtros e validação

- `from` e `to` em `YYYY-MM-DD`, `resident_id` (opcional), `shift` (opcional, um valor de `Shift::values()`: `morning`, `afternoon`, `night`) e `page`. O tamanho da página é **fixo em 25**; `per_page` não é aceito.
- **Fuso do relatório:** `SystemSettingsService::timezone()`. A `DateRangeRequest` atual usa `now()` e `startOfDay()`/`endOfDay()` no fuso da aplicação, então o request novo **não pode herdar esse cálculo sem sobrescrever**:
  - sem `from`/`to`, o padrão são os últimos 30 dias, incluindo hoje, com "hoje" calculado em `now($tz)`;
  - o limite inicial é `from 00:00` no fuso do relatório e o final é `to + 1 dia 00:00` no mesmo fuso, **exclusivo** (`recorded_at >= inicio AND recorded_at < fim`); os dois são convertidos para UTC antes da consulta.
- **Período máximo: 366 dias de calendário contando os dois extremos**, ou seja, erro quando `from->diffInDays(to) > 365`. A `DateRangeRequest` aceita hoje até 367 dias inclusivos (`> 366`). Não alterar a base nesta task: registrar a divergência numa issue para os demais relatórios.
- Retornam 422: data em formato inválido, `to` anterior a `from`, período acima do limite, `shift` fora do enum, `resident_id` não inteiro, inexistente, de outra unidade **ou com exclusão lógica**. Os quatro últimos casos de `resident_id` devem dar a mesma resposta. A regra `Rule::exists('residents', 'id')->where('facility_id', …)` usada nos outros relatórios não filtra excluídos: acrescentar `->whereNull('deleted_at')`.
- Mensagens de validação em inglês (AGENTS.md).

## Regras da consulta

- Uma linha por evolução, ordenada por `recorded_at DESC, id DESC`.
- Escopo: notas cujo residente pertence à unidade do usuário (`whereHas('resident', facility_id)` ou join), com `facility_id` **sempre** derivado do usuário autenticado. `facility_id` enviado na query é ignorado.
- Incluir residentes inativos ou desligados que tenham notas no período. Excluir notas com exclusão lógica e notas de residentes com exclusão lógica.
- Resumo `total_notes` e `residents_with_notes` (residentes distintos), calculado por agregação no banco (`COUNT`, `COUNT(DISTINCT resident_id)`) com os mesmos filtros da listagem, valendo para todas as páginas.
- Relações da página carregadas em lote: `resident` (só `id` e `name`), `author` **com `withTrashed()`** e `vitalSign` **com `withTrashed()`**. Sem o `withTrashed()` no autor, uma pessoa desligada aparece como "autor indisponível" mesmo com o nome no banco. Sem ele nos sinais, o status `removed` nunca é devolvido (o `NursingNoteController` já carrega assim).
- `nursing_notes.author_id` é obrigatório e a chave estrangeira é `restrictOnDelete`, então um autor não pode ser excluído fisicamente enquanto tiver notas. O caso real é o autor com **exclusão lógica**, que continua aparecendo com o nome. `author: null` fica só como fallback defensivo na resource, sem cenário de integração.

## Endpoints

### `GET /api/reports/nursing-evolutions`

```json
{
  "data": {
    "period": { "from": "2026-10-26", "to": "2026-11-24", "timezone": "America/Sao_Paulo" },
    "summary": { "total_notes": 123, "residents_with_notes": 18 },
    "rows": [
      {
        "id": 10,
        "recorded_at": "2026-11-24T09:15:00-03:00",
        "shift": "morning",
        "resident": { "id": 3, "name": "..." },
        "author": { "id": 7, "name": "..." },
        "note": "...",
        "vital_signs": { "...": "contrato de VitalSignResource" },
        "vital_signs_status": "recorded"
      }
    ],
    "pagination": { "current_page": 1, "last_page": 5, "per_page": 25, "total": 123 }
  }
}
```

- `period` traz as datas **efetivas**, inclusive quando a request veio sem `from`/`to`. A TASK-722b usa esses valores na primeira carga, em vez de calcular "hoje" no navegador.
- `recorded_at` vai em ISO 8601 com o offset do fuso do relatório.
- Criar uma resource própria para a linha, por exemplo `NursingEvolutionReportRowResource`. O `NursingNoteResource` expõe `deleted_at`, `created_at`, `updated_at` e `resident_id`, que a linha não usa. A regra do `vital_signs_status` (`none`/`recorded`/`removed`) deve ficar num lugar só, chamado pelas duas resources, sem cópia.

### `GET /api/reports/nursing-evolutions/export`

- Mesmos filtros, escopo, ordem e autorização da listagem.
- Percorrer todas as linhas em lotes de 500 com **paginação por chave** sobre `(recorded_at, id)`: cada lote pega `recorded_at < último OR (recorded_at = último AND id < último_id)`. Não usar `chunk()`/`lazy()` por offset, que duplica ou pula linhas se alguém registrar uma evolução retroativa durante a exportação. `lazyById()` não serve porque a ordem não é só por `id`.
- Reutilizar `CsvReportExporter::download()`. Arquivo `nursing-evolutions-<to>.csv`.
- Colunas, nesta ordem: `note_id`, `recorded_at`, `resident_id`, `resident_name`, `shift`, `author_id`, `author_name`. O arquivo é o **índice** dos registros: a descrição, a avaliação e os sinais vitais ficam só na leitura da tela.
- `recorded_at` convertido com `->setTimezone($tz)` **antes** de entrar na linha. O exporter formata a data no fuso que ela já tem, e o Eloquent a entrega em UTC.
- Sem resultados, devolver só o cabeçalho (com o BOM).

### Proteção contra fórmulas no CSV (`CsvReportExporter`)

O exporter não escapa células hoje, então um nome como `=HYPERLINK(...)` vira fórmula ao abrir no Excel ou no LibreOffice. Corrigir no próprio exporter, valendo para todos os relatórios:

- Só para valores `string`: prefixar com `'` quando o valor começa com tab (`\t`), CR (`\r`) ou LF (`\n`), ou quando o primeiro caractere depois de espaços e caracteres de controle iniciais (U+0000–U+001F) é `=`, `+`, `-` ou `@`. Exemplos: `=1+1`, ` =1+1`, `\t@SUM(A1)`.
- `int`, `float`, `bool`, `null` e datas não mudam, então os números negativos dos outros relatórios continuam números.
- A neutralização acontece **antes** do `fputcsv`, que continua aplicando as aspas e o escape. As duas camadas juntas precisam manter cada valor numa única célula literal.
- **Testes do exporter**, em dois níveis, porque a mudança afeta os cinco relatórios:
  - unitário da transformação: cada caractere de risco, com e sem espaços e controles antes, e os tipos que não mudam;
  - **sobre o arquivo gerado**: gravar uma linha com textos que tenham fórmula com espaço ou controle inicial, aspas (`"`), o delimitador (`;`) e quebras de linha (`\n`, `\r\n`), ler o CSV de volta com `str_getcsv`/`fgetcsv` usando o mesmo delimitador e conferir que o número de células e de linhas não mudou e que cada célula contém o valor literal com o `'` só onde deve.
- Rodar os testes dos quatro relatórios existentes para confirmar que nada mudou neles.

## Autorização e auditoria

- `ReportPolicy::viewNursingEvolutions`: `admin`, `nurse` e `caregiver`, com unidade vinculada. `head_nurse` entra pelo papel `nurse`. Usar a mesma ability no `authorize()` do FormRequest dos dois endpoints, como os outros relatórios.
- Incluir `caregiver` em `ReportPolicy::viewAny` para o acesso ao hub. Não mexer nas abilities dos demais relatórios: `caregiver` continua recebendo 403 em ocupação, adesão, estoque e nutrição.
- Controller fino: Request → Service → Resource/Exporter. Nenhum `hasRole()` no controller.
- Emitir `RecordAccessed` com `modelClass: 'report.nursing-evolutions'`, `modelId: null`, `residentId: null`, o usuário autenticado e ação `view` (listagem) ou `export`, no mesmo padrão dos quatro controllers de relatório. Usar o listener de auditoria existente; não criar evento novo.

## Testes (Pest)

- **Filtros e limites:** padrão de 30 dias, 7/30/90 dias, período de 366 dias aceito e de 367 recusado; `from = to`; período sem registros; nota exatamente na meia-noite local (incluída no dia certo) e um caso em que o dia local atravessa outra data em UTC (por exemplo `America/Sao_Paulo`, nota às 22h locais).
- **422:** data inválida, período invertido, período acima do limite, `shift` inválido, `resident_id` inexistente, de outra unidade e excluído, os três últimos com a mesma resposta.
- **Concordância:** listagem, resumo e CSV com o mesmo conjunto para os mesmos filtros, com mais de uma página (mais de 25 notas) e com notas no mesmo `recorded_at` (desempate por `id DESC`).
- **Corte do lote do CSV:** mais de 500 notas (por exemplo 510), com várias notas no mesmo `recorded_at` dos dois lados da posição 500. O CSV tem exatamente o total do resumo, nenhum `note_id` repetido, nenhum faltando, e a mesma ordem da listagem.
- **Escopo:** notas de outra unidade nunca aparecem nem entram nas contagens, mesmo com `facility_id` ou `resident_id` manipulados; residente inativo aparece; nota excluída e residente excluído ficam fora.
- **Autor e sinais:** autor com exclusão lógica mostra o nome, na listagem e no CSV; status `none`, `recorded` e `removed` corretos, com `vital_signs: null` no `removed`.
- **Autorização:** 401 sem autenticação; 403 para usuário sem unidade e para `nutritionist`, `kitchen`, `familiar` e `doctor`; 200 para `admin`, `nurse`, `head_nurse` e `caregiver`; `caregiver` com 403 nos quatro relatórios existentes e 200 no hub (`viewAny`).
- **Auditoria:** `Event::fake()` + `assertDispatched(RecordAccessed::class, ...)` com `modelClass`, IDs nulos e ação `view`/`export`.
- **CSV:** cabeçalho, ordem das colunas, offset do fuso, arquivo só com cabeçalho quando vazio, e a proteção contra fórmulas verificada no arquivo gerado (ver acima).

## Critérios de aceite

- [ ] Listagem, resumo e CSV concordam para o mesmo conjunto de filtros, inclusive com mais de uma página, datas iguais, um período sem registros e mais de 500 notas (corte do lote do CSV sem duplicar nem omitir linhas).
- [ ] Os limites de data respeitam a meia-noite do fuso do sistema, inclusive quando o dia local atravessa outra data em UTC. O `period` da resposta traz as datas efetivas e o fuso.
- [ ] Datas inválidas, período invertido ou acima de 366 dias inclusivos, turno inválido e `resident_id` inexistente, de outra unidade ou excluído retornam 422.
- [ ] A API exige autenticação, bloqueia papéis fora da policy e usuários sem unidade, e não retorna conteúdo nem contagens de outra unidade.
- [ ] Notas e residentes excluídos ficam fora; evoluções de residentes inativos permanecem; autor desligado aparece com o nome; sinais removidos aparecem como `removed`.
- [ ] Consulta e exportação disparam `RecordAccessed`.
- [ ] O CSV neutraliza fórmulas em células de texto, inclusive com espaços ou controles iniciais, e aspas, delimitadores e quebras de linha continuam numa única célula literal no arquivo gerado. Os testes dos outros relatórios seguem passando.
- [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.

## Fora do escopo

- Tela, rota, card do hub e navegação do `caregiver` no frontend (TASK-722b).
- Corrigir o limite de 366 dias e o fuso da `DateRangeRequest` nos demais relatórios (abrir uma issue).
- Editar evoluções, calcular pendências históricas por dia, taxa de cumprimento, gráficos clínicos, PDF/XLSX.
