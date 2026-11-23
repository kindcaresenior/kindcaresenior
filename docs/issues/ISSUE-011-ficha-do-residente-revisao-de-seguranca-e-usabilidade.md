# ISSUE-011 — Revisar segurança e usabilidade da ficha do residente

**Status:** Concluída na parte de código — recortes 1 a 4 mergeados na `develop` (2026-11-23); os sinais vitais estruturados seguem nas TASK-720 e 721. Implementação por outro agente, **review pelo revisor (Claude)**
**Tipo:** possíveis bugs de frontend e comportamento clínico; riscos de segurança e usabilidade
**Relacionada:** ISSUE-008 (janela de administração de medicamentos)
**Encontrada em:** 2026-11-23, em revisão estática da ficha `/residentes/:id`

## Contexto e limites da revisão

A ficha reúne identificação, alergias, histórico de saúde, evoluções de enfermagem e medicamentos. A revisão identificou os cenários abaixo por leitura do código. Eles precisam ser confirmados com testes de regressão e, quando pertinente, no navegador antes de fechar esta issue.

Não foram consultados dados clínicos reais do residente 50 nem realizadas alterações em seus registros. Os testes existentes de `ResidentDetailView`, `ResidentDetailSections` e `OverviewSection` passaram: **43 testes**, sem comprovar as situações de respostas fora de ordem ou de busca em páginas ainda não carregadas.

## Achados

### 1. Respostas atrasadas podem misturar dados de residentes

**Prioridade sugerida:** alta; risco clínico e de privacidade dentro da sessão.

**Cenário:** abrir a ficha de A e, antes de todas as requisições terminarem, navegar para B. Uma resposta de A que chegue por último pode sobrescrever dados já carregados para B, pois os stores são compartilhados e não validam se a resposta ainda pertence à requisição atual.

**Evidência:** `web/src/modules/residentes/store.ts` (`loadOne`), `web/src/modules/allergies/store.ts`, `web/src/modules/health-records/store.ts`, `web/src/modules/nursing-notes/store.ts` e `web/src/modules/prescriptions/store.ts` atribuem respostas ao estado compartilhado sem proteger a troca de residente. A ficha observa a mudança de `route.params.id` em `web/src/modules/residentes/views/ResidentDetailView.vue`.

**Impacto possível:** exibir identidade, informações clínicas ou medicações de A sob a ficha de B. Como a aba de medicamentos oferece ações, investigar também se uma dose de A pode ficar disponível para confirmação enquanto B está identificado na tela. Isso é uma hipótese derivada do código, não um evento clínico observado nem prova de acesso entre unidades.

**Direção para correção:** associar estado e requisições ao residente, descartar respostas antigas e impedir ações até que a identidade dos dados corresponda à ficha. Cobrir também carregamentos de páginas adicionais e falhas após a troca.

### 2. Alerta de alergias do cabeçalho não distingue erro ou carregamento

**Prioridade sugerida:** alta; risco clínico.

**Cenário:** uma consulta de alergias falha ou ainda está pendente depois que a ficha é aberta ou trocada. O cabeçalho consome a lista compartilhada, sem considerar `loading` e `error`; o store mantém os dados anteriores ao falhar. Isso pode omitir o alerta ou apresentar uma alergia antiga como se pertencesse ao residente atual.

**Evidência:** `ResidentDetailView.vue` usa `allergies` no cabeçalho; `web/src/modules/allergies/composables/useResidentAllergies.ts` também expõe `loading` e `error`; `web/src/modules/allergies/store.ts` não limpa ou associa os dados ao residente ao iniciar uma nova leitura. O resumo da aba Geral exibe erro, mas o cabeçalho aparece nas demais abas.

**Direção para correção:** tornar explícitos carregamento e falha no cabeçalho e nunca exibir alergias sem vínculo comprovado com o residente. Tratar em conjunto com o achado 1, sem sugerir que ausência de alerta equivale a ausência de alergias.

### 3. Filtro de data e resumo de sinais vitais dependem das páginas carregadas

**Prioridade sugerida:** alta para avaliação clínica; confirmar comportamento com dados representativos.

**Cenário:** o residente tem mais de 15 evoluções e uma evolução da data escolhida está na segunda página. O filtro em `NursingNotesSection.vue` opera apenas sobre `notes` carregadas e pode informar que não há registros para aquela data até que páginas seguintes sejam carregadas manualmente. O resumo de `OverviewSection.vue` procura sinais vitais somente nas evoluções disponíveis no store após a primeira página; um registro válido mais antigo pode não ser apresentado.

**Evidência:** `api/app/Http/Controllers/Api/NursingNoteController.php` pagina em 15 itens; `web/src/modules/nursing-notes/store.ts` carrega inicialmente a página 1; `NursingNotesSection.vue` filtra localmente; `OverviewSection.vue` calcula `latestVitals` a partir do conteúdo do store.

