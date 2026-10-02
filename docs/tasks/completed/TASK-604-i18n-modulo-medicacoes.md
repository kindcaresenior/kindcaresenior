# TASK-604

> **Status: concluída** — módulo de Medicações migrado para `vue-i18n`; `npm run test` (507), `npm run lint`, `npm run build` e `vue-tsc` verdes.

## Contexto do Projeto

Quarta fase da migração de idioma do frontend (plano em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). Depende da TASK-603, cujo `modules/residentes/messages.ts` é o **padrão de referência** para esta.

Pressupostos já resolvidos (não refaça, não questione):

- `web/src/i18n/` com `useLocale()` (`t`, `d`, `n`), `useTranslator()`, catálogos `common.*`/`errors.*` e o namespace do módulo de residentes já registrados nos **dois** idiomas.
- Valores de enum da API (`medication_form`, `prescription_type`, `frequency_type`, `status`, `location`) continuam em inglês; a chave de catálogo é o valor em inglês.
- `shared/errors.ts` traduz os 422; não reimplementar.

## Contexto de Produto

O módulo de Medicações tem a maior densidade de rótulo-derived: nome commercial/medication (`medication_name` na API), forma farmacêutica, via de administração, unidade de estoque, local de armazenamento, status da agenda e alertas de estoque. É também onde um mapa mistura **chave tradutível** com **ícone não tradutível** (`LOCATION_META`), o que quebra a tradução se for deixado como está.

## Objetivo

Migrar o texto do módulo **Medicações** (hub, agenda, farmácia, cadastro/edição de medicação e prescrição, cards e alertas), aplicando o padrão da TASK-603.

## Escopo

1. **`web/src/modules/medications/messages.ts`** com sub-namespaces por tela (`hub.*`, `schedule.*`, `pharmacy.*`, `form.*`, `cards.*`, `alerts.*`) e os status da agenda (`pending`, `administered`, `skipped`, `cancelled` — chave = valor da API).

2. **Registrar o namespace** em `catalogs/pt-BR/index.ts` e `catalogs/en/index.ts`.

3. **`constants.ts`**: `MEDICATION_FORM_LABELS` e `ADMINISTRATION_ROUTE_LABELS` (hoje `{ label: "Comprimido" }`) viram **mapas de chaves** (`Record<enum, string>`), e os chamadores traduzem com `t()`. Funções como `medicationFormLabel()`/`routeLabel()` passam a devolver a **chave**, não o texto — renomear para `medicationFormLabelKey()`/`routeLabelKey()` para deixar explícito.

4. **`MedicationPharmacyView.vue`**:
   - `LOCATION_META` quebra em **duas** estruturas: `LOCATION_ICONS: Record<string, string>` (ícone Material, não traduzido) e `LOCATION_LABEL_KEYS: Record<string, string>` (chave de catálogo).
   - `STOCK_UNIT_SHORT` vira mapa de chaves.

5. **`domain/stock.ts`**: hoje classifica e formata com locale fixo — mantém a **lógica** (regra de negócio pura, coberta por teste) e devolve **chaves/valores crus**; a formatação e o texto vão para o componente.

6. **Vistas/cards**: `MedicationsHubView.vue`, `ScheduleCreateView.vue`, `ScheduleEditView.vue`, `MedicationCreateView.vue`, `MedicationEditView.vue`, `MedicationPharmacyView.vue`, cards de medicação/prescrição e alertas de estoque. Datas/horários via `d()`/`n()` do `useLocale()`.

7. **Testes**: ajustar asserções que deixem de bater; cobrir o mapa de status da agenda e a troca de idioma nos cards.

## Critérios de Aceite

- [x] Nenhum literal de texto visível em `modules/medications/`
- [x] Nenhum mapa mistura chave tradutível com dado não tradutível (`LOCATION_META` separado)
- [x] Trocar o idioma troca hub, agenda e farmácia sem reload
- [x] `domain/stock.ts` não formata data nem monta frase traduzida (lógica pura, texto no componente)
- [x] Paridade pt-BR/en verde; `npm run test`, `npm run lint` e `npm run build` passam

## O que NÃO fazer nesta tarefa

- Não mexer em `modules/residentes`, `modules/users`, `modules/funcionarios`, `modules/home`
- Não alterar regras de negócio de estoque/estoque mínimo (só o texto e a formatação saem do `.ts`)
- Não traduzir valores de enum da API nem mexer em `api/`
- Não reformular o layout da farmácia/agenda (só trocar literais por `t()`)
- Não criar componentes novos para "melhorar" a i18n — o objetivo é migração, não redesign

## Entrega

PR com o título `TASK-604: i18n do módulo de Medicações`.

branch: `feat/i18n`