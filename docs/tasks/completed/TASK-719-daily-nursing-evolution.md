## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`
* **Testes**: Vitest (`npm run test`) e Pest (`docker compose exec api php artisan test`)
* **Backend**: Laravel 13, em `api/`. Esta tarefa adiciona **um** endpoint de leitura (`daily-overview`)

Pressupostos já resolvidos (não refaça nem questione): o CRUD de notas de enfermagem da **TASK-106** (`/residents/{resident}/nursing-notes`) e a aba de notas da **TASK-407**. **Atenção:** os **sinais vitais não são mais texto na nota**. Eles passam a ser dados estruturados pela **TASK-720** (API) e **TASK-721** (frontend); leia essas duas tarefas antes de começar. Só as tags `[CATEGORIA]`, `[CONSCIENCIA]` (e a nova `[ESTADO_GERAL]`) continuam dentro do texto. Respeite estritamente o `AGENTS.md`, principalmente as seções de rotas, i18n, código compartilhado, auditoria e isolamento entre unidades.

**Dependências (todas na `develop` antes de começar):** (1) a correção da [ISSUE-011](../../issues/ISSUE-011-ficha-do-residente-revisao-de-seguranca-e-usabilidade.md), **já concluída** (`web/src/shared/request-scope.ts` e o filtro de evoluções por data em `nursing-notes/store.ts` existem); (2) a [TASK-720](TASK-720-vital-signs-api.md) (tabela e API de sinais vitais); (3) a [TASK-721](TASK-721-vital-signs-web.md) (módulo `vital-signs` com `VitalSignsFields.vue`, faixas e payload, formulário e ficha usando o contrato estruturado). Verifique com `ls web/src/modules/vital-signs/components/VitalSignsFields.vue` e `grep -n vital_signs api/app/Http/Resources/NursingNoteResource.php`. Se algo faltar, **pare e avise**.

**Fonte da verdade:** este documento. [`docs/tasks/assets/TASK-719-painel-registro-rapido-evolucao.html`](../assets/TASK-719-painel-registro-rapido-evolucao.html) é a referência visual (export do Google Stitch, versionado; a cópia em `tmp/pages/` é ignorada pelo Git e não deve ser usada como referência), conforme a seção **Referência visual**. Se houver divergência, siga este documento e aponte-a na entrega.

**Código de referência (siga estes padrões):**

* `api/app/Http/Controllers/Api/NursingNoteController.php`, `api/app/Policies/NursingNotePolicy.php`, `api/app/Http/Resources/NursingNoteResource.php`
* `api/app/Services/DashboardSummaryService.php`: como calcular "hoje" no fuso do sistema (`SystemSettingsService::timezone()`) com datas gravadas em UTC
* `api/tests/Feature/NursingNoteApiTest.php`
* `web/src/modules/residentes/views/sections/NursingNotesSection.vue`: formulário atual de evolução (`buildNotePayload`, `extractFormFromNote`, `cleanNoteText`)
* `web/src/modules/vital-signs/` (TASK-721), `web/src/modules/nursing-notes/domain/vitals.ts` (leitura legada), `api.ts`, `store.ts`, `messages.ts`
* `web/src/modules/residentes/components/ResidentCareStatusBadge.vue`
* `web/src/shared/request-scope.ts`, `web/src/shared/composables/useToast.ts`

## Tarefa: TASK-719 — Evolução Diária dos Residentes

### Cenário de uso

A profissional circula pela instituição com o celular na mão, avaliando os residentes. Ela precisa ver de imediato quem ainda não teve evolução registrada hoje e registrar cada uma em poucos toques, sem passar por vários menus nem abrir a ficha de cada residente.

### Objetivo

Criar a página **Evolução Diária dos Residentes**, um painel operacional do dia que mostra:

* o total de residentes ativos;
* quantos já têm evolução registrada hoje;
* quantos estão pendentes;
* a lista de todos os residentes ativos, com destaque visual para os pendentes;
* um formulário rápido (bottom sheet no celular, painel lateral ou modal no desktop) para registrar a evolução sem sair da tela.