**Direção para correção:** pesquisar a data no conjunto completo via API e definir uma fonte confiável para os sinais vitais mais recentes, com paginação, fuso e permissões apropriados. Não inferir ausência de registros a partir de uma página parcial.

### 4. Aba Medicamentos oferece confirmação antes da janela

**Prioridade sugerida:** média; inconsistência de interface em fluxo clínico.

**Cenário:** a próxima dose de hoje ainda está fora da janela configurada. O botão do cartão e a ação no menu podem ser apresentados como disponíveis, pois consideram permissão e operações pendentes, mas não `administrable_at`.

**Evidência:** `web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue`, botão da próxima dose, ações do menu e `firstPendingScheduleId`. A API revalida a janela em `api/app/Services/MedicationAdministrationService.php` e devolve 422 quando a dose está adiantada. Não foi demonstrada baixa indevida de estoque neste fluxo.

**Direção para correção:** alinhar os dois pontos de confirmação ao contrato e ao comportamento acordado na ISSUE-008, inclusive estados, tempo de abertura e tratamento de 422; preservar administração PRN/SOS.

### 5. Histórico de saúde classificado por palavras livres

**Prioridade sugerida:** média; classificação potencialmente enganosa.

**Cenário:** a descrição contém uma palavra como “cirurgia” em uma frase negativa ou em outro contexto. `detectCategory` pode agrupar o registro como cirurgia independentemente do significado clínico. A classificação também depende de palavras específicas em português.

**Evidência:** `web/src/modules/residentes/views/sections/HealthRecordsSection.vue`, função `detectCategory`, utiliza trechos de `condition` e `description` e o status para formar os grupos.

**Decisão necessária:** confirmar se a categoria deve ser um campo estruturado persistido e como tratar registros históricos; alternativamente, apresentar os registros sem agrupamento inferido. Não migrar dados nem definir regras clínicas automaticamente sem essa decisão.

## Sugestão adicional

Uma prescrição SOS pode aparecer como “condicional” independentemente de estar ativa, suspensa ou encerrada: `statusLabel` e `statusBadgeClass` em `ResidentMedicationsSection.vue` priorizam `frequency_type`. Avaliar apresentar **frequência e status separadamente**, mantendo visível o estado real da prescrição. Esta é uma sugestão para revisão de produto e não comprova administração indevida.

## Verificação dos achados no código (2026-11-23)

Releitura do código para confirmar cada achado. Continua sendo análise estática: nenhum cenário foi reproduzido no navegador nem em teste de regressão.

| # | Achado | Confere? | Evidência adicional |
|---|---|---|---|
| 1 | Respostas atrasadas misturam residentes | Sim | `loadAll`/`loadOne` de residentes, alergias, evoluções, histórico e prescrições gravam a resposta no estado compartilhado sem checar a que residente ela pertence (`allergies/store.ts` `loadAll`, `residentes/store.ts` `loadOne`, `nursing-notes/store.ts` `loadAll`/`loadMore`). |
| 2 | Cabeçalho de alergias sem erro/carregamento | Sim | `ResidentDetailView.vue` usa só `allergies` (linha 60), sem `loading`/`error` de `useResidentAllergies`; a lista antiga só é trocada quando a nova resposta chega. |
| 3 | Filtro de data e sinais vitais dependem da página | Sim | `NursingNoteController` faz `paginate(15)` e não tem filtro por data; `NursingNotesSection` filtra `notes` localmente (`filteredNotes`); `OverviewSection` calcula `latestVitals` sobre `notes`. |
| 4 | Confirmar antes da janela | Sim | `mapSchedule` de `prescriptions/api.ts` nem lê `administrable_at`; os pontos de confirmação são `ResidentMedicationsSection.vue` (botão do cartão e menu; `firstPendingScheduleId`). A API recusa com 422 `dose_too_early` (ver ISSUE-008). |
| 5 | Categoria do histórico por palavra-chave | Sim | `detectCategory` em `HealthRecordsSection.vue`. Depende de decisão de produto. |
| Sugestão | SOS sempre "condicional" | Sim | `statusLabel`/`statusBadgeClass` retornam "condicional" para SOS antes de olhar `status`. |

### Pontos adicionais encontrados na verificação

* **A. Identidade do cabeçalho:** `currentResident` não é limpo ao trocar de residente. Enquanto B carrega, o cabeçalho pode mostrar nome e dados de A sob a URL de B (agrava o achado 1).
* **B. Escritas durante a troca:** `add`/`remove` de alergias e de evoluções alteram a lista compartilhada (`allergies.value.push(...)`, `notes.value.unshift(...)`). Se o usuário trocar de residente durante a escrita, o item entra na lista do residente atual (mesma raiz do achado 1).
* **C. Mesmo padrão em outros stores:** a falta de proteção contra resposta antiga não é exclusiva da ficha (por exemplo o store da agenda de medicamentos). Fora do escopo desta issue, mas a correção deve ser um padrão reutilizável.

