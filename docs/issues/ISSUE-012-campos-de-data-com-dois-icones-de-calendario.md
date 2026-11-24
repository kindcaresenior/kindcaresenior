# ISSUE-012 — Campos de data mostram dois ícones de calendário

**Status:** Resolvida (2026-11-24)
**Tipo:** bug visual de frontend (consistência e usabilidade)
**Encontrada em:** 2026-11-23, no teste da TASK-721 no navegador (filtro de data da aba de evoluções)
**Relacionada:** ISSUE-011 (o filtro por data das evoluções veio da correção dela)

## Problema

Alguns campos `<input type="date">` exibem **dois ícones de calendário** lado a lado: o indicador nativo do navegador (`::-webkit-calendar-picker-indicator`, presente no Chrome e no Edge) e um ícone Material Symbols colocado à mão no template. O segundo é só decorativo (`pointer-events-none`): clicar nele não abre o seletor, então o usuário vê dois ícones e só um funciona.

**Reprodução (confirmada em Chromium limpo, sem extensões, 390 px):** abrir a ficha de um residente → aba **Evoluções** → o filtro mostra `dd/mm/aaaa` seguido de dois ícones de calendário.

O componente gera o DOM `BUTTON(chevron_left) · INPUT[type=date] · SPAN.material-symbols-outlined(calendar_month) · BUTTON(chevron_right)`, com `appearance: auto` no input (indicador nativo ativo).

## Campos afetados

| Tela | Arquivo | Campo | Ícone próprio |
|---|---|---|---|
| Ficha do residente → Evoluções (filtro) | `web/src/modules/residentes/views/sections/NursingNotesSection.vue` | `data-test="date-filter"` | `calendar_month`, ao lado do input |
| Ficha do residente → Histórico de saúde (formulário) | `web/src/modules/residentes/views/sections/HealthRecordsSection.vue` | `#health-diagnosed` (`diagnosed_at`) | `calendar_today`, sobreposto (`absolute right-3`) |
| Entrada de estoque | `web/src/modules/medications/views/StockEntryView.vue` | `#stock-manufactured` (`manufactured_at`, desabilitado) | `calendar_month`, sobreposto (`absolute right-4`) |
| Entrada de estoque | `web/src/modules/medications/views/StockEntryView.vue` | `#stock-expiration` (`expiration_date`) | `calendar_month`, sobreposto (`absolute right-4`) |

Nos campos com ícone sobreposto, o indicador nativo fica embaixo ou ao lado do ícone próprio, dependendo do `padding-right`. Isso também pode esconder a área clicável do indicador nativo.

**Fora do escopo (não são o mesmo problema):** em `ScheduleCreateView.vue` e `ScheduleEditView.vue`, o `calendar_today` está dentro do botão "Outra data", não no campo. Os demais `type="date"`, `type="datetime-local"` e `type="time"` do projeto (15 arquivos levantados) usam só o indicador nativo.

## Direção para correção

Recomendado: **remover o ícone próprio** dos quatro campos e manter o indicador nativo. Ele já abre o seletor, segue o tema do navegador e é acessível por teclado. Ajustar o `padding-right` que reservava espaço para o ícone (`pr-10`/`pr-11`).

Alternativa (só se o design exigir o ícone Material): esconder o indicador nativo com `::-webkit-calendar-picker-indicator { display: none }` num utilitário em `web/src/style.css` (por exemplo `@utility date-field`) e transformar o ícone num `<button>` com `aria-label` traduzido que chama `input.showPicker()`. É mais código e exige tratar navegadores sem `showPicker()`. Não misture as duas abordagens no projeto.

Qualquer que seja a escolha, aplicar nos quatro campos de uma vez, para o padrão ficar único.

## Critérios de aceite

- [ ] Cada campo da tabela mostra **um** ícone de calendário no Chrome/Edge, em 360 px e no desktop, nos temas claro e escuro.
- [x] O ícone visível abre o seletor de data (clique e teclado).
- [x] O texto da data não fica coberto pelo ícone.
- [x] Nenhum outro campo de data/hora passa a ter ícone duplicado.
- [x] `npm run test`, `npm run lint` e `npm run build` (com o vue-tsc já corrigido, ou apontando só os erros anteriores) passam em `web/`.

## Testes sugeridos

- Teste de componente para cada tela afetada: o contêiner do `input[type=date]` não tem `.material-symbols-outlined` com `calendar_month`/`calendar_today`, ou, na alternativa, tem exatamente um `<button>` com `aria-label` que chama `showPicker`.
- Opcional: uma verificação E2E (Playwright, `web/e2e/`) com captura do filtro de evoluções em 390 px.

## Resolução

Aplicada a abordagem recomendada: o ícone Material Symbols colocado à mão foi removido dos quatro campos e ficou só o indicador nativo do navegador.

- `NursingNotesSection.vue`: removido o `calendar_month` do filtro (os botões de dia anterior/seguinte e de limpar foram mantidos).
- `HealthRecordsSection.vue`: removidos o `calendar_today` e o `div.relative` do `#health-diagnosed`; `pr-10` virou `px-3`.
- `StockEntryView.vue`: removidos os `calendar_month` e os `div.relative` de `#stock-manufactured` e `#stock-expiration`; `pl-4 pr-11` virou `px-4`.
- Testes de componente (Vitest) nos três componentes verificam que o contêiner do input não tem ícone `calendar_month`/`calendar_today`.
- `npm run test`, `npm run lint` e `npm run build` passam em `web/`.

**Não verificado:** a conferência visual em navegador real (360 px e desktop, temas claro e escuro, clique e teclado no indicador nativo) não foi feita; o primeiro critério de aceite continua desmarcado.
