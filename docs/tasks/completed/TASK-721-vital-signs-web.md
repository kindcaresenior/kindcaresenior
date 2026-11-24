## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Esta tarefa é **somente de frontend** (`web/`: Vue 3 `<script setup>` + TypeScript + Pinia + Vue Router + Tailwind v4, Vitest). A API dos sinais vitais é a **TASK-720**.

**Dependência obrigatória:** a **TASK-720 precisa estar mergeada na `develop`**. Se `GET /residents/{id}/vital-signs/latest` ou o campo `vital_signs` em `/nursing-notes` não existirem, **pare e avise**. Regra do projeto: API primeiro, frontend depois.

Respeite estritamente o `AGENTS.md`, em especial:

* **toda string visível** vai em catálogo i18n (`pt-BR` e `en`, com paridade de chaves), nunca literal em `.vue`/`.ts`; chaves em inglês;
* erros da API passam por `shared/errors.ts` (`extractApiErrorLocalized`); nunca exiba `response.data.errors` cru nem mensagem em inglês;
* formate datas e números com `d()`/`n()` do `useLocale()`; mappers não formatam;
* lógica de domínio fica no módulo da entidade; não invente tokens de design (use o `@theme` de `web/src/style.css`);
* respostas atrasadas de leitura devem ser descartadas: use `createRequestScope` (`web/src/shared/request-scope.ts`) em stores novos de dados do residente, como fazem os stores da ficha;
* **nunca apresente ausência de dado quando o dado pode simplesmente não ter carregado** (regra da ISSUE-011): carregando, falha e "sem registros" são três estados distintos.

## Tarefa: TASK-721 — Sinais vitais estruturados na ficha e no formulário de evolução

### Por que

Os sinais vitais hoje são gravados como texto entre as tags `[SINAIS_VITAIS]` dentro de `note` e lidos com regex (duas cópias: `nursing-notes/domain/vitals.ts` e `NursingNotesSection.vue`). Com a TASK-720 eles passam a ser dados estruturados. Esta tarefa troca o formulário e o card da ficha para o novo contrato, mantendo a leitura das notas antigas.

### Contrato da API (TASK-720)

* `POST`/`PUT /residents/{id}/nursing-notes[/{noteId}]` aceita `vital_signs` (opcional) com `systolic_pressure`, `diastolic_pressure`, `heart_rate`, `temperature`, `oxygen_saturation`, `respiratory_rate`, `blood_glucose`. Chave ausente no `PUT` = não mexe; objeto vazio/nulo = remove a aferição.
* `NursingNoteResource` devolve `vital_signs` (objeto com os sete campos numéricos e `measured_at`, ou `null`) e `vital_signs_status`: `"recorded"` (aferição ativa), `"removed"` (aferição removida de propósito) ou `"none"` (a nota nunca teve aferição estruturada).
* **Regra central:** o bloco `[SINAIS_VITAIS]` dentro do texto é **histórico** e nunca é removido do texto, nem pela API nem por esta tarefa. Ele só é lido como aferição da nota quando `vital_signs_status === "none"`. Com `"recorded"` vale `vital_signs`; com `"removed"` a nota não tem aferição, e o bloco aparece só como texto histórico.
* `GET /residents/{id}/vital-signs/latest` → `{ data: { …sete campos, measured_at, nursing_note_id, recorded_by } | null }`.
* `GET /residents/{id}/vital-signs?from=&to=&page=` → lista paginada (para tarefas futuras; **não** use nesta).
* Erros de validação (422) chegam em inglês; traduza pelo mapa de `shared/errors.ts` (acrescente as mensagens novas de faixa, com chaves de catálogo).
* **Semântica do `PUT` que o frontend deve respeitar:** a API substitui a aferição inteira pelo objeto enviado. Portanto, ao **editar**, o formulário envia **sempre** `vital_signs`: o objeto completo (campos vazios como `null`) ou `null` quando o usuário apagou todos os sinais. Ao **criar**, omita `vital_signs` quando nenhum sinal foi preenchido.

