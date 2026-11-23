## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`
* **Testes**: Vitest (`npm run test`) e Pest (`docker compose exec api php artisan test`)
* **Backend**: Laravel 13, em `api/`. Esta tarefa adiciona **um** endpoint de leitura (`daily-overview`)

Pressupostos já resolvidos (não refaça nem questione): o CRUD de notas de enfermagem da **TASK-106** (`/residents/{resident}/nursing-notes`) e a aba de notas da **TASK-407**. **Atenção:** os **sinais vitais não são mais texto na nota**. Eles passam a ser dados estruturados pela **TASK-720** (API) e **TASK-721** (frontend); leia essas duas tarefas antes de começar. Só as tags `[CATEGORIA]`, `[CONSCIENCIA]` (e a nova `[ESTADO_GERAL]`) continuam dentro do texto. Respeite estritamente o `AGENTS.md`, principalmente as seções de rotas, i18n, código compartilhado, auditoria e isolamento entre unidades.

**Dependências (todas na `develop` antes de começar):** (1) a correção da [ISSUE-011](../issues/ISSUE-011-ficha-do-residente-revisao-de-seguranca-e-usabilidade.md), que cria `web/src/shared/request-scope.ts` e o filtro de evoluções por data em `nursing-notes/store.ts`; (2) a [TASK-720](TASK-720-vital-signs-api.md) (tabela e API de sinais vitais); (3) a [TASK-721](TASK-721-vital-signs-web.md) (módulo `vital-signs`, formulário e ficha usando o contrato estruturado). Se algum deles faltar, **pare e avise**.

**Fonte da verdade:** este documento. `tmp/pages/paine-registro-rapido-evolucao.html` é a referência visual, conforme a seção **Referência visual**. **Esse arquivo não está em `tmp/pages/` hoje:** peça-o antes de começar a tela; sem ele, siga as tabelas desta tarefa. Se houver divergência, siga este documento e aponte-a na entrega.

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
* **Menu inferior** (`AppBottomNav.vue`): o cenário é celular, então **Evoluções** entra na barra principal. Verifique em 360 px. Se seis colunas não couberem com toque de 44 px, mova **Escalas** (`medications-schedule`) para o `MobileSecondaryMenu` e aponte a troca na entrega.

### Backend: `GET /api/nursing-notes/daily-overview`

* Registre a rota antes do grupo `residents/{resident}` em `api/routes/api.php`.
* Controller fino `NursingNoteDailyOverviewController` (`__invoke`), FormRequest `NursingNoteDailyOverviewRequest` (sem parâmetros nesta tarefa; a autorização fica na Policy), service `NursingNoteDailyOverviewService` e resource `NursingNoteDailyOverviewResource`.
* Autorização: `NursingNotePolicy::viewAny`. Papéis sem leitura recebem `403`.
* Escopo: `facility_id` vem **sempre** de `auth()->user()`. Não aceite `facility_id` nem `resident_id` do cliente.
* Uma consulta para os residentes e uma agregada para as notas do dia (`whereBetween('recorded_at', [$start->utc(), $end->utc()])`). Sem N+1.
* Ordenação: pendentes primeiro e, dentro de cada grupo, por nome.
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
* Crie `web/src/modules/nursing-notes/domain/note-format.ts` com `buildNoteText(form)` e `parseNoteText(text)` **só para essas tags e o texto livre**, e mova para lá a lógica hoje duplicada em `NursingNotesSection.vue`. A aba de notas e a nova tela passam a usar esse módulo. A leitura **legada** do bloco `[SINAIS_VITAIS]` continua em `domain/vitals.ts` (`parseVitalSignsFromNote`), usada só para notas antigas.
* Compatibilidade: notas antigas, sem tags ou sem os campos novos, continuam abrindo e exibindo sem erro. Os nomes das tags existentes não mudam.
* A aba de notas da ficha passa a exibir e editar **Estado geral** (a TASK-721 já cuida de FR e Glicemia), para que uma nota criada pela nova tela seja editável na ficha sem perder dados.

### Tela

| # | Bloco | Conteúdo |
|---|---|---|
| 1 | Cabeçalho | Título "Evolução Diária", data de hoje formatada com `d()` e a unidade do usuário |
| 2 | Contadores | **Pendentes**, **Concluídos** e **Total**, mais "X% finalizado" (`completed / total`, sem divisão por zero) |
| 3 | Busca e filtros | Busca por nome ou quarto, sem diferenciar acentos ou maiúsculas; chips **Todos**, **Pendentes** e **Concluídos** com contagem. O filtro é local, sobre a resposta da API |
| 4 | Lista | Um card por residente, na ordem da API |
| 5 | Formulário rápido | Abre sobre a lista ao tocar no botão do card |

**Card pendente:** faixa lateral e selo **Pendente** em destaque (tokens `tertiary`/`secondary`, como no template), iniciais ou foto, nome, idade (calculada de `birth_date`), quarto e ala, `ResidentCareStatusBadge` e botão **Registrar evolução**, de largura total e altura mínima de 48 px.

**Card concluído:** estilo discreto, ícone de check, "Evoluído às HH:mm por {autor}" (`d()` com hora) e botão secundário **Complementar observação**, que abre o formulário para uma **nova** nota. Não edita a anterior.

**Formulário rápido** (cabeçalho com nome, idade e quarto do residente):

1. **Sinais vitais**: grade de inputs numéricos grandes (`inputmode="decimal"`/`numeric`) para PA (sistólica e diastólica), FC, Temp, SpO2, Glicemia e FR, todos opcionais, usando os campos, rótulos e faixas do domínio `vital-signs` (TASK-721) e enviando `vital_signs` estruturado.
2. **Avaliação**: chips de toque único para **Estado geral** e **Nível de consciência**, mais um seletor compacto de **Categoria** (padrão `routine`).
3. **Descrição**: textarea com **frases rápidas**. Cada chip acrescenta uma frase ao fim do texto. As frases ficam no catálogo (`nursingNotes.daily.quickPhrases`), nos dois idiomas, e começam com as quatro do template: dieta bem tolerada, sem queixas álgicas, mudança de decúbito 2/2h e sono preservado.
4. **Ações**: **Salvar evolução** (primário) e **Cancelar**.

Regras do formulário:

* `shift` sugerido pela hora local (manhã 06–12h, tarde 12–18h, noite 18–06h) e editável. `recorded_at` é o instante do envio.
* Exige texto ou pelo menos um campo estruturado (sinal vital, estado geral, consciência) preenchido; não envie nota vazia. A API exige `note`: se só houver campos estruturados, monte o texto com as tags de avaliação.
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

* `nursing-notes/__tests__/note-format.test.ts`: ida e volta de `buildNoteText`/`parseNoteText` com categoria, consciência e estado geral, nota antiga, texto livre sem tags e campos vazios omitidos.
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
