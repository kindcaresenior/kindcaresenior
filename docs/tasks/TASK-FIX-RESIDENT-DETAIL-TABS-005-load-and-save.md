# TASK-FIX-RESIDENT-DETAIL-TABS-005

## Carregamento e Salvamento das Abas do Detalhe de Residente — KindCareSenior

**Projeto:** `KindCareSenior`

**Diretórios:** `web/` e `api/`

**Branch sugerida:**

```text
fix/TASK-FIX-RESIDENT-DETAIL-TABS-005-load-and-save
```

---

# 1. Objetivo

Garantir que as abas da tela:

```text
/residentes/:id
```

carreguem dados reais da API e **consigam salvar** novos registros, com **erro sempre visível** quando a chamada falhar.

Abas em escopo:

```text
Histórico de Saúde
Evoluções de Enfermagem
Medicamentos
Alergias
```

Esta **não** é uma task de responsividade/layout. A composição desktop e mobile atual deve ser preservada; o que muda é o comportamento de dados (leitura, escrita, exibição de erro, navegação).

A auditoria completa (front + back) que originou esta task identificou validações do backend que rejeitam payloads legítimos do frontend, erros de salvamento escondidos atrás de modais, botões sem handler e listas truncadas. Cada problema está mapeado abaixo com `arquivo:linha`.

---

# 2. Contexto atual

## 2.1 Frontend

```text
web/src/modules/residentes/views/ResidentDetailView.vue   ← define as 5 abas, monta só a ativa
web/src/modules/residentes/views/sections/
  HealthRecordsSection.vue        ← aba Histórico de Saúde
  NursingNotesSection.vue         ← aba Evoluções de Enfermagem
  ResidentMedicationsSection.vue  ← aba Medicamentos
  AllergiesSection.vue            ← aba Alergias
web/src/modules/health-records/{api.ts,store.ts}
web/src/modules/nursing-notes/{api.ts,store.ts}
web/src/modules/prescriptions/{api.ts,store.ts}   ← prescrições, schedules e catálogo
web/src/modules/allergies/{api.ts,store.ts}
```

Padrão de `resident_id`: **rota aninhada** `/residents/{id}/...` em todas as sub-recursos. Exceção: `GET /medication-schedules` usa query param `resident_id` + `date`.

Erros: stores capturam e expõem `error`; as views usam `catch {}`. A mensagem 422 hoje vira o genérico
"Verifique os campos informados e tente novamente." (`web/src/shared/errors.ts`).

## 2.2 Backend

```text
api/routes/api.php                         ← rotas residents/{id}/health-records|nursing-notes|allergies|prescriptions
api/app/Http/Requests/StoreNursingNoteRequest.php
api/app/Http/Requests/UpdateNursingNoteRequest.php
api/app/Http/Requests/StoreHealthRecordRequest.php
api/app/Http/Requests/UpdateHealthRecordRequest.php
api/app/Http/Controllers/Api/NursingNoteController.php
api/app/Http/Controllers/Api/HealthRecordController.php
api/app/Http/Resources/NursingNoteResource.php
api/app/Http/Resources/HealthRecordResource.php
api/tests/Feature/NursingNoteApiTest.php
api/tests/Feature/HealthRecordApiTest.php
```

Enums de domínio (fonte da verdade, **não alterar**):

```text
HealthRecordStatus: active | resolved | in_monitoring
Shift:               morning | afternoon | night
MedicationSchedule:  pending | administered | late | cancelled
```

---

# 3. Problemas a corrigir

## 3.1 Evoluções de Enfermagem (crítico)

### 3.1.1 Criar/editar com data de hoje retorna 422

O backend valida:

```php
// api/app/Http/Requests/StoreNursingNoteRequest.php:20
'recorded_at' => ['required', 'date', 'before_or_equal:today'],
```

`before_or_equal:today` compara contra **hoje 00:00**. O frontend envia sempre ISO com hora
(`NursingNotesSection.vue:202-205` `toIso`, usado em `:312`) e o default do form é **agora**
(`nowLocal()` em `:270`). Resultado: **todo create/edit com data de hoje falha**, salvo se o
usuário voltar a data para ontem. Os testes PHP passam porque usam apenas
`now()->toDateString()` (`NursingNoteApiTest.php:44` etc.).