**Evolução = `NursingNote`.** Não existe outra entidade de evolução no sistema e esta tarefa não cria uma. A gravação usa o endpoint que já existe: `POST /residents/{resident}/nursing-notes`.

### Regra de "registrado hoje"

* Um residente está **concluído** quando tem pelo menos uma `NursingNote` não excluída com `recorded_at` dentro do dia corrente no fuso do sistema (`SystemSettingsService::timezone()`). Caso contrário, está **pendente**.
* Vale qualquer nota do dia, de qualquer autor, incluindo as notas em texto livre já existentes, sem tags.
* Entram somente residentes da unidade do usuário com `status` `active`.

### Rota e acesso

* Rota autenticada `/evolucoes`, `name: "daily-evolution"`, `meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] }`. Os papéis espelham o `create` da `NursingNotePolicy`. Um `head_nurse` entra pelo papel `nurse`.
* **Menu lateral** (`AppSidebar.vue`): item **Evoluções** (ícone `assignment`) logo após **Residentes**, com os mesmos `roles`.
* **Menu inferior** (`AppBottomNav.vue`): o cenário é celular, então **Evoluções** entra na barra principal, logo após **Residentes**. Atenção ao estado atual do componente:
  * `mainNav` é uma lista fixa **sem filtragem por papel** e a grade é `grid-cols-5` fixa (4 itens + "Mais"). Para mostrar **Evoluções** só para `admin`/`nurse`/`caregiver`, acrescente `roles?: UserRole[]` aos itens, filtre com `usePermission().hasRole` (como `AppSidebar.vue`, função `hasRoleForNav`) e calcule a grade pelo número de itens visíveis + 1. Tailwind v4 não gera classes montadas dinamicamente: use um mapa literal (`{ 5: "grid-cols-5", 6: "grid-cols-6" }`).
  * Inclua `daily-evolution` em `isNavActive` (rota exata) e confira que `isNavActive("resident-list")` (`startsWith("resident")`) não marca Residentes quando a rota é `daily-evolution`.
  * Os itens existentes continuam sem `roles` (visíveis para todos, como hoje): não mude a visibilidade deles nesta tarefa.
  * Em 360 px, seis colunas dão cerca de 60 px cada: o alvo de 44 px cabe; o rótulo deve caber em uma linha (`truncate` + `title`). Se o rótulo de algum item truncar de forma ilegível nos dois idiomas, mova **Escalas** (`medications-schedule`) para o `MobileSecondaryMenu` (com o mesmo `isMoreActive` atualizado) e aponte a troca na entrega. Não decida isso sem testar no navegador.

### Backend: `GET /api/nursing-notes/daily-overview`

* Registre a rota dentro do grupo autenticado (`auth:sanctum`) de `api/routes/api.php`, junto das demais rotas de topo (fora do prefixo `residents/{resident}`; não há colisão de parâmetro).
* Controller fino `NursingNoteDailyOverviewController` (`__invoke`), FormRequest `NursingNoteDailyOverviewRequest` (sem parâmetros nesta tarefa; a autorização fica na Policy), service `NursingNoteDailyOverviewService` e resource `NursingNoteDailyOverviewResource`.
* Autorização: `NursingNotePolicy::viewAny`. Papéis sem leitura recebem `403`.
* Escopo: `facility_id` vem **sempre** de `auth()->user()`. Não aceite `facility_id` nem `resident_id` do cliente.
* Intervalo do dia igual ao filtro `date` de `NursingNoteController::index`: `$start = Carbon::now($tz)->startOfDay()`, `$end = $start->copy()->addDay()`, e `where('recorded_at', '>=', $start->copy()->utc())->where('recorded_at', '<', $end->copy()->utc())` (intervalo semiaberto, correto na mudança de horário de verão; não use `whereBetween`, que inclui o fim). `meta.date` é `$start->toDateString()` no fuso do sistema.
* **Número constante de consultas**, sem N+1. Um caminho simples e portátil (MySQL e SQLite):
  1. residentes ativos da unidade com `with('wing:id,name')`, ordenados por nome;
  2. notas do dia desses residentes (`whereIn('resident_id', …)`, sem as excluídas, que o `SoftDeletes` já remove), selecionando só `id`, `resident_id`, `author_id`, `recorded_at`, com `with('author:id,name')`, ordenadas por `recorded_at desc, id desc`;
  3. agrupamento em PHP (`groupBy('resident_id')`): `notes_today` = contagem; a primeira nota do grupo dá `last_recorded_at` e `last_author` (desempate por `id desc` quando dois `recorded_at` são iguais).

  Não use subconsulta correlacionada por residente. O teste de queries constantes (1 × 20 residentes) é o critério.