### 0. Antes de começar

1. Confirme que a TASK-720 está na `develop`: `grep -rn "vital-signs" api/routes/api.php` e `grep -n "vital_signs" api/app/Http/Resources/NursingNoteResource.php`.
2. Leia a seção **Entrega** do PR da TASK-720 para pegar as **mensagens 422 reais**. Se não estiverem lá, gere-as com um `POST` inválido no ambiente local antes de escrever o mapa de erros; não as adivinhe.
3. Referências de código: `web/src/modules/allergies/store.ts` (store vinculado ao residente com `createRequestScope`), `web/src/modules/nursing-notes/store.ts` (`loadAll` com data, `beginRead`/`snapshot`), `web/src/shared/errors.ts` (`VALIDATION_PATTERNS` e `fieldLabel`, que procura `common.fields.<campo>`).

### 1. Domínio e módulo de sinais vitais

* Crie o módulo `web/src/modules/vital-signs/` (`api.ts`, `store.ts`, `domain/`, `messages.ts`, `index.ts`) com: `getLatestVitalSigns(residentId)` e o tipo `VitalSigns`; um store Pinia com `latest`, `loading`, `error` e o `residentId` dos dados, **vinculado ao residente** (`createRequestScope`), descartando resposta de residente anterior, como `allergies/store.ts`.
* Mantenha **uma** definição dos rótulos, unidades e ordem dos sinais em `domain/`, usada pelo card, pelo formulário e pela lista da nota. Rótulos de sinal e unidade vêm do catálogo; os valores nunca são traduzidos.
* **As chaves do domínio são os nomes dos campos da API** (regra do AGENTS.md: a chave é o valor da API), não abreviações em português:

  ```ts
  // web/src/modules/vital-signs/domain/fields.ts
  export const VITAL_SIGN_FIELDS = [
    "systolic_pressure", "diastolic_pressure", "heart_rate", "temperature",
    "oxygen_saturation", "respiratory_rate", "blood_glucose",
  ] as const;
  export type VitalSignField = (typeof VITAL_SIGN_FIELDS)[number];
  export type VitalSignsValues = Record<VitalSignField, number | null>;

  // Itens de exibição: a pressão é um item só ("120/80 mmHg") a partir de dois campos.
  export type VitalSignDisplayKey =
    | "blood_pressure" | "heart_rate" | "temperature"
    | "oxygen_saturation" | "respiratory_rate" | "blood_glucose";
  export const VITAL_SIGN_DISPLAY_ORDER: VitalSignDisplayKey[] = [/* nessa ordem */];
  ```

  Rótulos em `vitalSigns.labels.<displayKey>`, unidades em `vitalSigns.units.<displayKey>` (`mmHg`, `bpm`, `°C`, `%`, `rpm`, `mg/dL`) e ícones Material num mapa do domínio. Os nomes legados (`PA`, `FC`, `Temp`, `SpO2`, `FR`, `Glicemia`) só existem dentro do parser legado.
