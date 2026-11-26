## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`
* **Testes**: Vitest (`npm run test`)
* **Backend**: Laravel 13, em `api/`, já pronto para esta tarefa

Pressupostos já resolvidos (não refaça, não questione): a API da **TASK-705** (contatos de emergência, plantões, papéis `head_nurse` e `doctor`). Respeite estritamente o `AGENTS.md`, principalmente as seções de rotas, i18n e código compartilhado.

Esta é a **tarefa de frontend de gestão do módulo SOS**. Ela entrega o cadastro de contatos, a lista de plantão médico e os novos papéis na tela de usuários. O painel de emergência acionado pelo botão SOS fica para a **TASK-707**.

**Dependência:** a TASK-705 precisa estar na base da branch.

**Fonte da verdade:** este documento. Os templates em `tmp/pages/sos/` são a referência visual, conforme a seção **Referência visual**. Os arquivos antigos `tmp/pages/sos-cad-template.html` e `tmp/pages/sos.view.template.html` não devem ser usados. Se houver divergência, siga este documento e aponte-a na entrega.

**Código de referência (siga estes padrões):**

* `web/src/modules/staff-schedule/`: `api.ts`, `store.ts`, `domain.ts`, `errors.ts`, `messages.ts` e os testes, inclusive `i18nKeys.test.ts`
* `web/src/modules/staff-schedule/views/StaffScheduleListView.vue`: estrutura da página e estados de carregamento e erro
* `web/src/modules/users/views/UserFormView.vue`: formulário e seleção de papel
* `web/src/shared/components/`: `AutocompleteInput`, `AppModal`, `AppConfirmDialog`, `AppTextField`
* `web/src/shared/composables/useToast.ts` e `usePermission.ts`

## Tarefa: TASK-706 — Emergency Contacts & On-Call List Frontend

### Objetivo

Permitir que `admin` e `head_nurse` mantenham os contatos de emergência e a lista de plantão, e que `nurse`, `caregiver` e `doctor` os consultem e acionem por telefone ou WhatsApp.

### Rotas e acesso

Registre em `web/src/router/index.ts`, dentro das rotas autenticadas:

| Rota | Nome | View | `meta.roles` |
|---|---|---|---|
| `/sos/contatos` | `emergency-contacts` | `EmergencyContactsView` | `admin`, `head_nurse`, `nurse`, `caregiver`, `doctor` |
| `/sos/contatos/novo` | `emergency-contact-new` | `EmergencyContactFormView` | `admin`, `head_nurse` |
| `/sos/contatos/:id/editar` | `emergency-contact-edit` | `EmergencyContactFormView` | `admin`, `head_nurse` |
| `/sos/plantoes` | `on-call-list` | `OnCallListView` | `admin`, `head_nurse`, `nurse`, `caregiver`, `doctor` |

* Botões de criar, editar e excluir só aparecem para `hasRole(["admin", "head_nurse"])`. A autorização real continua na API.
* `nutritionist`, `kitchen` e `familiar` não acessam estas telas.
* `/sos` (`emergency-sos`) é a página de consulta aberta pelos botões SOS, somente leitura e com os mesmos papéis de `/sos/contatos`.

### Navegação

* `AppSidebar.vue`: adicione ao grupo **Cadastros** o subitem `common.nav.emergencyContacts`, ícone `contact_phone`, destino `emergency-contacts`, `activeNames` com as outras três rotas e `roles` iguais aos da rota.
* `MobileSecondaryMenu.vue`: adicione o mesmo destino junto de Funcionários e Usuários, com `data-test="more-item-emergency-contacts"`.
* As abas **Contatos** e **Lista de plantão** ficam no topo de `/sos/contatos` e `/sos/plantoes`.
* Os botões SOS do menu lateral e do menu móvel abrem `/sos` e ficam ocultos para quem não pode ver os dados de emergência.

### Estrutura do módulo

Crie `web/src/modules/emergency/` com `api.ts`, `types.ts`, `constants.ts`, `domain.ts`, `errors.ts`, `messages.ts`, `store.ts`, `views/`, `components/` e `__tests__/`. Registre `messages.ts` em `i18n/catalogs/pt-BR/index.ts` e `i18n/catalogs/en/index.ts`, no namespace `emergency`.

