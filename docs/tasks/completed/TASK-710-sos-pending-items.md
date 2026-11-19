## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`
* **Testes**: Vitest (`npm run test`) e Pest (`docker compose exec api php artisan test`)
* **Backend**: Laravel 13, em `api/`

Respeite estritamente o `AGENTS.md`. Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** as TASK-705, TASK-706 e TASK-707 precisam estar na base da branch.

**Código de referência:**

* `web/src/modules/emergency/views/EmergencySosView.vue` e `OnCallListView.vue`
* `web/src/modules/emergency/components/OnCallNowCard.vue` e `ShiftDraftRow.vue`
* `web/src/modules/facilities/views/FacilityFormView.vue` e `api.ts`
* `api/app/Http/Controllers/Api/EmergencyContactController.php`
* `api/app/Services/EmergencyContactService.php`
* `api/app/Http/Resources/FacilityResource.php`, `StoreFacilityRequest.php` e `UpdateFacilityRequest.php`

## Tarefa: TASK-710 — Pendências do SOS

### Objetivo

Concluir o que ficou pendente no painel `/sos`: endereço da unidade, usuário sem unidade, médicos particulares na escala e os ajustes apontados na revisão da TASK-707.

### 1. Endereço da unidade no SOS

**Cadastro de unidades**

* A coluna `facilities.zip` já existe. Inclua `zip` em `FacilityResource`, `StoreFacilityRequest` e `UpdateFacilityRequest` (`nullable`, `string`, até 9 caracteres).
* Inclua o campo **CEP**, com máscara `00000-000`, em `FacilityFormView`.

**Painel**

* Adicione o bloco **Endereço da unidade** logo depois dos números públicos, usando `GET /facilities/{id}` com o `facility_id` do usuário logado.
* Mostre endereço, cidade, estado e CEP, e o botão **Copiar endereço**, com confirmação por toast.
* Se a unidade não tiver endereço ou o usuário não tiver unidade, não exiba o bloco.
* O bloco carrega e falha sozinho, com **Tentar novamente**, sem esconder os demais.

### 2. Usuário sem unidade

`GET /emergency-contacts/resident-contacts` deve responder `200` com `data: []` quando o usuário não tiver unidade, como já fazem os contatos e o plantão. Hoje responde `403`, e a tela mostra um erro que não se resolve.

### 3. Médicos particulares na escala

* Na lista de plantão, ofereça somente médicos sem vínculo com residente (`resident_id === null`).
* Ao editar um plantão que já usa um médico vinculado, mantenha esse médico na lista, para o campo não ficar vazio.
* Não bloqueie nada na API.

### 4. Ajustes da revisão

* **Iniciais do médico:** ignore `Dr`, `Dr.`, `Dra` e `Dra.` no avatar de `OnCallNowCard`. "Dra. Lívia" passa a mostrar "L". A regra fica no módulo `emergency`.
* **Controller:** mova a consulta de `residentContacts` para `EmergencyContactService`, a validação para um FormRequest e o formato da resposta para um Resource, sem mudar os campos retornados.
* **Busca no servidor:** `GET /emergency-contacts/resident-contacts` passa a aceitar `search` (mínimo de 3 caracteres, sem diferenciar acentos ou maiúsculas) e retorna até 20 residentes. O `/sos` deixa de baixar a lista ao abrir e consulta a API somente durante a busca.

### Testes

* **Pest:** `zip` ao criar, editar e ler unidade; usuário sem unidade recebe lista vazia; `search`, limite de 20, unidade do usuário e somente residentes ativos.
* **Vitest:** bloco de endereço com dados, sem endereço e com falha; cópia do endereço; CEP no formulário; médico vinculado fora da escala nova e mantido na edição; iniciais sem título; busca sem chamada ao abrir a tela.

### Critérios de aceite

* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] `admin`, `head_nurse`, `nurse`, `caregiver` e `doctor` veem o endereço da própria unidade sem chamada recusada.
* [ ] O bloco funciona em 360 px sem rolagem horizontal, com áreas de toque de pelo menos 44 px.
* [ ] Nenhum texto fica fora dos catálogos `pt-BR` e `en`.

### O que NÃO fazer nesta tarefa

* Não vincule alas às unidades: isso fica em tarefa própria.
* Não use mapas, geolocalização ou cálculo de distância.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-710-sos-pending-items`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: complete SOS pending items`. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