* **Faixas** em `web/src/modules/vital-signs/domain/ranges.ts` (`VITAL_SIGN_RANGES: Record<VitalSignField, { min, max, integer, decimals }>`), com os valores da TASK-720 seção 2, e `validateVitalSigns(values): Partial<Record<VitalSignField, string>>` devolvendo **chaves de catálogo** (`vitalSigns.validation.outOfRange`, `diastolicNotLower`, `pressureIncomplete`, `tooManyDecimals`), nunca texto. Um teste confere as faixas, valor a valor, com a tabela da TASK-720.
* **Payload:** `toVitalSignsPayload(form): VitalSignsValues | null` converte as strings dos inputs (`"36,5"` → `36.5`, aceitando vírgula) e devolve `null` quando tudo está vazio; `fromVitalSigns(api): FormStrings` faz o caminho inverso. Ida e volta testadas.
* Tipos: `NursingNote.vital_signs?: (VitalSignsValues & { measured_at: string }) | null`, `NursingNote.vital_signs_status?: "recorded" | "removed" | "none"` e `NursingNotePayload.vital_signs?: VitalSignsValues | null` em `nursing-notes/api.ts`.
* **Uma única função decide o que a nota exibe** (`resolveNoteVitals(note): { kind: "structured"; values } | { kind: "legacy"; items } | { kind: "none"; legacyHistory?: items }`, em `nursing-notes/domain/vitals.ts`), usada pela lista, pelo detalhe e pelo formulário. Nenhum componente consulta o bloco legado por conta própria.
* `nursing-notes/domain/vitals.ts` continua exportando `parseVitalSignsFromNote` (leitura **legada** de notas antigas), mas passa a ser a **única** implementação dessa regex: remova a cópia de `NursingNotesSection.vue` (`parseVitalSignsFromNote` local e o trecho de `extractFormFromNote`). Hoje ela devolve rótulos em português fixos no código (`"Pressão Arterial"`…), o que viola o i18n: passe a devolver `{ key: VitalSignDisplayKey, raw: string }` e deixe o rótulo para o componente. Acrescente `FR:` e `Glicemia:` à leitura.
* **Conversão legado → estruturado** (`legacyToStructured(text): { values: VitalSignsValues; failures: { key: VitalSignDisplayKey; raw: string }[] }`): converte `120/80`, `120x80`, `36,5`, `98%` etc. Valor que não vira número, ou que fica fora das faixas (por exemplo PA `12x8`, em cmHg), entra em `failures`. **Nunca corrija automaticamente** (não multiplique por 10).

### 2. Formulário de evolução (`NursingNotesSection.vue`)

* Os campos de sinais vitais passam a gravar em `vital_signs` (objeto numérico) no payload, **e deixam de gerar** o bloco `[SINAIS_VITAIS]` em `note`. `[CATEGORIA]` e `[CONSCIENCIA]` continuam como tags.
* O formulário ganha **FR** (`respiratory_rate`) e **Glicemia** (`blood_glucose`), ao lado de PA, FC, Temp e SpO2. PA vira dois campos numéricos (sistólica e diastólica) com validação de que a diastólica seja menor. Todos opcionais; `inputmode` numérico/decimal.
* Validação no cliente com as **mesmas faixas de plausibilidade da API** (TASK-720, seção 2), definidas em um só lugar do domínio, com mensagens traduzidas. A API continua sendo a autoridade: trate 422 e mantenha o que foi digitado.
  * Erro por campo mostrado abaixo do input (`aria-invalid`, `aria-describedby`); o botão de salvar valida antes de enviar e foca o primeiro campo inválido.
  * Erros 422 da API chegam com chave `vital_signs.<campo>`: associe-os ao input correspondente.
* **Editar uma nota.** Editar não pode perder nenhum dado, e **o bloco legado nunca sai do texto**: o formulário preserva o bloco e o devolve no `note` exatamente como veio, na mesma posição (o campo de texto mostra só o texto livre, sem o bloco; ao montar o `note`, o bloco original é reinserido byte a byte). Assim, abrir e salvar sem mexer em nada envia o mesmo `note` de antes, e uma nota composta só pelo bloco nunca vira `note: ""` (que a API rejeita).
  * `vital_signs_status === "recorded"`: preencha a partir de `note.vital_signs`.
  * `"removed"`: campos vazios; **não** use o bloco legado (a aferição foi removida de propósito).
  * `"none"` com bloco legado: use `legacyToStructured`, com a regra **tudo ou nada**. Se todos os valores converterem, preencha os campos (marcados com o aviso `vitalSigns.legacy.prefilled`: "preenchido a partir do registro em texto; confira antes de salvar"). Se algum falhar, **não** preencha nada e mostre o aviso `vitalSigns.legacy.notConverted` com os valores brutos ("PA 12x8"); o usuário pode digitar a aferição correta.
  * **Quando a conversão acontece:** só quando o usuário salva com algum campo de sinal vital preenchido (pré-preenchido ou digitado). Nesse caso o `PUT` envia `vital_signs` e a nota passa a `"recorded"`; o texto não muda. Se ele esvaziar todos os campos de uma nota `"none"`, **omita** `vital_signs` no `PUT` (nada a remover; não crie um `"removed"` artificial). Numa nota `"recorded"`, esvaziar tudo envia `vital_signs: null` (vira `"removed"`).