## Recortes propostos

Cada recorte é uma tarefa/PR própria, na ordem abaixo. Nenhum depende de alterar dados existentes.

1. **Recorte 1 — Isolamento por residente na ficha (achados 1, 2, A, B).** Front. Cada store guarda o `residentId` dos dados; uma requisição só grava se o residente continuar sendo o atual (descartar respostas antigas, inclusive `loadMore` e falhas); ao trocar de residente o estado é zerado; o cabeçalho mostra carregando, falha ("não foi possível verificar as alergias", sem sugerir ausência) ou a lista só quando comprovadamente do residente atual; ações de dose ficam desabilitadas até a identidade dos dados bater. Padrão reutilizável (por exemplo um helper de "última requisição vence").
2. **Recorte 2 — Janela de aplicação e status da prescrição (achado 4 e sugestão SOS).** Front. Ler `administrable_at` em `prescriptions/api.ts`; desabilitar o botão do cartão e a ação do menu fora da janela (sem texto extra, como na agenda), com timer único até a abertura; tratar 422 `dose_too_early` com o horário; preservar PRN/SOS e doses atrasadas. SOS passa a mostrar **frequência e status separados**.
3. **Recorte 3 — Evoluções e sinais vitais completos (achado 3).** API + front. Filtro por data na API (dia no fuso do sistema, isolamento por unidade, auditoria) e fonte confiável para os sinais vitais mais recentes (decidir de onde vêm: hoje são lidos do texto da evolução). Depende de decisão sobre a fonte.
4. **Recorte 4 — Categorias do histórico (achado 5).** Decisão de produto antes de qualquer código: campo estruturado persistido (com tratamento dos registros históricos) ou lista sem agrupamento inferido.

## Papéis nesta tarefa

* **Implementação:** outro agente, um recorte por vez.
* **Review:** Claude. Cada recorte é revisado antes do commit e do merge, sem alterar o código do recorte.

### Checklist do revisor (aplicado a cada recorte)

* O recorte corrige só o que a issue descreve para ele, sem avançar nos demais nem alterar dados existentes.
* Existe teste de regressão que **falha sem a correção** (resposta fora de ordem, troca de residente com `loading` e erro, requisição de página adicional após a troca, dose de A indisponível na ficha de B).
* Isolamento por unidade e permissões continuam cobertos; fluxos de dados clínicos mantêm a auditoria (`RecordAccessed`/`RecordModified`).
* Mensagens e estados traduzidos nos dois idiomas (pt-BR e en, com paridade de chaves); nada de texto fixo em componentes.
* Nenhuma ausência de dado é apresentada como "sem alergias", "sem registros" ou "sem sinais vitais" quando o dado pode simplesmente não ter carregado.
* Resultados registrados: suíte web (`npm run test`, `npm run lint`, `npx vue-tsc --noEmit`), suíte da API e Pint quando houver API, e os limites do que não foi verificado (navegador).

## Andamento dos recortes

| Recorte | Situação | Commits |
|---|---|---|
| 1 — Isolamento por residente (achados 1, 2, A, B) | **Concluído** e mergeado | `90452ea` |
| 2 — Janela de aplicação e status/frequência do SOS (achado 4 e sugestão) | **Concluído** e mergeado | `7b84082` (merge `0250217`) |
| 3 — Evoluções e sinais vitais completos (achado 3) | **Em andamento, em duas partes:** (a) filtro de evoluções por data no servidor, **concluído** (`3a423d9`, mergeado na `develop`); (b) sinais vitais, **decidido: tabela estruturada**, desdobrada nas TASK-720 (API), TASK-721 (frontend) | (a) `3a423d9`; (b) tarefas escritas |
| 4 — Categorias do histórico (achado 5) | Decidido: campo estruturado `category` (`diagnosis`, `surgery_hospitalization`, `exam`, `other`), permissões da `HealthRecordPolicy` atual; sem backfill por texto (registros antigos = `other`). Implementado e revisado (API + ficha + card de diagnósticos da visão geral); mergeado na `develop` | `536072e` |

### Recorte 1 — o que foi entregue e revisado

