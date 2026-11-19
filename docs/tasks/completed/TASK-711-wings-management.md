## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`

Respeite estritamente o `AGENTS.md`. Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** a TASK-709 precisa estar na base da branch, porque esta tarefa trata a troca de unidade do funcionário.

**Decisões de produto:**

* Cada funcionário pertence a **uma unidade** e tem no máximo **uma ala**.
* Cada unidade pode ter uma ou mais alas.
* Cada residente pertence a uma unidade e pode ter **uma ala, opcional**. O quarto continua como está.

**Código de referência:**

* API de alas: `WingController`, `WingPolicy`, `StoreWingRequest`, `UpdateWingRequest`, `WingResource`, `api/tests/Feature/WingTest.php`
* Funcionários: `StoreEmployeeRequest`, `UpdateEmployeeRequest`, `EmployeeService`, `web/src/modules/funcionarios/api.ts`, `EmployeeFormView.vue`
* Residentes: `Resident`, `StoreResidentRequest`, `UpdateResidentRequest`, `ResidentResource`, `web/src/modules/residentes/`, `ResidentFormView.vue`, `ResidentDetailHeader.vue`
* Telas de cadastro: `web/src/modules/facilities/`
* Navegação: `AppSidebar.vue`, `MobileSecondaryMenu.vue`, `AppTopbar.vue`, `AppBottomNav.vue`

## Tarefa: TASK-711 — Gestão de alas

### Objetivo

Permitir cadastrar as alas de cada unidade, garantir que funcionários usem somente alas da própria unidade e registrar a ala do residente.

### 1. Tela de alas

A API já existe. Não altere suas regras de acesso: `admin` e `nurse` listam, criam e editam; somente `admin` desativa.

* Crie o módulo `web/src/modules/wings/` e mova para ele as funções e os tipos de ala que hoje estão em `funcionarios`, atualizando os imports.
* Crie as rotas `/alas` (`wings`), `/alas/nova` (`wings-new`) e `/alas/:id/editar` (`wings-edit`), com `roles: ["admin", "nurse"]`.
* A lista mostra as alas da unidade do usuário, com nome, tipo, andar e status, além dos estados de carregamento, erro e lista vazia.
* O formulário tem nome, tipo (`wing` ou `care_station`), andar, descrição e status.
* **Desativar** aparece somente para `admin` e usa `DELETE /wings/{id}`, que mantém o registro como inativo.
* Adicione **Alas** ao grupo **Cadastros** do menu lateral e ao menu móvel, para `admin` e `nurse`, com o título correspondente na barra superior.

### 2. Ala do funcionário

* Em `StoreEmployeeRequest` e `UpdateEmployeeRequest`, `wing_id` deve pertencer à unidade final do funcionário: a informada pelo `admin` ou, sem ela, a unidade atual dele (na criação, a de quem cria). Na criação, a ala também precisa estar ativa, como hoje.
* Ao trocar a unidade, limpe `wing_id`, exceto se a requisição trouxer uma ala válida da nova unidade.
* `GET /wings` passa a aceitar `facility_id`, usado somente quando quem consulta é `admin`. Para os demais, o valor é ignorado.
* Em `EmployeeFormView`, ao trocar a unidade, recarregue as alas dessa unidade e limpe a ala escolhida.

### 3. Ala do residente

* Crie a migration com `residents.wing_id`, opcional, com chave estrangeira para `wings` e `nullOnDelete`.
* Adicione `wing()` e `wing_id` ao model `Resident`.
* Em `StoreResidentRequest` e `UpdateResidentRequest`, aceite `wing_id` opcional, da unidade do usuário. Na criação, a ala precisa estar ativa.
* `ResidentResource` retorna `wing` com `id`, `name`, `type` e `floor`, ou `null`. Carregue a relação nas consultas de lista e detalhe.
* Em `ResidentFormView`, adicione o campo **Ala** ao lado do quarto, com as alas ativas da unidade e a opção de deixar sem ala. Se o residente estiver em uma ala inativa, mantenha-a visível no campo.
* Mostre a ala em `ResidentDetailHeader`, quando houver.
* Atualize os comentários que afirmam que residentes não têm vínculo com alas, em `OccupancyReportService`, `CaregiverMobileView.vue` e `caregiverStore.ts`.

### Testes

* **Pest:**
  * funcionário recusa ala de outra unidade, na criação e na edição;
  * troca de unidade limpa a ala ou aceita uma ala da nova unidade;
  * `GET /wings` com `facility_id` funciona para `admin` e é ignorado pelos demais;
  * residente salva, altera e remove a ala, recusa ala de outra unidade e a API retorna `wing`.
* **Vitest:** rotas e menu por papel; lista com seus estados; criação e edição; **Desativar** só para `admin`; recarga de alas ao trocar a unidade do funcionário; campo **Ala** no formulário do residente e exibição no detalhe.

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] Um usuário de uma unidade não vê nem altera alas de outra unidade pela tela.
* [ ] Residentes existentes continuam válidos, sem ala.
* [ ] As telas funcionam em 360 px sem rolagem horizontal.
* [ ] Nenhum texto fica fora dos catálogos `pt-BR` e `en`.

### O que NÃO fazer nesta tarefa

* Não permita mais de uma unidade ou mais de uma ala por funcionário.
* Não adicione ala aos turnos da escala.
* Não crie filtro por ala em residentes, agrupamento por ala em relatórios nem mudanças na tela do cuidador.
* Não transforme o quarto em cadastro.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-711-wings-management`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: manage wings and link residents to them`. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