* Ordenação: pendentes primeiro e, dentro de cada grupo, por nome (comparação do banco; o frontend não reordena).
* `photo_url` passa pelo `AvatarService::url()`, como no `ResidentResource`. `birth_date` no mesmo formato ISO do `ResidentResource`.
* Auditoria: dispare `RecordAccessed(NursingNote::class, null, null, $user->id, 'view')`. Não crie evento novo.
* Resposta (sem paginação; uma unidade tem dezenas ou poucas centenas de residentes ativos):

```json
{
  "data": [
    {
      "resident": {
        "id": 12,
        "name": "Helena Moreira",
        "birth_date": "1939-03-02T00:00:00+00:00",
        "room": "308-A",
        "wing": { "id": 3, "name": "Ala Sul" },
        "care_status": "special_care",
        "photo_url": "https://…"
      },
      "status": "pending",
      "notes_today": 0,
      "last_recorded_at": null,
      "last_author": null
    }
  ],
  "meta": { "date": "2026-11-23", "total": 42, "completed": 25, "pending": 17 }
}
```

* `status` é `pending` ou `completed`, em inglês. O frontend traduz o rótulo.
* `last_author` é `{ "id", "name" }` do autor da nota mais recente do dia. Nunca exponha outros campos de `User`.
* Nenhuma alteração no `POST`/`PUT` de notas: o texto continua livre (`note`, `shift`, `recorded_at`).

### Formato da nota (frontend)

O formulário rápido grava a evolução pelo `POST /residents/{resident}/nursing-notes` assim:

* **Sinais vitais** vão em `vital_signs` (objeto estruturado, contrato da TASK-720/721): `systolic_pressure`, `diastolic_pressure`, `heart_rate`, `temperature`, `oxygen_saturation`, `respiratory_rate`, `blood_glucose`, com as mesmas faixas de plausibilidade e rótulos do domínio `vital-signs` (TASK-721). **Não** gere o bloco `[SINAIS_VITAIS]` nem reimplemente regex de sinais vitais.
* **Avaliação** continua como tags dentro de `note`: `[CATEGORIA]`, `[CONSCIENCIA]` (`lucid`, `drowsy`, `agitated`, `attention`) e a nova `[ESTADO_GERAL]` com `good`, `regular` e `compromised` (rótulos "Bom / Estável", "Regular" e "Comprometido").
* Crie `web/src/modules/nursing-notes/domain/note-format.ts` com `buildNoteText(form)` e `parseNoteText(text)` **só para essas tags e o texto livre**, e mova para lá a lógica hoje duplicada em `NursingNotesSection.vue` (`buildNotePayload`, a parte de tags de `extractFormFromNote`, `extractCategory`, `cleanNoteText`). A aba de notas e a nova tela passam a usar esse módulo. A leitura **legada** do bloco `[SINAIS_VITAIS]` continua em `domain/vitals.ts` (`parseVitalSignsFromNote`), usada só para notas antigas.
* Contrato sugerido:

  ```ts
  export const NOTE_CATEGORIES = ["routine", "clinical_incident", "complaint", "post_medication", "other"] as const;
  export const CONSCIOUSNESS_LEVELS = ["lucid", "drowsy", "agitated", "attention"] as const;
  export const GENERAL_CONDITIONS = ["good", "regular", "compromised"] as const;

  export interface NoteTags {
    category: NoteCategory | null;
    consciousness: ConsciousnessLevel | null;
    generalCondition: GeneralCondition | null;
  }
  export interface ParsedNote extends NoteTags {
    text: string;                     // texto livre, sem as tags e sem o bloco legado
    legacyVitalsBlock: string | null; // bloco [SINAIS_VITAIS]…[/SINAIS_VITAIS] original, byte a byte
  }
  export function buildNoteText(input: ParsedNote): string;      // tags nulas são omitidas
  export function parseNoteText(note: string): ParsedNote;
  ```

  Ordem das tags no texto gerado (nota nova): `[CATEGORIA]`, `[CONSCIENCIA]`, `[ESTADO_GERAL]`, depois o texto livre. **Ida e volta exata:** uma nota existente cujos valores não mudaram deve voltar com o texto idêntico, inclusive ordem das tags, quebras de linha e a posição do bloco legado. A forma mais segura é editar o texto original **no lugar** (substituir só o conteúdo de uma tag alterada, acrescentar só a tag nova, trocar só o trecho de texto livre) em vez de remontá-lo do zero. Uma nota que é só o bloco legado continua sendo só o bloco: nunca gera `note: ""`. Tag com valor desconhecido é lida como `null` e **não** é removida do texto (fica visível, não some em silêncio).