**Correção (backend):** trocar a regra por `before_or_equal:end_of_day` em
`StoreNursingNoteRequest.php:20` **e** `UpdateNursingNoteRequest.php:20`.

- Datetime de hoje com hora → **201/200** (aceito).
- Datetime de amanhã → **422** (continue rejeitando futuro; o teste
  `NursingNoteApiTest.php:201-206` "recorded_at nao pode ser futuro" deve continuar verde).

### 3.1.2 Erro de save invisível

O modal fica em `<Teleport to="body">` (`NursingNotesSection.vue:556`) **fora** dos branches
loading/error; o banner `data-test="notes-error"` (`:418-425`) renderiza **atrás** do backdrop
`z-50`. O `catch {}` de `onSubmit` (`:308-324`) não mostra nada e `closeModal()` só roda no
sucesso → usuário clica "Salvar" repetidamente sem feedback.

**Correção:** exibir `store.error` **dentro do modal** (junto aos botões de ação), com
`data-test="notes-modal-error"` e `role="alert"`. O modal **não** fecha em erro. Ao reabrir o
form, limpar o erro.

### 3.1.3 Botão "Salvar Evolução" fora do `<form>`

O `<form>` fecha em `:595-786` (aprox.); o botão "Salvar Evolução" está em `:800-806`, fora do
form, com `@click="onSubmit"` — **bypassa a validação HTML `required`** do textarea, permitindo
salvar nota só com as tags de markup.

**Correção:** mover o botão para dentro do `<form>` e usar `type="submit"` (remover o
`@click="onSubmit"` duplicado).

### 3.1.4 "Visualizar" reabre o form de criação e "Salvar" duplica a nota

`viewNote` (`:290-301`) seta `editingId = null` → título vira "Nova Evolução de Enfermagem"
(`:566,579`) e "Salvar Evolução" **cria uma nota duplicada**. Não existe modo read-only.

**Correção:** "Visualizar" deve abrir o modal em **modo somente leitura** (campos desabilitados
ou conteúdo em modo view; título "Visualizar Evolução"; sem botão Salvar — apenas Fechar).
Editar a partir da visualização deve seguir o fluxo de edição existente (`editingId` preenchido).

### 3.1.5 Só as 15 últimas evoluções aparecem

Backend pagina em 15 (`NursingNoteController.php:23-25`, `latest('recorded_at')`); o client lê
só `data.data` e ignora `meta` (`nursing-notes/api.ts:29-36`; o tipo `PaginatedResponse` em
`:20-27` já existe e não é usado). Notas antigas somem silenciosamente; o filtro de data opera
só sobre a página carregada.

**Correção:** usar `meta`/`page` — suportar `?page=N`, expor no store total/página atual e
renderizar um botão **"Carregar mais"** enquanto `page < last_page`. O filtro de data continua
client-side sobre o que está carregado (sem regressão).

### 3.1.6 Filtro de data desloca 1 dia (UTC vs local)

`filteredNotes` (`:77-88`): `new Date("YYYY-MM-DD")` (date-only) é interpretado como **UTC**,
enquanto `new Date(note.recorded_at)` é convertido ao fuso **local** — em UTC-3 filtrar
"23/09" compara contra 22/09 local.

**Correção:** montar a data de comparação no fuso local (ex.: `new Date(y, m - 1, d)` a partir
das partes do `dateFilter`, ou comparar strings `YYYY-MM-DD` locais de ambos os lados).

### 3.1.7 Autor sempre "Usuário #id"

`authorDisplay` (`:90-99`) lê `note.author.name`, mas `NursingNoteResource.php:12-22` só envia
`author_id`, e o `index` não eager-loada o autor (`NursingNoteController.php:23-25`).

**Correção (backend):** eager load `->with('author')` no index (e nos endpoints que retornam
lista) e incluir no Resource:

```php
'author' => $this->whenLoaded('author', fn () => [
    'id' => $this->author->id,
    'name' => $this->author->name,
]),
```

Frontend: adicionar `author?: { id: number; name: string }` à interface `NursingNote`
(`nursing-notes/api.ts:3-12`). O fallback `Usuário #id` permanece para dados antigos.

---