* A lista de evoluções e o detalhe da nota exibem conforme `resolveNoteVitals`:

  | `vital_signs_status` | Bloco legado no texto | Lista e detalhe mostram |
  |---|---|---|
  | `recorded` | qualquer | `vital_signs` (visual de hoje, com FR/Glicemia) |
  | `removed` | tem | nenhum sinal na lista; no detalhe, o bloco como "registro original em texto" (`vitalSigns.legacy.history`), sem destaque de aferição |
  | `removed` | não tem | nenhum sinal |
  | `none` | tem | o bloco legado, como hoje, rotulado `vitalSigns.legacy.label` ("registro em texto") |
  | `none` | não tem | nenhum sinal |

  `cleanNoteText` continua removendo o bloco do texto **exibido** (só exibição; o `note` enviado mantém o bloco).
* **Não** altere aqui os padrões de categoria e consciência do formulário (`routine`/`lucid`): a TASK-719 extrai essas tags para `note-format.ts` e corrige os padrões. Mexa só no que é sinal vital.
* Criar e editar com a mesma tela devem continuar usando o filtro por data e a paginação já existentes, sem regressão.

### 3. Card "Sinais vitais" da visão geral (`OverviewSection.vue`)

* Passa a ler do store de sinais vitais (`/vital-signs/latest`), **não** das evoluções carregadas. Isso corrige o achado 3 da ISSUE-011 (o card dependia da primeira página).
* Mostra a aferição mais recente (PA, FC, Temp, SpO2, FR, Glicemia, só os presentes) e o horário com `d()`.
* **Estados distintos:** carregando (esqueleto), falha ("não foi possível carregar os sinais vitais", com tentar novamente, **sem** sugerir que não há registros), sem aferição estruturada e dados.
* **O card depende só de `/latest`; não há fallback para as evoluções carregadas.** Uma leitura legada a partir das notas carregadas seria incompleta (a nota antiga pode estar em outra página, a lista pode ainda estar carregando ou ter falhado) e poderia exibir como atual um bloco cuja aferição foi removida. As aferições antigas válidas chegam ao `/latest` pela importação da TASK-720, que é passo obrigatório de implantação antes desta tarefa.
* Quando `/latest` responde `null`, a única certeza é "não há aferição estruturada". O card diz exatamente isso (`vitalSigns.overview.noStructured`: "Nenhuma aferição de sinais vitais registrada"), mais uma dica **fixa**, que não afirma nada sobre o conteúdo das notas: `vitalSigns.overview.legacyHint` ("Registros antigos em texto podem estar nas evoluções"), com link para a aba de evoluções. O card **não** lê o store de evoluções.
* Tabela de decisão do card (cubra cada linha com teste):

  | `/latest` | Card mostra |
  |---|---|
  | carregando | esqueleto |
  | erro | falha + tentar novamente |
  | objeto | aferição estruturada, com horário |
  | `null` | "nenhuma aferição registrada" + dica fixa com link |

* Ao salvar/editar/excluir uma evolução na ficha, o card recarrega (`vitalSignsStore.refresh()` chamado pela seção de notas depois do sucesso, ou pela view da ficha; não duplique a chamada).
* O store segue `allergies/store.ts`: `setResident(id)` com `scope.activate`, `load()` com `scope.beginRead()`, `refresh()`, `reset()`. Expõe `status: "idle" | "loading" | "error" | "ready"` (ou `loading` + `error` + `loaded`) para o card distinguir "ainda não carregou" de "carregou vazio".