* **Não invente dado clínico (corrige um bug atual).** Hoje `extractFormFromNote` (`NursingNotesSection.vue`) usa `consciousness = "lucid"` quando a tag não existe, e o formulário de criação começa com `lucid`. Com isso, editar uma nota antiga em texto livre grava `[CONSCIENCIA]lucid` sem que ninguém tenha avaliado. A regra passa a ser:
  * `parseNoteText` devolve `null` para tag ausente (nunca um padrão);
  * **consciência** e **estado geral** começam **sem seleção** na criação, na ficha e na nova tela, e permitem desmarcar (tocar de novo no chip selecionado);
  * **categoria** começa em `routine` na criação (é classificação, não avaliação). Na edição de uma nota sem a tag, o seletor mostra `routine`, mas a tag só é gravada se o usuário mudar o seletor ou se a nota já tinha a tag (guarde `hadCategoryTag` no estado do formulário).
* Compatibilidade: notas antigas, sem tags ou sem os campos novos, continuam abrindo e exibindo sem erro. Os nomes das tags existentes não mudam. Abrir e salvar uma nota antiga sem mudar nada deve produzir o **mesmo texto** (teste de ida e volta). Isso vale também para notas com bloco `[SINAIS_VITAIS]`: pela TASK-721 o bloco é histórico e **nunca** sai do texto. `buildNoteText` recebe o bloco preservado (campo `legacyVitalsBlock: string | null` em `ParsedNote`, extraído por `parseNoteText`) e o reinsere na posição original. A conversão para `vital_signs` estruturado é decidida pela TASK-721 e não altera o `note`.
* A aba de notas da ficha passa a exibir e editar **Estado geral** (a TASK-721 já cuida de FR e Glicemia), para que uma nota criada pela nova tela seja editável na ficha sem perder dados.
* Reaproveite `VitalSignsFields.vue`, `toVitalSignsPayload` e `validateVitalSigns` do módulo `vital-signs` (TASK-721). Não crie uma segunda grade de inputs.

### Tela

| # | Bloco | Conteúdo |
|---|---|---|
| 1 | Cabeçalho | Título "Evolução Diária", data de hoje formatada com `d()` e a unidade do usuário |
| 2 | Contadores | **Pendentes**, **Concluídos** e **Total**, mais "X% finalizado" (`completed / total`, sem divisão por zero) |
| 3 | Busca e filtros | Busca por nome ou quarto, sem diferenciar acentos ou maiúsculas; chips **Todos**, **Pendentes** e **Concluídos** com contagem. O filtro é local, sobre a resposta da API |
| 4 | Lista | Um card por residente, na ordem da API |
| 5 | Formulário rápido | Abre sobre a lista ao tocar no botão do card |