## 3.2 Histórico de Saúde (crítico)

### 3.2.1 Select oferece status que o backend rejeita (422)

O form oferece `controlled` ("Controlado / Estável", `HealthRecordsSection.vue:616`) e `chronic`
("Crônico", `:618`), mas a validação é
`in:active,resolved,in_monitoring` (`StoreHealthRecordRequest.php:20`,
`UpdateHealthRecordRequest.php:20`). Escolher qualquer um dos dois → **422 silencioso**
(ver 3.2.3).

**Correção:** o `<select>` (`:615-619`) deve oferecer **apenas** os valores do enum:

```text
active          → Ativo
in_monitoring   → Em acompanhamento
resolved        → Resolvido
```

Remover as options `controlled` e `chronic`. Manter (ou limpar, se trivial) os cases
defensivos de `detectCategory` em `:117` e `:123` — nunca serão atingidos por dados do backend.

### 3.2.2 `diagnosed_at` é texto livre e o placeholder ensina formatos inválidos

Input é `type="text"` com `placeholder="Ex: 2021 ou 15/03/2021"` (`:654`) e o valor vai cru no
payload (`:192`). A regra backend é `date` + `before_or_equal:today`
(`StoreHealthRecordRequest.php:19`) — validado no validator real do projeto:

```text
"2021"         → FAIL 422
"15/03/2021"   → FAIL 422
"2021-03-15"   → PASS
"" (vazio)     → PASS (nullable)
```

**Correção:**

- Trocar para `<input type="date">` (gera `YYYY-MM-DD` nativamente) e remover o placeholder
  inválido.
- Em `openEdit` (`:170`), normalizar `record.diagnosed_at` para `YYYY-MM-DD`
  (`.slice(0, 10)`) — o backend devolve ISO8601, que não encaixa em `type="date"`.

### 3.2.3 Erro de save escondido atrás do modal

O modal é `fixed inset-0 z-50` (`:542-545`); o banner `data-test="health-error"` fica no fluxo
normal da seção e aparece **atrás** do backdrop. `onSubmit` faz `catch {}` (`:196-205`).

**Correção:** exibir `store.error` **dentro do modal** com `data-test="health-modal-error"` e
`role="alert"`; modal não fecha em erro; limpar o erro ao abrir (`openCreate`/`openEdit`).

### 3.2.4 "Profissional" não faz round-trip e duplica linha ao reeditar

`form.doctor` é embutido no `description` como `"\nProfissional: X"` (`:181-187`), mas
`openEdit` sempre faz `form.doctor = ""` (`:172`) e não extrai a linha existente — reeditar
acrescenta um **segundo** "Profissional:".

**Correção:** em `openEdit`, extrair de `record.description` a última linha que comece com
`Profissional: `, removê-la do `form.description` e populá-la em `form.doctor`. No submit,
substituir qualquer linha `Profissional:` prévia em vez de apenas concatenar (evitar duplicatas
em edições repetidas).

---

## 3.3 Medicamentos

### 3.3.1 "Novo Agendamento" é um botão morto

`ResidentMedicationsSection.vue:5-13` — `data-test="btn-add-prescription"`, sem `@click`,
`title="Criar agendamento de medicamento (em breve)"`.

**Correção:** navegar para a rota existente
`{ name: "medication-schedule-new" }` (`router/index.ts:118-122`, roles `admin|nurse` — igual a
`canManage`). `ScheduleCreateView` não lê query params hoje; **não é obrigatório** preencher o
residente automaticamente — o usuário seleciona o residente no formulário. (Opcional, só se
trivial: aceitar `?resident=` na `ScheduleCreateView` e pré-selecionar — fora do escopo mínimo.)

Remover o `title` "(em breve)".

### 3.3.2 "Editar Agendamento" é um stub vazio

`editPrescription` (`:774-777`) só fecha o menu; é chamado em `:243` e `:346`. Existe rota de
edição:

```text
/medicamentos/agendamento/:residentId/:id/editar   (router/index.ts:124-128)
name: "medication-schedule-edit"
ScheduleEditView lê route.params.residentId e route.params.id  (:23-24)
```

**Correção:** fazer `router.push({ name: "medication-schedule-edit", params: { residentId: props.residentId, id: prescription.id } })`
em `editPrescription`. Remover o comentário de stub.