### Contrato da API

| Ação | Endpoint |
|---|---|
| Listar contatos | `GET /emergency-contacts?type=&resident_id=&general_only=` (sem paginação) |
| Ler, criar, editar, excluir contato | `GET`, `POST`, `PUT`, `DELETE /emergency-contacts[/{id}]` |
| Plantão vigente | `GET /on-call-shifts/current` retorna `{ data: OnCallShift \| null }` |
| Listar plantões | `GET /on-call-shifts?from=&to=&per_page=&page=` (paginado, `from` e `to` em `YYYY-MM-DD`) |
| Criar lista | `POST /on-call-shifts/bulk` com `{ shifts: [{ emergency_contact_id, starts_at, ends_at }] }`, de 1 a 31 itens, tudo ou nada |
| Editar, excluir plantão | `PUT`, `DELETE /on-call-shifts/{id}` |

`OnCallShift`: `id`, `facility_id`, `emergency_contact_id`, `user_id`, `contact_name`, `crm`, `specialty`, `phone`, `whatsapp`, `starts_at`, `ends_at`. Não envie `facility_id` nem `user_id`.

### Regras de domínio (`domain.ts`, funções puras)

1. **Datas do plantão são horário local da ILPI**, no formato `YYYY-MM-DD HH:mm`. Nunca use `new Date("2026-11-21 07:00")`, `toISOString()` nem conversão para UTC. Crie `parseLocalDateTime` com `new Date(ano, mês - 1, dia, hora, minuto)` apenas para exibir com `d()`.
2. **Campo de data e hora:** `input[type="datetime-local"]` usa `YYYY-MM-DDTHH:mm`. Converta trocando `T` por espaço, nos dois sentidos.
3. **Duração:** calcule com `Date.UTC` sobre as partes da data, para não sofrer com horário de verão do navegador. O fim deve ser posterior ao início, e o máximo é de exatamente 7 dias.
4. **Sobreposição:** `a.inicio < b.fim && b.inicio < a.fim`. Períodos encostados são válidos.
5. **Intervalos sem médico:** detecte entre períodos consecutivos e mostre um aviso que **não bloqueia** o salvamento.
6. **Telefones:** a API guarda só dígitos. `telHref` retorna `tel:<dígitos>`. `whatsappHref` retorna `https://wa.me/55<dígitos>` com 10 ou 11 dígitos e `https://wa.me/<dígitos>` com 12 ou 13.
7. **Exibição de telefone:** formate 10 e 11 dígitos como `(11) 3333-4444` e `(11) 98765-4321`; `0800` como `0800 123 4567`; o restante como veio.
8. **Horário atual:** compare plantões com o relógio da ILPI, calculado com `Intl` e `VITE_ON_CALL_TIMEZONE` (igual a `ON_CALL_TIMEZONE` da API, padrão `America/Sao_Paulo`), nunca com o fuso do navegador.
9. **Não use `maskPhoneBR` nos campos de telefone**: ela impede `192` e `0800` e cortaria números com `55`. Use `emergencyPhoneMask`, que escolhe o formato pela quantidade de dígitos, com `type="tel"` e `inputmode="tel"`.
10. **Validação de telefone no formulário:** aceite celular (DDD válido + 9 + 8 dígitos), fixo (DDD válido + 2 a 5 + 7 dígitos), os mesmos com `55`, `0800`/`0300`/`0500`/`0900`, `300x`/`400x` com 8 dígitos e números curtos de 3 ou 4 dígitos iniciados por 1. O WhatsApp aceita celular e números de 10 dígitos com DDD válido. A API continua validando só a quantidade de dígitos.

### Tela: contatos (`EmergencyContactsView`)