**Card pendente:** faixa lateral e selo **Pendente** em destaque (tokens `tertiary`/`secondary`, como no template), iniciais ou foto, nome, idade (calculada de `birth_date`), quarto e ala, `ResidentCareStatusBadge` e botão **Registrar evolução**, de largura total e altura mínima de 48 px.

* **Idade:** `birth_date` chega como `1939-03-02T00:00:00+00:00`. Não use `new Date(birth_date)` direto: em UTC-3 isso vira 01/03 às 21h e a idade sai errada no dia do aniversário. Use só a parte `YYYY-MM-DD` (`birth_date.slice(0, 10)`) e compare ano, mês e dia com a data local. Se já existir helper de idade no módulo `residentes`, reaproveite; senão, crie uma função pura testada (data de aniversário hoje, amanhã, 29/02).
* **Busca sem acento:** normalize com `normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()` (função pura em `shared/`, se não houver uma, já que não tem domínio), comparando nome e quarto.
* Componentes sugeridos em `web/src/modules/nursing-notes/components/daily/`: `DailyEvolutionCounters.vue`, `DailyEvolutionResidentCard.vue`, `QuickEvolutionSheet.vue`. A view fica em `web/src/modules/nursing-notes/views/DailyEvolutionView.vue`, com um store ou composable próprio (`useDailyOverview`) que guarda a resposta, o estado de carregamento/erro e o `reload()`.

**Card concluído:** estilo discreto, ícone de check, "Evoluído às HH:mm por {autor}" (`d()` com hora) e botão secundário **Complementar observação**, que abre o formulário para uma **nova** nota. Não edita a anterior.

**Formulário rápido** (cabeçalho com nome, idade e quarto do residente):

1. **Sinais vitais**: grade de inputs numéricos grandes (`inputmode="decimal"`/`numeric`) para PA (sistólica e diastólica), FC, Temp, SpO2, Glicemia e FR, todos opcionais, usando os campos, rótulos e faixas do domínio `vital-signs` (TASK-721) e enviando `vital_signs` estruturado.
2. **Avaliação**: chips de toque único para **Estado geral** e **Nível de consciência**, mais um seletor compacto de **Categoria** (padrão `routine`).
3. **Descrição**: textarea com **frases rápidas**. Cada chip acrescenta uma frase ao fim do texto. As frases ficam no catálogo (`nursingNotes.daily.quickPhrases`), nos dois idiomas, e começam com as quatro do template: dieta bem tolerada, sem queixas álgicas, mudança de decúbito 2/2h e sono preservado.
4. **Ações**: **Salvar evolução** (primário) e **Cancelar**.

Regras do formulário:

* `shift` sugerido pela hora local do navegador (manhã 06–12h, tarde 12–18h, noite 18–06h; limites: 12:00 já é tarde, 18:00 já é noite, 06:00 já é manhã) e editável. Função pura testada. `recorded_at` é o instante do envio (`new Date().toISOString()`).
* Exige texto ou pelo menos um campo estruturado (sinal vital, estado geral, consciência) preenchido; não envie nota vazia. **A categoria não conta** (ela tem padrão). Enquanto a regra não for satisfeita, **Salvar evolução** fica desabilitado com uma dica curta (`nursingNotes.daily.form.emptyHint`).
* A API exige `note` não vazio. Se só houver sinais vitais, sem texto e sem estado geral/consciência, o `note` fica apenas com a tag `[CATEGORIA]` (que já é texto não vazio). Teste esse caso.
* O formulário rápido é novo a cada abertura: não reaproveita o que foi digitado para outro residente. Fechar com conteúdo digitado pede confirmação (`nursingNotes.daily.form.discardConfirm`).
* Acessibilidade do bottom sheet: `role="dialog"`, `aria-modal="true"`, foco no primeiro campo ao abrir, `Esc` fecha, foco volta ao botão do card ao fechar, rolagem do fundo travada. Siga o padrão de modal já usado em `NursingNotesSection.vue` se houver.
* Ao salvar: toast de sucesso, fecha o formulário, recarrega o painel e o card passa para **concluído** sem recarregar a página. Em erro 422/403, mostre a mensagem traduzida com `extractApiErrorLocalized` e mantenha o que foi digitado.
* Use `createRequestScope` para descartar respostas atrasadas ao recarregar o painel ou trocar de residente com uma requisição em andamento.