### 3.3.3 Dose `late` não confirmável pelo menu

Widget "Próximo" considera `pending|late` (`:689`); `firstPendingScheduleId` (`:751-756`)
só `pending` → confirmar dose atrasada pelo menu da prescrição mostra
"Não há dose pendente..." (`:742`), mas pelo widget funciona.

**Correção:** alinhar `firstPendingScheduleId` para `pending || late` (ordem: preferir a mais
antiga `pending`, depois `late` — mesma ordenação do widget).

### 3.3.4 Data "hoje" das agendas calculada em UTC

```ts
// web/src/modules/prescriptions/store.ts:27
const today = new Date().toISOString().slice(0, 10);
```

Entre 21h e 23h59 (UTC-3) a data enviada é o **dia seguinte**; o backend filtra
`whereDate('scheduled_at', $date)` → doses do dia errado.

**Correção:** formatar a data local (`YYYY-MM-DD` a partir de `getFullYear/getMonth/getDate`).

### 3.3.5 Catálogo de medicamentos truncado (20 itens)

`GET /medications` pagina em 20 (`MedicationController.php:47`); `listMedications()`
(`prescriptions/api.ts:145-148`) ignora `meta`. Prescrições com `medication_id` fora da página 1
caem no fallback `"Medicamento #id"`.

**Correção:** em `listMedications()`, percorrer todas as páginas (`?page=N` até `last_page`)
e concatenar. Sem UI nova (é um lookup interno). Limite de segurança: parar em `last_page`
definido pelo backend; não inventar `per_page` não suportado sem verificar o controller.

### 3.3.6 Mensagem enganosa sem schedules

Sem nenhuma dose agendada, o widget mostra "Todas as doses de hoje foram administradas"
(`:70-75`).

**Correção:** distinguir:

```text
schedules vazio            → "Nenhuma dose agendada para hoje."
schedules todos admin.     → "Todas as doses de hoje foram administradas."
```

---

## 3.4 Alergias (crítico)

### 3.4.1 Um erro de submit trava a aba até recarregar a página

- `AppModal` está **dentro** do `<template v-else>` (`AllergiesSection.vue:175-176`), que só
  renderiza quando `!loading && !error`.
- Se o POST falhar, `error` é setado → branch de erro assume (`:166-173`) → o **modal desmonta**.
- `openForm` (`:19-25`) **não limpa** `store.error` → clicar em "Adicionar alergia" só seta
  `showForm=true`, sem efeito visível.
- Diferente das demais seções, `AllergiesSection` **não tem `onMounted` com `loadAll`** →
  voltar para a aba não recupera; só trocar de residente ou F5 limpa.
- Durante o submit, `loading=true` também desmonta o modal (flicker) e o conteúdo digitado é
  perdido no próximo `openForm`.

**Correção (mínima e suficiente — escolher um dos caminhos A ou B):**

- **Caminho A (preferido):** mover o `<AppModal>` para **fora** da cadeia
  `v-if loading / v-else-if error / v-else` (mesmo nível do banner de erro), de modo que o
  modal continue montado com erro/loading; exibir o erro **dentro** do modal também.
- **Caminho B:** manter a estrutura, mas (1) `openForm` limpa `store.error` antes de abrir,
  (2) adicionar `onMounted(() => store.loadAll(residentId))` para a seção se recuperar sozinha,
  (3) impedir que `loading` do submit desmonte o modal (se necessário, usar flag local
  `submitting` em vez do `loading` global da lista).

Em ambos os caminhos: o payload do form **não muda**
(`{ name, severity, notes, identified_at }` — compatível com `StoreAllergyRequest`).

---

## 3.5 Padrão transversal: erro visível + recuperação

Aplicar de forma consistente nas quatro seções:

```text
┌─────────────────────────────────────┐
│ Modal (z-50 / Teleport)             │
│                                     │
│  [ campos... ]                      │
│                                     │
│  ⚠ role="alert" data-test="…-      │
│    modal-error"   ← store.error     │
│                                     │
│  [ Cancelar ]  [ Salvar ]           │
└─────────────────────────────────────┘
```

