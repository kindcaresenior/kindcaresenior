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
* `NursingNoteResource` devolve `vital_signs` (objeto com os sete campos numéricos e `measured_at`, ou `null`).
* `GET /residents/{id}/vital-signs/latest` → `{ data: { …sete campos, measured_at, nursing_note_id, recorded_by } | null }`.
* `GET /residents/{id}/vital-signs?from=&to=&page=` → lista paginada (para tarefas futuras; **não** use nesta).
* Erros de validação (422) chegam em inglês; traduza pelo mapa de `shared/errors.ts` (acrescente as mensagens novas de faixa, com chaves de catálogo).

### 1. Domínio e módulo de sinais vitais

* Crie o módulo `web/src/modules/vital-signs/` (`api.ts`, `store.ts`, `domain/`, `messages.ts`, `index.ts`) com: `getLatestVitalSigns(residentId)` e o tipo `VitalSigns`; um store Pinia com `latest`, `loading`, `error` e o `residentId` dos dados, **vinculado ao residente** (`createRequestScope`), descartando resposta de residente anterior, como `allergies/store.ts`.
* Mantenha **uma** definição dos rótulos, unidades e ordem dos sinais (`pa` = pressão arterial `sistólica/diastólica`, `fc`, `temp`, `spo2`, `fr`, `glicemia`) em `domain/`, usada pelo card, pelo formulário e pela lista da nota. Rótulos de sinal e unidade vêm do catálogo; os valores nunca são traduzidos.
* `nursing-notes/domain/vitals.ts` continua exportando `parseVitalSignsFromNote` (leitura **legada** de notas antigas), mas passa a ser a **única** implementação dessa regex: remova a cópia de `NursingNotesSection.vue`.

### 2. Formulário de evolução (`NursingNotesSection.vue`)

* Os campos de sinais vitais passam a gravar em `vital_signs` (objeto numérico) no payload, **e deixam de gerar** o bloco `[SINAIS_VITAIS]` em `note`. `[CATEGORIA]` e `[CONSCIENCIA]` continuam como tags.
* O formulário ganha **FR** (`respiratory_rate`) e **Glicemia** (`blood_glucose`), ao lado de PA, FC, Temp e SpO2. PA vira dois campos numéricos (sistólica e diastólica) com validação de que a diastólica seja menor. Todos opcionais; `inputmode` numérico/decimal.
* Validação no cliente com as **mesmas faixas de plausibilidade da API** (TASK-720, seção 2), definidas em um só lugar do domínio, com mensagens traduzidas. A API continua sendo a autoridade: trate 422 e mantenha o que foi digitado.
* **Editar uma nota:** preencha os sinais a partir de `note.vital_signs`; se vier `null` e a nota tiver o bloco legado `[SINAIS_VITAIS]`, preencha a partir da leitura legada (e, ao salvar, grave `vital_signs` e **limpe o bloco** do texto, sem perder o resto). Editar não pode perder nenhum dado.
* A lista de evoluções mostra os sinais da nota a partir de `vital_signs` (ou do bloco legado quando `null`), com o mesmo visual de hoje e FR/Glicemia quando presentes. `cleanNoteText` continua removendo o bloco legado do texto exibido.
* Criar e editar com a mesma tela devem continuar usando o filtro por data e a paginação já existentes, sem regressão.

### 3. Card "Sinais vitais" da visão geral (`OverviewSection.vue`)

* Passa a ler do store de sinais vitais (`/vital-signs/latest`), **não** das evoluções carregadas. Isso corrige o achado 3 da ISSUE-011 (o card dependia da primeira página).
* Mostra a aferição mais recente (PA, FC, Temp, SpO2, FR, Glicemia, só os presentes) e o horário com `d()`.
* **Estados distintos:** carregando (esqueleto), falha ("não foi possível carregar os sinais vitais", com tentar novamente, **sem** sugerir que não há registros), sem registros (mensagem própria) e dados.
* **Transição das notas antigas:** enquanto `latest` for `null` **e** o comando de importação da TASK-720 ainda não tiver rodado, o card pode cair na leitura legada das notas carregadas, **rotulada como aproximada** ("com base nas evoluções mais recentes"), nunca como "sem registros" quando a leitura legada não foi possível. Documente esse fallback e remova-o em tarefa futura, depois da importação.
* Ao salvar/editar/excluir uma evolução na ficha, o card recarrega.

### 4. Atividade recente

Acrescente o rótulo do modelo `App\Models\VitalSign` ao catálogo `home.activity.models` (pt-BR: "Sinais vitais"; en: "Vital signs") para o feed e o histórico não mostrarem o nome da classe. Se houver teste que lista os modelos auditados, atualize.

### Testes (Vitest)

* Domínio: faixas e rótulos; ida e volta de payload; leitura legada preservada.
* `NursingNotesSection`: criar com sinais envia `vital_signs` e **não** envia o bloco no texto; editar nota nova e nota **antiga** (bloco legado) não perde dados e grava estruturado; FR e Glicemia; diastólica ≥ sistólica bloqueia o envio; erro 422 mantém o digitado e mostra mensagem traduzida.
* `OverviewSection`: dados, carregando, falha (sem afirmar ausência), sem registros, fallback legado rotulado; resposta de residente anterior descartada ao trocar de ficha (teste de tela com respostas fora de ordem).
* Store de sinais vitais: vínculo ao residente, descarte de resposta antiga, erro.
* i18n: paridade (`locales.test.ts`); a mensagem de faixa nova mapeada em `shared/errors.ts`.
* `npm run test`, `npm run lint`, `npx vue-tsc --noEmit` e `npm run build` passam.

### Critérios de aceite

* [ ] Nenhuma nota nova contém o bloco `[SINAIS_VITAIS]`; os sinais seguem estruturados até a API.
* [ ] Notas antigas continuam abrindo, exibindo e editando sem perder dados.
* [ ] O card da visão geral mostra a aferição mais recente mesmo quando ela está além da primeira página de evoluções.
* [ ] Carregando, falha e "sem registros" são estados distintos; falha nunca vira "sem sinais vitais".
* [ ] FR e Glicemia podem ser registradas, exibidas e editadas.
* [ ] Nenhum texto fora dos catálogos; valores da API não são traduzidos.
* [ ] Testes cobrem concorrência de respostas ao trocar de residente.

### O que NÃO fazer nesta tarefa

* Não altere a API (TASK-720) nem a `NursingNotePolicy`.
* Não crie gráficos, relatórios, faixas clínicas de alerta nem "interpretação" ("normotensa", "febril").
* Não apague o texto original das notas antigas além de limpar o bloco ao editar a nota, como descrito acima.
* Não crie a tela de Evolução Diária (TASK-719).
* Não adicione dependências nem invente tokens de design.

### Entrega

Branch `feature/TASK-721-vital-signs-web`, criada depois da TASK-720 estar na `develop`. Prepare as alterações para commit seguindo Conventional Commits (`feat: use structured vital signs in the resident sheet`) e **aguarde aprovação antes de commitar, fazer push ou abrir o PR**. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