### Estados

* Carregando: skeleton dos contadores e cards.
* Erro do painel: mensagem e **Tentar novamente**.
* Nenhum residente ativo: estado vazio.
* Todos concluídos: mensagem positiva acima da lista.
* Textos novos ficam em `nursingNotes.daily` (`web/src/modules/nursing-notes/messages.ts`), em `pt-BR` e `en`. Reaproveite as chaves de turno, categoria e consciência que já existem.

### Referência visual

Use o template para hierarquia, espaçamento e ergonomia de toque. Recrie como componentes Vue sem copiar o HTML, e ignore o cabeçalho e o menu inferior do template (o app shell já fornece os seus).

| Elemento do template | O que fazer |
|---|---|
| Contadores Pendentes e Concluídos, total e % finalizado | Implementar |
| Busca e chips de status | Implementar, sem o botão "tune" (não há filtros avançados) |
| Card pendente com destaque e botão grande | Implementar |
| Card concluído com horário e autor | Implementar com `last_recorded_at` e `last_author` |
| "Complementar observação" | Implementar como nova nota |
| Sinais vitais PA, FC, Temp, SpO2, Glicemia e FR | Implementar |
| Estado geral e nível de consciência | Implementar; a consciência usa os valores atuais do sistema, não "Confusa/Torporosa" do template |
| Descrição clínica com frases rápidas | Implementar |
| Contador e chip **Rascunhos / Em andamento**, card "Continuar registro" | Ignorar: não existe rascunho (ver melhorias) |
| "Plantão Diurno em Andamento", badge da enfermeira com COREN e escala, "Online" | Ignorar: não existem na API |
| Selo **Grau I/II/III** | Ignorar; usar `ResidentCareStatusBadge` |
| Alertas "Dieta pastosa / Risco de queda", "Acamada", "Independente", "Monitorar PA" | Ignorar: não existem na API |
| Interpretação dos sinais ("Normotensa", "Afebril"…) | Ignorar: não há faixas clínicas definidas no sistema |
| Aceitação alimentar | Ignorar: já é registrada no SeniorNutri (`/nutrition/caregiver`) |
| Eliminações, mobilidade e integridade cutânea | Ignorar nesta tarefa (ver melhorias) |
| "Concluir & assinar evolução" | Usar **Salvar evolução**: não há assinatura |
| "Ordenado por prioridade" | Usar "pendentes primeiro": não há prioridade clínica |

### Arquivos esperados

| Camada | Arquivo |
|---|---|
| API | `api/app/Http/Controllers/Api/NursingNoteDailyOverviewController.php`, `api/app/Http/Requests/NursingNoteDailyOverviewRequest.php`, `api/app/Services/NursingNoteDailyOverviewService.php`, `api/app/Http/Resources/NursingNoteDailyOverviewResource.php`, rota em `api/routes/api.php` |
| Teste API | `api/tests/Feature/NursingNoteDailyOverviewTest.php` |
| Domínio web | `web/src/modules/nursing-notes/domain/note-format.ts` (+ teste), helpers de turno e idade |
| API/estado web | `getDailyOverview()` em `web/src/modules/nursing-notes/api.ts`; `useDailyOverview` (composable ou store) com `createRequestScope` |
| Tela | `web/src/modules/nursing-notes/views/DailyEvolutionView.vue` e componentes em `components/daily/` |
| Ficha | `NursingNotesSection.vue` passa a usar `note-format.ts` e ganha **Estado geral** |
| Navegação | rota em `web/src/router`, `AppSidebar.vue`, `AppBottomNav.vue` (e `MobileSecondaryMenu.vue` só se Escalas mudar de lugar) |
| i18n | `nursingNotes.daily.*` e `nursingNotes.generalCondition.*` em `web/src/modules/nursing-notes/messages.ts` (pt-BR e en); `common.nav.dailyEvolution` |