- Erro de **leitura** (GET): banner da seção, como já existe
  (`health-error`, `notes-error`, `medications-error`, `allergies-error`) — preservar `data-test`.
- Erro de **escrita** (POST/PUT): **dentro** do modal, nunca atrás do backdrop.
- Modal **não** fecha em erro de escrita.
- Abrir o modal (create ou edit) limpa `store.error`.
- `loading` do **submit** não deve desmontar o modal (usar flag local se o `loading` global da
  lista for o problema — caso real de Alergias).

---

# 4. Mudança de backend permitida (divergência do modelo)

O modelo desta série de tasks costuma proibir alterar API/backend. **Esta task precisa de
mudanças pontuais de backend — e apenas estas:**

| # | Arquivo | Mudança |
|---|---|---|
| 1 | `StoreNursingNoteRequest.php:20` | `before_or_equal:today` → `before_or_equal:end_of_day` |
| 2 | `UpdateNursingNoteRequest.php:20` | idem |
| 3 | `NursingNoteController.php` (index e lista) | eager load `->with('author')` |
| 4 | `NursingNoteResource.php` | adicionar `author` (quando loaded, `{id, name}`) |

Nada mais de backend. Em particular:

- **não** criar migration;
- **não** alterar enums (`HealthRecordStatus`, `Shift`, `MedicationSchedule`);
- **não** alterar policies/permissões nem rotas;
- **não** alterar regra de status terminal de schedules;
- **não** alterar paginação do backend (o front é que deve consumir `meta`).

Mudanças de validação em `HealthRecord` **não** são necessárias — as regras estão corretas; quem
está errado é o **form do front** (options/placeholder). Ajustar o front, não o backend.

---

# 5. O que preservar

- **Permissões:** `canWrite`/`canManage` por aba (admin/nurse/caregiver conforme policies
  atuais) — não alterar quem pode o quê.
- **Serialização por tags da nota:** o blob `[CATEGORIA]...[/SINAIS_VITAIS]...`
  (`buildNotePayload`/`extractFormFromNote`) continua como está — não migrar para colunas novas.
- **Endpoints e shapes:** mesmas rotas, mesmos payloads (exceto os normalizadores de data
  já corretos); aditivo apenas o campo `author` no Resource.
- **Regra de status terminal** de `MedicationSchedule` (`administered`/`cancelled` não voltam a
  `pending`).
- **Layout/UX das abas:** títulos, cards, grids, skeleton loading, banners
  `data-test` de leitura, bottom nav, tokens Tailwind existentes.
- **Desktop e mobile atuais:** sem redesign; sem novos componentes de navegação.
- **Zero dependências novas.**
- **Inglês no backend:** mensagens/erro/comentários em `api/` em inglês (AGENTS.md).
- **Testes de auditoria:** tarefas que tocam `NursingNote` devem manter verde a verificação de
  `RecordAccessed`/`RecordModified` (já existente em `NursingNoteApiTest`) — não remover.

---

# 6. Testes

## 6.1 Backend (Pest) — `api/`

Executar dentro do container:

```bash
docker compose exec api php artisan test
docker compose exec api ./vendor/bin/pint --test
```

Incluir/atualizar:

- [ ] `recorded_at` **hoje com hora** (`now()->toIso8601String()`) no POST → **201**
      (novo caso em `NursingNoteApiTest`); idem no PUT.
- [ ] `recorded_at` futuro (amanhã) continua **422** (teste existente `:201-206` segue verde).
- [ ] `recorded_at` ontem com hora continua passando (regressão).
- [ ] `NursingNoteResource` expõe `author.name` quando o autor existe (novo teste ou asserção
      em teste de index existente).
- [ ] Testes existentes de policy/auditoria de `NursingNote` continuam verdes
      (não remover `Event::fake` + `assertDispatched`).
- [ ] `HealthRecordApiTest` continua verde (nenhuma mudança backend esperada aqui).

## 6.2 Frontend (Vitest) — `web/`

```bash
npm run test -- --run
```

- [ ] **NursingNotes:** salvar com `recorded_at` default (agora) chama a API com ISO (mock) e
      fecha o modal no sucesso; em erro, modal **permanece aberto** e exibe
      `[data-test="notes-modal-error"]`.
