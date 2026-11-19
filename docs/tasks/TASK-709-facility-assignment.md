## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs): API Laravel 13 em `api/` (testes com Pest) e frontend Vue 3 + TypeScript em `web/` (testes com Vitest). Respeite o `AGENTS.md`.

**Decisão de produto:** `admin` é o root do sistema. Não crie regras que o impeçam de mover ou gerir pessoas.

**"Unidade" é o model `Facility`**, cadastrada em `/instituicoes`.

## Tarefa: TASK-709 — Facility Assignment

### Objetivo

Permitir que `admin` veja usuários e funcionários de qualquer unidade e escolha ou troque a unidade de cada um.

### Backend

* `UserPolicy` e `EmployeePolicy`: `admin` pode ler, criar, alterar e excluir em qualquer unidade. Os demais papéis não mudam.
* `GET /users` e `GET /employees` aceitam `facility_id`, usado somente quando quem consulta é `admin`. Sem o parâmetro, a lista continua sendo a da unidade de quem consulta.
* `StoreUserRequest`, `UpdateUserRequest`, `StoreEmployeeRequest` e `UpdateEmployeeRequest` aceitam `facility_id` opcional, validado com `exists:facilities,id`.
* Os services só usam `facility_id` do payload quando quem envia é `admin`. Para os demais, o valor é ignorado. Sem o campo, a criação usa a unidade de quem cria.
* Ao trocar a unidade, o usuário e o funcionário vinculados ficam com a mesma unidade.
* Registre no `AGENTS.md` que `admin` pode informar `facility_id` em usuários e funcionários.

### Frontend

Os controles abaixo aparecem somente para `admin`:

* Campo **Unidade** em `UserFormView` e `EmployeeFormView`, com as opções de `fetchFacilities()`. Na criação, começa com a unidade do admin.
* Seletor **Unidade** em `UserListView` e na listagem de funcionários, começando com a unidade do admin.
* Textos novos nos catálogos `pt-BR` e `en`.

### Testes

* API: `admin` lista, cria e altera pessoas em outra unidade, e a troca mantém usuário e funcionário vinculados na mesma unidade.
* API: os demais papéis continuam restritos à própria unidade, e o `facility_id` enviado por eles é ignorado.
* Web: campo e seletor aparecem só para `admin`, e o valor escolhido é enviado.
* Ajuste os testes atuais que afirmavam o isolamento do `admin` em usuários e funcionários.

### Fora desta tarefa

* Alas: a TASK-711 trata a ala do funcionário ao trocar de unidade.
* Exibição do endereço da unidade no SOS e CEP.

### Entrega

Trabalhe na branch `feature/TASK-709-facility-assignment`. Rode `php artisan test`, `pint --test`, `npm run test`, `npm run lint` e `npm run build`. Use a mensagem `feat: allow admins to assign people to facilities` e aguarde aprovação antes de commitar, fazer push ou abrir o PR.
