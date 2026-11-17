# TASK: Adicionar Unidade de Ponta de Dedo (UPD/FTU) e Unidades de Medicamentos no Backend e Frontend

## Contexto e Objetivo
Precisamos enriquecer as opções de unidades de medida e dispensação de medicamentos (`stock_unit`) e os auxiliares de dosagem clínica no KindCareSenior. 
A principal adição é a **Unidade de Ponta de Dedo (UPD / FTU - Fingertip Unit)**, padrão ouro para dosagem de pomadas e cremes dermatológicos em idosos, juntamente com unidades essenciais em geriatria (tubo, adesivo transdérmico, cápsula, frasco, puff inalatória e UI).

---

## 1. Escopo no Backend (`api/`)

1. **Validação e Seeders (`api/app/Http/Requests/StoreMedicationRequest.php` e `UpdateMedicationRequest.php`)**:
   - Garantir que `stock_unit` aceite até 50 caracteres (já é `string, max:50`), mantendo compatibilidade com as novas chaves:
     `['tablet', 'capsule', 'drops', 'ml', 'ampoule', 'sachet', 'tube', 'bottle', 'puff', 'patch', 'suppository', 'iu', 'ftu', 'box']`.
2. **Database Seeds / Factory (`api/database/`)**:
   - Em `MedicationFactory.php`, atualizar a lista de unidades fakes para incluir as novas opções.
   - Opcional: nos seeders com pomadas (ex: Sulfadiazina de Prata e Nistatina), ajustar `stock_unit` para `'tubos'` ou `'ftu'`.

---

## 2. Escopo no Frontend (`web/`)

### A. Constantes (`web/src/modules/medications/constants.ts`)
1. Atualizar `STOCK_UNIT_OPTIONS`:
   - Adicionar:
     - `{ value: "capsule", labelKey: "medications.stockUnit.capsule" }`
     - `{ value: "tube", labelKey: "medications.stockUnit.tube" }`
     - `{ value: "bottle", labelKey: "medications.stockUnit.bottle" }`
     - `{ value: "puff", labelKey: "medications.stockUnit.puff" }`
     - `{ value: "patch", labelKey: "medications.stockUnit.patch" }`
     - `{ value: "suppository", labelKey: "medications.stockUnit.suppository" }`
     - `{ value: "iu", labelKey: "medications.stockUnit.iu" }`
     - `{ value: "ftu", labelKey: "medications.stockUnit.ftu" }`
2. Atualizar o mapeamento `getStockUnitLabelKey`:
   - Adicionar os mapeamentos para `capsuleLabel`, `tubeLabel`, `bottleLabel`, `puffLabel`, `patchLabel`, `suppositoryLabel`, `iuLabel`, `ftuLabel`.

### B. Farmácia (`web/src/modules/medications/views/MedicationPharmacyView.vue`)
1. Atualizar o dicionário `STOCK_UNIT_SHORT_KEYS`:
   - Adicionar as siglas para exibição em tabelas/cards:
     - `capsule: "medications.stockUnit.capsuleShort"`
     - `tube: "medications.stockUnit.tubeShort"`
     - `bottle: "medications.stockUnit.bottleShort"`
     - `puff: "medications.stockUnit.puffShort"`
     - `patch: "medications.stockUnit.patchShort"`
     - `suppository: "medications.stockUnit.suppositoryShort"`
     - `iu: "medications.stockUnit.iuShort"`
     - `ftu: "medications.stockUnit.ftuShort"`

### C. Catálogo de Internacionalização (`web/src/modules/medications/messages.ts`)
Manter **estrita paridade de chaves** entre `ptBR` e `en` (`typeof ptBR`):

1. **Em `ptBR.medications.stockUnit`**:
   - `ftu`: `"Unidade de Ponta de Dedo (UPD)"`
   - `ftuShort`: `"UPD"`
   - `ftuLabel`: `"Pontas de Dedo (UPD)"`
   - `tube`: `"Tubos / Bisnagas (tb)"`
   - `tubeShort`: `"tb"`
   - `tubeLabel`: `"Tubos"`
   - `capsule`: `"Cápsulas (cáp)"`
   - `capsuleShort`: `"cáp"`
   - `capsuleLabel`: `"Cápsulas"`
   - `bottle`: `"Frascos (fr)"`
   - `bottleShort`: `"fr"`
   - `bottleLabel`: `"Frascos"`
   - `puff`: `"Doses Inalatórias / Puffs (puff)"`
   - `puffShort`: `"puff"`
   - `puffLabel`: `"Puffs"`
   - `patch`: `"Adesivos Transdérmicos (ades)"`
   - `patchShort`: `"ades"`
   - `patchLabel`: `"Adesivos"`
   - `suppository`: `"Supositórios (sup)"`
   - `suppositoryShort`: `"sup"`
   - `suppositoryLabel`: `"Supositórios"`
   - `iu`: `"Unidades Internacionais (UI)"`
   - `iuShort`: `"UI"`
   - `iuLabel`: `"Unidades Internacionais"`

2. **Em `ptBR.medications.scheduleForm` e `form` (Placeholders e Dicas de Dosagem)**:
   - Atualizar `dosagePlaceholder`:
     - De: `"Ex: 50mg, 1 comprimido, 10 UI"`
     - Para: `"Ex: 50mg, 1 comp, 10 UI, 1 UPD (pomada)"`
   - Adicionar helper explicativo da UPD:
     - `ftuHelp`: `"UPD (Unidade de Ponta de Dedo / FTU): quantidade de creme ou pomada que cobre da ponta do dedo indicador de um adulto até a primeira prega (aprox. 0,5g)."`

3. **Em `en.medications`**:
   - Refletir exatamente todas as novas chaves com traduções correspondentes em inglês (ex: `Fingertip Unit (FTU)`, `Tubes (tb)`, `Puffs`, etc.).

### D. Telas de Cadastro e Edição (`ScheduleCreateView.vue`, `ScheduleEditView.vue`, `MedicationCreateView.vue`)
- Adicionar o texto de dica/ajuda `t('medications.scheduleForm.ftuHelp')` logo abaixo do campo de Dosagem ou ao selecionar a via tópica / forma pomada, auxiliando a equipe de enfermagem e prescritores.

---

## 3. Critérios de Aceite e Verificação
- [ ] O seletor de unidade de estoque (`stock_unit`) exibe a UPD e as novas unidades.
- [ ] A tabela da farmácia exibe corretamente a sigla `UPD` e demais siglas.
- [ ] O teste de paridade de chaves de internacionalização (`npm test src/i18n/__tests__/locales.test.ts`) passa sem erros.
- [ ] O linter (`npm run lint`) e build (`npm run build`) executam com sucesso.
- [ ] Testes unitários do módulo de medicamentos continuam 100% verdes.