- [ ] **NursingNotes:** "Visualizar" abre em modo read-only (sem botão Salvar / campos
      desabilitados) e **não** dispara create ao salvar/editar a partir do fluxo.
- [ ] **NursingNotes:** botão Salvar é `type="submit"` **dentro** do `<form>`.
- [ ] **NursingNotes:** "Carregar mais" busca a página seguinte e anexa; some em `last_page`.
- [ ] **NursingNotes:** filtro de data bate o dia **local** (caso UTC-3: `recorded_at` 23h
      local aparece no dia local correto).
- [ ] **NursingNotes:** `authorDisplay` usa `note.author.name` quando presente.
- [ ] **HealthRecords:** select só oferece `active|resolved|in_monitoring` (options de
      `controlled`/`chronic` removidas).
- [ ] **HealthRecords:** `diagnosed_at` é `type="date"`; `openEdit` normaliza ISO → `YYYY-MM-DD`.
- [ ] **HealthRecords:** em erro de save, modal aberto exibe `[data-test="health-modal-error"]`.
- [ ] **HealthRecords:** editar registro com "Profissional: X" no description popula
      `form.doctor` e **não** duplica a linha após novo save.
- [ ] **Medicamentos:** `btn-add-prescription` navega para `medication-schedule-new`.
- [ ] **Medicamentos:** ação "Editar" navega para `medication-schedule-edit` com
      `residentId` e `id` corretos.
- [ ] **Medicamentos:** `firstPendingScheduleId` encontra dose `late` (menu confirma igual ao
      widget).
- [ ] **Medicamentos:** store calcula a data de hoje em **local** (caso 21h+ UTC-3).
- [ ] **Medicamentos:** sem schedules → "Nenhuma dose agendada para hoje."
- [ ] **Medicamentos:** `listMedications` pagina até o fim (mock de 2+ páginas concatena).
- [ ] **Alergias:** após erro de POST, clicar em "Adicionar alergia" **reabre o modal**
      utilizável (sem F5); `loadAll` roda no mount.
- [ ] **Alergias:** payload de create inalterado; severidade/datas continuam validando.

Manter verdes os testes existentes dos módulos `nursing-notes`, `health-records`,
`prescriptions` e `residentes` (`ResidentDetailView.test.ts`, `AppSidebar.test.ts`, etc.).
Observação: as 9 falhas pré-existentes de `MobileNav.test.ts` **não** são escopo desta task
(não tentar consertar, não piorar).

## 6.3 Comandos de validação obrigatórios

```bash
# backend
docker compose exec api php artisan test
docker compose exec api ./vendor/bin/pint --test

# frontend (web/)
npm run lint
npm run test -- --run
npx tsc --noEmit
npm run build
```

---

# 7. Critérios de aceite

## Evoluções de Enfermagem

- [ ] Criar evolução com data/hora de hoje salva (201) e aparece na lista.
- [ ] Editar evolução de hoje salva (200).
- [ ] Erro de save exibe alerta **dentro** do modal; modal não fecha; reabrir limpa o erro.
- [ ] "Visualizar" não cria nota duplicada.
- [ ] Salvar exige texto do textarea (validação HTML funciona).
- [ ] Mais de 15 notas: botão "Carregar mais" revela as demais; nada some silenciosamente.
- [ ] Filtro por data seleciona o dia correto no fuso local.
- [ ] Autor exibido com nome real quando a API envia `author`.

## Histórico de Saúde

- [ ] Select só com `active|resolved|in_monitoring`; nenhum 422 por status.
- [ ] `diagnosed_at` só aceita/envia `YYYY-MM-DD` (input date); vazio permitido.
- [ ] Erro de save visível dentro do modal.
- [ ] Editar não duplica linha "Profissional:"; campo profissional pré-preenchido.

## Medicamentos

- [ ] "Novo Agendamento" abre `/medicamentos/agendamento/novo`.
- [ ] "Editar Agendamento" abre `/medicamentos/agendamento/{residentId}/{id}/editar`.
- [ ] Dose `late` pode ser confirmada pelo menu da prescrição.
- [ ] Doses de "hoje" corretas após 21h (data local).
- [ ] Nomes de medicamentos fora da página 1 do catálogo não caem em "Medicamento #id".
- [ ] Mensagem correta quando não há doses agendadas.
- [ ] Confirmar/suspender/SOS continuam funcionando (sem regressão).