### 4. Atividade recente

Acrescente o rótulo do modelo `App\Models\VitalSign` ao catálogo `home.activity.models` (`web/src/modules/home/messages.ts`; pt-BR: "Sinais vitais"; en: "Vital signs") para o feed e o histórico não mostrarem o nome da classe. Se houver teste que lista os modelos auditados, atualize.

### 5. Mensagens de erro da API (`web/src/shared/errors.ts`)

Hoje `VALIDATION_PATTERNS` **não** cobre `between`, `less than` nem `decimal places`. Acrescente padrões genéricos (não específicos de sinais vitais, pois servem a qualquer campo), com chaves em `errors.validation.*` nos dois idiomas:

| Mensagem da API (forma) | Chave nova |
|---|---|
| `The X field must be between A and B.` | `errors.validation.between` (`{ field, min, max }`) |
| `The X field must be less than V.` | `errors.validation.lessThan` (`{ field, value }`) |
| `The X field must have D decimal places.` | `errors.validation.decimalPlaces` (`{ field, decimals }`) |

`required with … is present` já é coberto pelo padrão `is required when (.+) is (.+)`; confira com a mensagem real. Os rótulos dos campos vêm de `common.fields.<campo>`; como a chave do erro é `vital_signs.systolic_pressure`, crie o objeto aninhado `common.fields.vital_signs.{systolic_pressure,…}` (o `te()` do vue-i18n resolve o caminho com ponto). Teste em `shared/__tests__/errors.test.ts` com as mensagens reais copiadas da entrega da TASK-720.

### Arquivos esperados

| Arquivo | Conteúdo |
|---|---|
| `web/src/modules/vital-signs/api.ts` | `getLatestVitalSigns(residentId)`, tipos `VitalSigns`, `VitalSignsValues` |
| `web/src/modules/vital-signs/store.ts` | store vinculado ao residente |
| `web/src/modules/vital-signs/domain/fields.ts`, `ranges.ts`, `payload.ts`, `display.ts` | campos, faixas/validação, conversão form ⇄ API, itens de exibição |
| `web/src/modules/vital-signs/components/VitalSignsFields.vue` | grade de inputs (PA dupla, FC, Temp, SpO2, FR, Glicemia) com `v-model` de strings e erros por campo; **reaproveitada pela TASK-719** |
| `web/src/modules/vital-signs/components/VitalSignsList.vue` | exibição compacta (ícone, rótulo, valor, unidade) usada na lista de notas e no card |
| `web/src/modules/vital-signs/messages.ts` + registro em `web/src/i18n/catalogs/{pt-BR,en}/index.ts` | namespace `vitalSigns` |
| `web/src/modules/vital-signs/index.ts` | exports públicos do módulo |
| `web/src/modules/nursing-notes/domain/vitals.ts` | parser legado + `legacyToStructured` |
| `web/src/modules/nursing-notes/api.ts` | tipos com `vital_signs` |
| `web/src/modules/residentes/views/sections/NursingNotesSection.vue`, `OverviewSection.vue` | integração |
| `web/src/shared/errors.ts`, `web/src/i18n/catalogs/*/errors.ts`, `common.ts` | padrões e rótulos de campo |

### Ordem sugerida

1. Domínio (`fields`, `ranges`, `payload`, `display`) e parser legado, com testes unitários.
2. API + store, com teste de descarte de resposta antiga.
3. `VitalSignsFields` e `VitalSignsList`.
4. `NursingNotesSection`: payload, edição (nova e legada), lista.
5. `OverviewSection`: tabela de decisão do card.
6. `errors.ts` + catálogos; `locales.test.ts`.
7. Rode `php artisan vital-signs:import-legacy` no banco local antes de testar o card.
8. Teste no navegador: criar nota com todos os sinais; editar nota antiga com `120/80` (pré-preenche, salva estruturado, texto intacto) e com `12x8` (não pré-preenche e avisa); remover a aferição de uma nota antiga importada e conferir que o bloco não volta como aferição na lista nem no card; card com aferição além da primeira página.