1. Cabeçalho com título, abas e o botão **Novo contato** para quem gerencia.
2. Card **Médico de plantão agora**, de `GET /on-call-shifts/current`: nome, CRM, especialidade, início e fim do período, e botões **Ligar** e **WhatsApp** (este só se houver número).
3. Sem plantão vigente, mostre o alerta **Nenhum médico de plantão neste momento**, com link para a lista.
4. **Próximos plantões:** até 3 períodos de `GET /on-call-shifts?from=<hoje na ILPI>`, sem repetir o vigente. Continue a paginação até encontrar os 3 ou esgotar os resultados, porque plantões já encerrados no dia também são retornados. Mostre data e hora; não use "hoje" ou "amanhã".
5. Filtros: **Todos**, **Médicos**, **Ambulâncias**, **Hospitais**, **Familiares**, com contagem calculada dos dados, e **Gerais** / **Vinculados a residente**.
6. Cards ordenados como a API retorna: nome, tipo, ordem de acionamento, CRM e especialidade (médico), telefone, ações **Ligar** e **WhatsApp**, e detalhes recolhíveis com e-mail, tempo de chegada, contrato e observações.
7. Contato vinculado mostra o selo **Vinculado a residente**. A API de contatos não traz o nome, e `doctor` não pode ler residentes, então **não** busque o nome nesta tela.
8. Excluir usa `AppConfirmDialog`. O erro 409 mostra a mensagem traduzida e mantém o contato na lista.
9. Estados obrigatórios: carregando, erro com **Tentar novamente**, lista vazia e filtro sem resultado. Erro no card de plantão não pode esconder os contatos, e vice-versa.

### Tela: formulário (`EmergencyContactFormView`)

| Ordem | Campo | Regra na tela |
|---|---|---|
| 1 | `type` | Obrigatório, 4 cartões: Médico de plantão, Ambulância / SAMU, Hospital / PS, Familiar |
| 2 | `crm` | Só para médico, obrigatório, formato `142.890/SP` |
| 3 | `medical_specialty` | Só para médico, opcional |
| 4 | `name` | Obrigatório, até 255 caracteres |
| 5 | `phone` | Obrigatório, de 3 a 15 dígitos. Ajuda: aceita celular, fixo, 0800, 192 e 193 |
| 6 | `whatsapp` | Opcional, número brasileiro com DDD válido |
| 7 | `same_as_phone` | Copia o telefone e desabilita o campo WhatsApp |
| 8 | `resident_id` | Opcional; obrigatório para Familiar. Use `AutocompleteInput` |
| 9 | `sos_priority` | Obrigatório: 1º a acionar, 2º a acionar, 3º a acionar |
| 10 | Mais detalhes (recolhido) | `email`, `response_time_notes`, `contract_notes`, `operational_notes` (até 2000 caracteres) |

* **Residente:** `GET /residents` retorna só 20 por página, então não use um `select`. Busque com `listResidents(1, { search })` no `AutocompleteInput`. Na edição, carregue o nome com `getResident(id)`. Fora de Familiar, ofereça **Todos os residentes** (`null`).
* Ao sair de Médico, envie `crm` e `medical_specialty` como `null`.
* `same_as_phone` marcado com telefone que não serve para WhatsApp mostra erro em WhatsApp antes de enviar.
* Valide no cliente, mas mantenha os erros 422 da API por campo.
* Ao salvar, mostre toast e volte para `emergency-contacts`.
* Bloqueie envio duplo enquanto salva.

### Tela: lista de plantão (`OnCallListView`)

1. **Plantões cadastrados:** por padrão `from=<hoje na ILPI>`, com filtros de data e paginação. Cada linha mostra médico, CRM, início, fim, duração e selo **Agora** quando o `id` for o de `current`.
2. Para quem gerencia, cada linha tem **Editar** (`AppModal`, com `PUT`) e **Excluir** (`AppConfirmDialog`).
3. **Montar lista** (só quem gerencia): linhas em rascunho com médico, início e fim, e os botões **Adicionar período** e **Salvar lista**.
4. O seletor de médico usa `GET /emergency-contacts?type=on_call_doctor`. Sem médicos, mostre link para cadastrar.
5. Uma nova linha começa no fim da anterior.
6. Antes de enviar, valide cada linha e as sobreposições entre rascunhos e com os períodos carregados. A API continua sendo a autoridade.
7. O envio é único, via `bulk`. Erros `shifts.N.campo` aparecem na linha `N`, e o rascunho é preservado.
8. Mostre os intervalos sem médico como aviso.
9. Exemplo que precisa funcionar: sábado `07:00–13:00` com um médico e `13:00–19:00` com outro.

### Referência visual (`tmp/pages/sos/`)