### Ordem sugerida

1. Backend: service + teste (limite do dia e queries constantes primeiro), depois controller, request, resource e rota. `php artisan test` e `pint --test`.
2. `note-format.ts` com testes de ida e volta; troque `NursingNotesSection.vue` para usá-lo, corrigindo os padrões de consciência. Rode os testes da ficha **antes** de seguir.
3. Estado geral na ficha.
4. `getDailyOverview` + composable/store com descarte de resposta tardia.
5. Tela: contadores, filtros, cards, estados; depois o formulário rápido.
6. Rota e menus (lateral e inferior com filtragem por papel).
7. Teste no navegador em 360 px e no desktop: registrar um pendente, complementar um concluído, abrir na ficha a nota criada e editá-la.

### Testes

**Pest** (`api/tests/Feature/NursingNoteDailyOverviewTest.php`):

* `admin`, `nurse`, `head_nurse` e `caregiver` recebem `200`; `familiar`, `kitchen` e `nutritionist` recebem `403`; não autenticado recebe `401`.
* **Isolamento:** residentes e notas da unidade B nunca aparecem para um usuário da unidade A, nem nos contadores.
* Só residentes `active` entram.
* Limite do dia no fuso do sistema: nota às 23:30 locais de ontem (já "hoje" em UTC) não conta; nota às 00:10 locais de hoje conta.
* Nota excluída (soft delete) não conta.
* `notes_today`, `last_recorded_at` e `last_author` corretos com várias notas de autores diferentes no dia.
* `meta.total = meta.completed + meta.pending` e a ordenação com pendentes primeiro.
* A resposta não expõe campos de `User` além de `id` e `name`.
* `Event::fake()` + `assertDispatched(RecordAccessed::class)`.
* Número de queries constante com 1 e com 20 residentes.

**Vitest:**

* `nursing-notes/__tests__/note-format.test.ts`: ida e volta de `buildNoteText`/`parseNoteText` com categoria, consciência e estado geral, nota antiga, texto livre sem tags e campos vazios omitidos; tag ausente vira `null` (nunca `lucid`); tag com valor desconhecido fica no texto; nota antiga aberta e salva sem mudanças gera o mesmo texto, inclusive com bloco `[SINAIS_VITAIS]` no início, no meio e no fim, e com tags fora da ordem padrão; nota composta só pelo bloco legado volta idêntica (nunca `""`); trocar só a consciência altera só o conteúdo dessa tag.
* `NursingNotesSection`: editar uma nota antiga sem `[CONSCIENCIA]` e salvar sem mexer **não** acrescenta `[CONSCIENCIA]lucid`; criar sem marcar consciência não gera a tag.
* Helpers puros: turno nos limites (05:59, 06:00, 11:59, 12:00, 17:59, 18:00), idade no dia do aniversário com `birth_date` em UTC.
* `AppBottomNav`: com `familiar`, a grade tem 5 colunas e não mostra Evoluções; com `caregiver`, mostra Evoluções e usa a classe da grade correspondente; Residentes não fica ativo na rota `daily-evolution`.
* `vitals.test.ts` (leitura legada) continua passando.
* Salvar pela tela envia `vital_signs` estruturado e **não** envia o bloco `[SINAIS_VITAIS]`.
* `DailyEvolutionView.test.ts`: contadores e %, filtros e busca sem acento, destaque do pendente, salvar move o card para concluído, erro de salvar mantém o texto, recarga tardia descartada, botão de tentar novamente.
* `NursingNotesSection`: editar uma nota criada pela nova tela não perde sinais vitais (inclusive Glicemia e FR) nem Estado geral.
* Rotas: `/evolucoes` bloqueada para `familiar`/`kitchen`, liberada para `caregiver`. Menu lateral e inferior mostram **Evoluções** só para esses papéis.
* `locales.test.ts`: paridade das chaves novas.

### Critérios de aceite

* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`; `php artisan test` e `pint --test` passam em `api/`.
* [ ] A tela carrega com **uma** chamada à API (`daily-overview`), não uma por residente.
* [ ] Em 360 px: sem rolagem horizontal, toques com pelo menos 44 px e o formulário utilizável com uma mão.
* [ ] Registrar a evolução de um pendente leva no máximo 3 toques mais a digitação: abrir, preencher e salvar.
* [ ] Depois de salvar, contadores e card refletem a nova nota sem recarregar a página.
* [ ] Uma nota criada pela tela abre e edita na aba de notas da ficha sem perder campos.
* [ ] Notas antigas continuam exibidas como antes na ficha e na visão geral.
* [ ] Nenhum residente ou nota de outra unidade aparece.
* [ ] Nenhum texto fica fora dos catálogos e nenhum valor da API é traduzido, só os rótulos.

### O que NÃO fazer nesta tarefa

* Não crie tabela, coluna ou model de evolução ou de rascunho. A evolução é a `NursingNote`. Os sinais vitais **já** são estruturados (TASK-720/721): não os leve de volta para o texto.
* Não altere `StoreNursingNoteRequest`, `UpdateNursingNoteRequest` nem a `NursingNotePolicy` (a API de sinais vitais já está pronta pela TASK-720).
* Não renomeie as tags `[CATEGORIA]` e `[CONSCIENCIA]`.
* Não crie eventos de auditoria novos.
* Não implemente navegação entre dias, rascunhos, assinatura, grau de dependência, alertas clínicos nem interpretação automática de sinais vitais.
* Não registre alimentação nesta tela.
* Não invente cores: use os tokens de `web/src/style.css`.
* Não adicione dependências.

### Melhorias futuras (fora do escopo, registradas para outras tarefas)

1. ~~Sinais vitais estruturados~~: **feito** pelas TASK-720 (API) e TASK-721 (frontend). Séries, gráficos e relatórios sobre `vital_signs` ficam para uma tarefa própria (melhorias da TASK-720).
2. **Rascunhos de evolução.** O template prevê "Rascunhos / Em andamento" e "Continuar registro". Exige um estado `draft` na nota (ou rascunho local por residente), com regra clara de que rascunho não conta como concluído nem entra no prontuário.
3. **Grau de dependência (RDC 502/2021, Grau I/II/III).** Campo no `Resident`, com histórico, usado no card e para priorizar a fila.
4. **Alertas clínicos no card.** Risco de queda, acamado, dieta (já existe a prescrição nutricional do SeniorNutri) e alergias graves podem virar selos no card, desde que venham de dados reais.
5. **Faixas de referência dos sinais vitais.** Interpretação ("Normotensa", "Febril") e alerta de valor fora da faixa, com faixas configuradas pela instituição, não fixas no código (os limites da TASK-720 são só de plausibilidade).
6. **Meta por turno.** Hoje a regra é uma evolução por dia. Instituições que exigem evolução por turno precisariam de contadores por `shift` e de uma configuração em `SystemSettings`.
7. **Navegação entre dias.** Parâmetro `date` no endpoint, para a coordenação conferir pendências de dias anteriores.
8. **Assinatura profissional.** Registro de conselho (COREN) no usuário e assinatura da evolução, conforme exigência legal do prontuário.
9. **Eliminações, mobilidade e integridade cutânea.** Campos estruturados próprios, com escala de lesão por pressão, em vez de texto livre.
10. **Uso offline.** O cenário é circular pela instituição; uma fila local de envio para áreas sem sinal evitaria perda de registros.
11. **Indicador no dashboard.** Card "Evoluções pendentes hoje" no dashboard, reaproveitando o service desta tarefa.

### Entrega

Trabalhe na branch `feature/TASK-719-daily-nursing-evolution`, criada depois da ISSUE-011 estar na base. Prepare as alterações para commit seguindo Conventional Commits (`feat: add daily nursing evolution panel`) e aguarde aprovação antes de commitar, fazer push ou abrir o PR. Na entrega, informe o que foi testado no navegador (inclusive em 360 px) e o que ficou só em testes automatizados.