* `createRequestScope` (`shared/request-scope.ts`) em cinco stores: respostas de um residente anterior ou de uma leitura antiga não gravam; escritas concluídas depois da troca não alteram a lista atual; o estado é zerado ao trocar; `currentResident` também.
* Cabeçalho de alergias com estado **próprio de leitura** (`readLoading`, `readError`, `loadedResidentId` marcado só quando a resposta chega): mostra "verificando" ou falha, nunca a lista de outro residente, e uma escrita que falha não esconde as alergias já verificadas.
* Ações de dose da aba Medicamentos só existem se os dados pertencem ao residente aberto.
* Revisão: testes de store e de tela (A → B com respostas fora de ordem) **falham sem a correção** (verificado revertendo cada arquivo). Suíte web 1381 → 1387 testes na revisão.

### Recorte 2 — o que foi entregue e revisado

* `administrable_at` lido em `prescriptions/api.ts`; botão da próxima dose e ação do menu desabilitados até a janela abrir (um único timer, relido ao voltar para a aba), sem texto extra; sem `administrable_at` o botão não trava e a API decide; SOS e doses atrasadas preservados.
* 422 `dose_too_early` mostra o horário de abertura (pt-BR e en), com recarga; a função foi movida para `medications/dose-errors.ts`.
* SOS mostra **frequência e status separados**; texto "Se dor (SOS)" trocado por "Quando necessário (SOS)" (decisão de texto a confirmar com o produto); chave `status.conditional` removida.
* Revisão: os testes novos falham sem a correção (seção original e store sem a mensagem). Suíte web 1394 testes, lint e `vue-tsc` limpos.

### Decisão sobre os sinais vitais (recorte 3, parte b)

Decidido em 2026-11-23: os sinais vitais passam a ser gravados em **tabela própria** (`vital_signs`), para permitir relatórios, gráficos de evolução e dashboard. Hoje eles são texto entre tags (`[SINAIS_VITAIS]`) dentro de `nursing_notes.note`, lidos com regex no frontend: sem validação, sem consulta por período e, no card da ficha, limitados à primeira página de evoluções (o achado 3).

* **TASK-720 (API):** tabela, gravação na mesma transação da evolução, leitura (`/vital-signs`, `/vital-signs/latest`), auditoria e comando de importação das notas antigas.
* **TASK-721 (frontend):** formulário e lista da nota usando o contrato estruturado (com FR e Glicemia), card da visão geral lendo `/latest` com estados distintos de carregamento, falha e "sem registros", e rótulo de atividade para `VitalSign`.
* A **TASK-719** (Evolução Diária) passa a depender de ambas e foi reescrita para enviar `vital_signs` estruturado.
* Fora do escopo agora: séries, gráficos, relatórios, card no dashboard e faixas clínicas de alerta (tarefas futuras sobre `vital_signs`).

### Limites e pendências conhecidas

* Nenhum cenário foi validado no navegador.
* Escritas fora do residente atual lançam `Error("Resident changed")` sem texto traduzido, e `confirmSchedule` volta em silêncio se a dose não está no store; decidir o que o usuário deve ver.
* O timer da janela na ficha duplica o do `MedicationScheduleCard`; extrair um composable compartilhado quando for conveniente.
* A mesma falta de proteção contra resposta antiga existe em outros stores fora da ficha (por exemplo a agenda de medicamentos); fora do escopo desta issue.

## Critérios de aceite propostos

* [x] Reproduzir e corrigir respostas fora de ordem em trocas entre residentes; nenhum dado ou ação de A aparece na ficha de B após a troca, inclusive em erro e carregamento. (recorte 1)
* [x] O cabeçalho identifica carregamento e falha de alergias sem mostrar dados de outro residente ou sugerir ausência de alergias. (recorte 1)
* [ ] O filtro de evoluções busca todos os resultados correspondentes, inclusive além da primeira página, sem perder isolamento por unidade.
* [ ] O resumo de sinais vitais não afirma ausência com base apenas em uma página parcial; definir e testar a origem dos dados apresentados.
* [x] As duas ações de confirmação da aba Medicamentos respeitam a janela e continuam tratando a resposta autoritativa da API, inclusive PRN/SOS e doses atrasadas. (recorte 2)
* [ ] A apresentação das categorias de histórico segue decisão explícita e não transforma texto livre em fato clínico sem indicação.
* [ ] Testes cobrem permissões, isolamento entre unidades, auditoria dos fluxos de dados clínicos afetados, falhas e concorrência de respostas. Validar os cenários pertinentes no navegador.
* [ ] Executar os testes e verificações aplicáveis aos recortes aprovados, registrando resultados e limites.

## Fora do escopo desta issue

* Alterar prontuários, evoluções, alergias, prescrições ou doses existentes automaticamente.
* Presumir que o residente 50 ou outro residente específico sofreu os cenários descritos.
* Alterar a janela configurada, as regras de transição de dose ou a administração PRN/SOS.
* Implementar todos os achados em um único recorte sem revisão de dependências e decisões clínicas.