## Alergias

- [ ] Erro de submit não trava a aba; modal reabre utilizável sem reload.
- [ ] Adicionar/remover alergia continua funcionando; payload inalterado.
- [ ] Loading do submit não descarta o modal (sem flicker/perda de dados).

## Transversal

- [ ] Nenhum erro de escrita fica atrás de backdrop de modal.
- [ ] Aba "Geral" e demais partes da tela sem regressão visual.
- [ ] Desktop ≥768px sem mudança visual relevante.
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm run build` verdes.
- [ ] Testes front verdes (exceto 9 `MobileNav` pré-existentes) e Pest verdes.

---

# 8. Não fazer (fora de escopo desta task)

Não:

- alterar a aba **Geral** (diagnósticos/sinais vitais/contatos ainda hardcoded — task futura);
- registrar/corrigir `AuthServiceProvider` (`?mixed`, bypass admin — task futura de infra);
- corrigir `status: "inactive"` de `MedicationCreateView`/`MedicationEditView`
  (enum `active|discontinued` — pertence ao módulo `/medicamentos`, task futura);
- adicionar coluna `category` a `health_records` (migration) — o agrupamento por keyword
  continua como está;
- alterar enums de domínio, policies, permissões ou rotas;
- alterar a regra de status terminal de schedules;
- alterar a paginação do backend para "resolver" o front (o front consome `meta`);
- introduzir nova dependência, novo token de design ou CSS global;
- redesign das abas / troca de componentes de layout;
- usar `overflow-x: hidden` ou hacks de layout;
- mexer em `MobileNav.test.ts` (falhas pré-existentes);
- criar docs/task files adicionais.

---

# 9. Entrega

Ao finalizar, informar:

### Arquivos alterados

```text
api/app/Http/Requests/StoreNursingNoteRequest.php
api/app/Http/Requests/UpdateNursingNoteRequest.php
api/app/Http/Controllers/Api/NursingNoteController.php
api/app/Http/Resources/NursingNoteResource.php
api/tests/Feature/NursingNoteApiTest.php
web/src/modules/nursing-notes/api.ts
web/src/modules/nursing-notes/store.ts
web/src/modules/residentes/views/sections/NursingNotesSection.vue
web/src/modules/residentes/views/sections/HealthRecordsSection.vue
web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue
web/src/modules/residentes/views/sections/AllergiesSection.vue
web/src/modules/prescriptions/api.ts
web/src/modules/prescriptions/store.ts
...
```

Somente listar os que realmente foram alterados.

### Diagnóstico

Para cada problema corrigido, informar:

```text
problema → causa raiz (validação vs payload / handler ausente / erro escondido)
        → correção aplicada
```

### Comandos

Reportar a saída resumida de:

```bash
docker compose exec api php artisan test
docker compose exec api ./vendor/bin/pint --test
npm run lint
npm run test -- --run
npx tsc --noEmit
npm run build
```

### Commits

Conventional Commits, prefixo `fix:` (ex.: `fix(web): ...` + `fix(api): ...` ou um único
`fix:` com escopo claro). Um task = um PR.

---

# REGRA FINAL

A implementação deve resultar em:

```text
        ABA DO DETALHE DO RESIDENTE
                 │
    ┌────────────┼────────────┬─────────────┐
    │            │            │             │
 Histórico    Evoluções   Medicamentos   Alergias
    │            │            │             │
 GET listo   GET listo    GET listo      GET listo
    │            │            │             │
 POST/PUT ok  POST/PUT ok  botões vivos  POST/DELETE ok
 (payload     (hoje com    (rota + dose   (erro não
  válido)      hora ok)     late ok)       trava aba)
    │            │            │             │
    └────────────┴─────┬──────┴─────────────┘
                       │
              ERRO SEMPRE VISÍVEL
           (dentro do modal, sem backdrop)
                       │
              RECUPERAÇÃO SEM F5
```

**Salvar tem que funcionar no fluxo normal do usuário.**

**Falhar tem que ser visível.**

**O backend só é tocado nas 4 mudanças pontuais da seção 4.**

**O layout existente permanece; esta task é de dados e comportamento.**
