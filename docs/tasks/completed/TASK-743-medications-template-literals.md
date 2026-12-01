# TASK-743 — Textos fixos nas telas de medicamentos

**Status:** Concluída (mergeada na `develop`, `e249ea3`).\
**Branch:** `fix/TASK-743-medications-template-literals`\
**Depende de:** [TASK-740](TASK-740-employee-list-server-side.md), já mergeada na `develop` (é ela que passa a varrer os templates).\
**Referências:** `web/src/modules/medications/views/MedicationsView.vue`, `web/src/modules/medications/views/MedicationsHubView.vue`, `web/src/modules/medications/messages.ts`, `web/src/test/literal-scan.test.ts` (`KNOWN_TEMPLATE_LITERALS`).

## Contexto

Na TASK-740, a varredura de textos fixos passou a ler os nós de texto dos templates `.vue`. Ela encontrou quatro textos fixos nas telas de medicamentos. Ficaram registrados como débito em `KNOWN_TEMPLATE_LITERALS`, para que o CI continue verde e qualquer texto novo já falhe (decisão de 2026-11-30).

| Arquivo | Texto | Observação |
|---|---|---|
| `MedicationsView.vue` | "Próximas Horas" | Título do bloco, depois do ícone `schedule`. |
| `MedicationsHubView.vue` | "{{ pendingSchedules }} Pendentes Hoje" | Tem número: precisa de plural. |
| `MedicationsHubView.vue` | "{{ lateSchedules.length }} alertas" | Tem número: precisa de plural. |
| `MedicationsHubView.vue` | "{{ pharmacyKpi.total }} Fármacos Ativos" | Tem número: precisa de plural. |

## Escopo

- Levar os quatro textos para `modules/medications/messages.ts`, em pt-BR e en.
- Os três textos com número usam o plural do vue-i18n (`t(key, count)`), com o número dentro da mensagem.
- Remover as duas entradas de `KNOWN_TEMPLATE_LITERALS` em `literal-scan.test.ts`. A lista fica vazia; se não houver outro uso, ela pode sair do arquivo.

## Testes

- Vitest das duas telas: os textos aparecem em pt-BR e em en, com singular e plural (0, 1 e 2).
- `literal-scan.test.ts` verde sem as entradas de débito.
- Paridade pt-BR/en (`locales.test.ts`).

### Comandos

`npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] As telas de medicamentos não têm texto fixo no template.
- [ ] `KNOWN_TEMPLATE_LITERALS` não tem entradas de medicamentos.

## Fora do escopo

- Outros textos das telas de medicamentos que já estão no catálogo.