Use os templates para layout, hierarquia e espaçamento. Recrie tudo como componentes Vue, sem copiar o HTML. Menu lateral e barra superior dos templates são ignorados, porque o aplicativo já os tem.

| Tela ou estado | Template | Aproveite somente | Não implemente |
|---|---|---|---|
| Contatos, visão de gestão | `contato-emergenica--completo.html` | Cabeçalho, abas, card do médico, próximos plantões, filtros e grade de cards | "Escala de Serviço", subtítulos inventados nos cards, autorização do familiar e menção à LGPD |
| Contatos, somente leitura | `contato-emergencia-leitura.html` | Ausência de **Novo contato** e do menu de editar e excluir | Foto, sala, tempo restante, "Modo Consulta", sobreaviso, Bombeiros, Oxigênio, procedimentos e "Diretriz Operacional" |
| Sem médico de plantão | `contato-emergencia-sem-medico.html` | Alerta e link para a lista | Histórico, filtro de enfermagem, ramal, "Hoje às", sobreaviso e selo da RDC 502 |
| Lista vazia | `contato-emergencia-vazio.html` | Mensagem vazia e botão **Novo contato** | Histórico, Farmácias 24h, importação CSV, "Configurar Escala", cards informativos e "Sincronizar Rede" |
| Formulário | `cad-novo.html` | Estrutura completa | Subtítulo "Sobreaviso / presencial" |
| Tipo Familiar | `Cad-novo-contato-tipo-familiar.html` | Residente obrigatório, sem **Todos os residentes** | **Parentesco**, quarto do residente e a frase sobre vínculo com o prontuário |
| Mesmo número | `cad-contato-mesmo-numero.html` | WhatsApp preenchido e desabilitado | `contato-mesmo-numero-marcado.html` tem o mesmo conteúdo, não é preciso consultá-lo |
| Erros de validação | `cad-novo-contato-erros-de-validação.html` | Resumo no topo e erro por campo | Textos fixos: use as traduções desta tarefa |
| Lista de plantão | `lista-de-plantao.html` | Montar lista, aviso de intervalo, agrupamento por dia, filtros e paginação | "Plantonista em Atendimento", "Validação em tempo real", "Descartar alterações", sobreaviso e a frase de que o intervalo aciona protocolo ou SAMU |

Regras adicionais:

* **Celular na lista de plantão:** o template usa largura mínima de 760 px com rolagem horizontal. Não reproduza isso: abaixo de `md`, mostre um cartão por período.
* **Estados sem template:** erro por linha, modal de edição, falta de médicos e lista somente leitura seguem este documento e os componentes compartilhados.
* **Cores:** os templates têm valores fora do projeto, como o verde `#25D366` e classes `slate`. Use só os tokens de `web/src/style.css`.
* **Botões:** use **Ligar** e **WhatsApp**. O WhatsApp aparece sempre que o contato tiver o número, mesmo que o exemplo do template não o mostre.
* **Mais detalhes:** mostre apenas `email`, `response_time_notes`, `contract_notes` e `operational_notes`.
* **Valores de tipo:** os `value` dos templates (`medico`, `ambulancia`) são fictícios. Use os da API: `on_call_doctor`, `ambulance`, `hospital` e `family`.
* `sos.template.html` e `sos.mobile.html` pertencem à **TASK-707** e estão fora desta tarefa.

### Erros e i18n

* Todo texto visível fica em `modules/emergency/messages.ts`, com `pt-BR` e `en`. Rótulos de enum usam o valor como chave, por exemplo `emergency.types.on_call_doctor` e `emergency.priorities.1`.
* Adicione a `common.fields`, nos dois idiomas: `crm`, `medical_specialty`, `whatsapp`, `same_as_phone`, `sos_priority`, `response_time_notes`, `contract_notes`, `operational_notes`, `emergency_contact_id`, `starts_at`, `ends_at`.
* Crie `modules/emergency/errors.ts`, como em `staff-schedule/errors.ts`, retirando o prefixo `shifts.N.` do campo e traduzindo:

| Mensagem da API | Sentido em pt-BR |
|---|---|
| `The CRM must follow the format 142.890/SP.` | CRM deve seguir o formato 142.890/SP |
| `The phone number must have between 3 and 15 digits.` | Telefone deve ter de 3 a 15 dígitos |
| `The WhatsApp number must have between 10 and 13 digits.` | WhatsApp deve ter de 10 a 13 dígitos |
| `The selected resident does not belong to your facility.` | Residente não pertence à instituição |
| `Another contact already has this SOS priority.` | Já existe contato com esta ordem de acionamento |
| `A doctor with current or upcoming on-call shifts cannot change type.` | Médico com plantão vigente ou futuro não pode mudar de tipo |
| `This contact has current or upcoming on-call shifts.` | Contato com plantão vigente ou futuro não pode ser excluído |
| `The selected doctor is not an on-call contact of your facility.` | Selecione um médico de plantão ativo |
| `The end must be after the start.` e a regra `after` do Laravel | O fim deve ser depois do início |
| `An on-call period cannot exceed 7 days.` | O período não pode passar de 7 dias |
| `This period overlaps another on-call shift.` | O período coincide com outro plantão |

### Papéis na tela de usuários

* `shared/composables/usePermission.ts`: inclua `head_nurse` e `doctor` em `AVAILABLE_ROLES`.
* `modules/users/api.ts`: inclua os dois no tipo `UserRole`.
* `common.roles`: **Enfermeira chefe** / *Head nurse* e **Médico** / *Doctor*.
* `users.form.roleDescriptions`: descreva os dois nos dois idiomas.
* `UserListView.vue`: `head_nurse` usa o mesmo selo de `nurse`.
* Editar uma enfermeira chefe deve manter `head_nurse` selecionado.

### Testes (Vitest)

* `domain.test.ts`: datas sem conversão de fuso, duração de 7 dias, sobreposição, períodos encostados, intervalos, links e formatação de telefones.
* `errors.test.ts`: todas as mensagens da tabela e os caminhos `shifts.N.campo`.
* `store.test.ts`: carga, filtros, envio em lista e preservação do rascunho em caso de erro.
* `EmergencyContactsView.test.ts`: papéis, card com e sem plantão, falha parcial, filtros e 409 ao excluir.
* `EmergencyContactFormView.test.ts`: campos condicionais, `same_as_phone`, residente obrigatório, criação, edição e erros 422.
* `OnCallListView.test.ts`: dois médicos no mesmo dia, validações, erro por linha e visão somente leitura.
* `i18nKeys.test.ts`: chaves do namespace `emergency`.
* Atualize os testes de router, menu e usuários afetados.

### Critérios de aceite

* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] `admin` e `head_nurse` criam, editam e excluem contatos e plantões.
* [ ] `nurse`, `caregiver` e `doctor` consultam e acionam contatos, sem ações de edição.
* [ ] `nutritionist`, `kitchen` e `familiar` não acessam as telas nem veem o item de menu.
* [ ] Horários exibidos e enviados são idênticos ao horário local digitado, em qualquer fuso do navegador.
* [ ] O admin consegue atribuir `head_nurse` e `doctor` pela tela de usuários.
* [ ] Um usuário `doctor` entra no sistema, abre `/sos/contatos` e o dashboard não fica quebrado.
* [ ] As telas funcionam em 360 px, sem rolagem horizontal, e no desktop.
* [ ] Nenhum texto fica fora dos catálogos, e nenhuma mensagem em inglês chega à tela em pt-BR.

### O que NÃO fazer nesta tarefa

* Não altere `api/`. Se faltar algo na API, aponte na entrega.
* Não crie ações de emergência em `/sos`, como acionamento registrado ou alertas: a página só consulta dados (TASK-707).
* Não implemente residentes em alerta, checklist de remoção ou registro de intercorrência (TASK-708).
* Não implemente "Escala de Plantão" por dias e turno, sobreaviso, status "Online" ou ramais internos.
* Não afirme que ligações são gravadas ou auditadas, nem mostre selos de conformidade com a RDC 502.
* Não invente cores: use os tokens de `web/src/style.css`.
* Não adicione dependências.

### Entrega

Prepare as alterações para commit seguindo Conventional Commits (`feat: add emergency contacts and on-call list screens`) e aguarde aprovação antes de commitar, fazer push ou abrir o PR. Quando aprovado, abra um único PR com o título `TASK-706: Emergency contacts and on-call list frontend`.

branch: `feature/TASK-706-emergency-frontend`