### Testes (Vitest)

* Domínio: faixas e rótulos; ida e volta de payload; leitura legada preservada.
* `NursingNotesSection`: criar com sinais envia `vital_signs` e **não** envia o bloco no texto; criar sem sinais **omite** `vital_signs`; editar nota nova envia o objeto completo; apagar todos os sinais na edição envia `vital_signs: null`; salvar **sem mudanças** uma nota `"none"` com bloco **não convertível** envia o `note` idêntico e nenhum `vital_signs`; salvar sem mudanças uma nota `"none"` com bloco **convertível** (campos pré-preenchidos) envia o `note` idêntico **e** `vital_signs`; nota composta **só** pelo bloco legado, salva com e sem conversão, nunca envia `note: ""`; editar nota antiga **não convertível** (`12x8`) não preenche os campos e mostra o aviso; nota `"removed"` com bloco abre com os campos vazios e salvar sem mudanças não envia `vital_signs`; esvaziar os campos de uma nota `"none"` omite `vital_signs`; FR e Glicemia; diastólica ≥ sistólica bloqueia o envio; vírgula decimal (`36,5`) enviada como `36.5`; erro 422 em `vital_signs.heart_rate` aparece no input certo, traduzido, e mantém o digitado.
* `resolveNoteVitals`: cada linha da tabela de exibição, inclusive `removed` com bloco (nunca vira aferição).
* `OverviewSection`: cada linha da tabela de decisão do card; o card não consulta o store de evoluções (com `/latest` `null` e notas carregadas contendo bloco legado, o card continua dizendo "nenhuma aferição registrada"); resposta de residente anterior descartada ao trocar de ficha (teste de tela com respostas fora de ordem).
* Store de sinais vitais: vínculo ao residente, descarte de resposta antiga, erro.
* i18n: paridade (`locales.test.ts`); a mensagem de faixa nova mapeada em `shared/errors.ts`.
* `npm run test`, `npm run lint`, `npx vue-tsc --noEmit` e `npm run build` passam.

### Critérios de aceite

* [ ] Nenhuma nota nova contém o bloco `[SINAIS_VITAIS]`; os sinais seguem estruturados até a API.
* [ ] Notas antigas continuam abrindo, exibindo e editando sem perder dados, inclusive quando o bloco legado tem valores não convertíveis; o bloco nunca é removido do texto.
* [ ] Uma aferição removida (`vital_signs_status: "removed"`) nunca reaparece como aferição atual, nem na lista, nem no card.
* [ ] O card da visão geral mostra a aferição mais recente mesmo quando ela está além da primeira página de evoluções.
* [ ] Carregando, falha e "sem registros" são estados distintos; falha nunca vira "sem sinais vitais".
* [ ] FR e Glicemia podem ser registradas, exibidas e editadas.
* [ ] Nenhum texto fora dos catálogos; valores da API não são traduzidos.
* [ ] Testes cobrem concorrência de respostas ao trocar de residente.

### O que NÃO fazer nesta tarefa

* Não altere a API (TASK-720) nem a `NursingNotePolicy`.
* Não crie gráficos, relatórios, faixas clínicas de alerta nem "interpretação" ("normotensa", "febril").
* Não apague nem reescreva o texto original das notas antigas: o bloco `[SINAIS_VITAIS]` fica no `note` como histórico.
* Não leia o bloco legado das evoluções carregadas para preencher o card da visão geral.
* Não converta nem "corrija" valores legados (por exemplo, PA em cmHg).
* Não crie a tela de Evolução Diária (TASK-719).
* Não adicione dependências nem invente tokens de design.

### Entrega

Branch `feature/TASK-721-vital-signs-web`, criada depois da TASK-720 estar na `develop`. Prepare as alterações para commit seguindo Conventional Commits (`feat: use structured vital signs in the resident sheet`) e **aguarde aprovação antes de commitar, fazer push ou abrir o PR**. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
