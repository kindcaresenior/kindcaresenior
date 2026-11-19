## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 + TypeScript, em `web/` (esta tarefa não deve precisar de mudanças no front)

Respeite estritamente o `AGENTS.md`. Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** a TASK-712 precisa estar na base da branch.

**Contexto:** a TASK-711 criou a ala opcional do residente e do funcionário. A TASK-712 permitiu vincular e desvincular alas na tela da unidade. Uma ala está **em uso** quando tem:

* residente com status em `ResidentStatus::keepsWing()`: `active`, `leave`, `hospitalized` ou `pre_admission`;
* ou funcionário com status `active`.

Ala em uso não pode ser desvinculada. Ao vincular ou desvincular, o `wing_id` dos demais residentes e funcionários é limpo. Os reviews da TASK-712 deixaram duas pendências, tratadas aqui.

**Código de referência:**

* `api/app/Services/WingAssignment.php` (`lock`, `validate` e o helper `lockForUpdate`)
* `api/app/Services/ResidentService.php` e `api/app/Services/EmployeeService.php` (`create` e `update`)
* `api/app/Services/FacilityService.php` (`updateWings`, `wingInUse`, `clearInactiveAssignments`)
* `UpdateResidentRequest`, `UpdateEmployeeRequest`
* `api/tests/Feature/WingAssignmentTest.php`, `api/tests/Feature/FacilityTest.php`

## Tarefa: TASK-713 — Proteções na atribuição de alas

### 1. Ala inativa na edição

Ao criar um residente ou funcionário, a ala precisa estar ativa. Na edição, hoje é possível trocar para uma ala **inativa** da mesma unidade.

**Regra:**

* **Trocar de ala** (`wing_id` diferente do atual): a nova ala precisa estar ativa. Caso contrário, devolve 422 em `wing_id`.
* **Manter a ala atual** (mesmo `wing_id` ou campo ausente): continua aceito, mesmo que ela tenha sido inativada depois.
* **Remover a ala** (`wing_id: null`): continua aceito.
* Vale para `PUT /residents/{id}` e `PUT /employees/{id}`, inclusive quando o admin muda o funcionário de unidade junto com a ala.

A regra final para o `PUT` é:

| Situação no `PUT` | Resultado |
|---|---|
| `wing_id` ausente, ou igual ao atual, e a ala atual pertence à unidade final | mantém a ala, mesmo inativa |
| `wing_id` ausente, ou igual ao atual, e a ala atual **não** pertence mais à unidade final (desvinculada, ou funcionário mudou de unidade) | `wing_id = null`, sem erro |
| `wing_id` diferente do atual | a nova ala precisa ser da unidade final e estar ativa; senão 422 em `wing_id` |
| `wing_id: null` | remove a ala |

"Unidade final" é a do residente. Para o funcionário, é a unidade enviada pelo admin ou a atual.

A verificação fica no service, dentro da transação e depois dos locks. Os FormRequests aceitam o `wing_id` igual ao atual sem a checagem de unidade (quando a ala foi desvinculada, o service limpa); toda a outra troca continua com a validação de unidade. As duas camadas seguem a mesma regra.

O front já oferece só alas ativas e mostra a ala atual inativa como "(inativa)". Não mude o front.

### 2. Mudança de status concorrente ao desvínculo

`FacilityService::updateWings` trava a ala e depois verifica se ela está em uso. Uma edição de residente ou funcionário que não trava a ala pode gravar um novo status entre a verificação e a limpeza, deixando um registro ativo numa ala sem unidade.

**Regra:**

* `WingAssignment::lockForUpdate()` centraliza a lógica: lê o `wing_id` atual sem lock, trava em ordem de id a ala atual e a ala enviada (se diferente), recarrega o registro com `lockForUpdate`, trava também a ala nova se ela mudou nesse intervalo (caso raro que inverte a ordem e depende de `attempts: 3`), checa a permissão no registro recarregado e, em seguida, aplica a tabela acima. A unidade final é a enviada pelo admin ou a do registro recarregado. Nunca indexa o array de alas sem `?? null`.
* A unidade final usada na decisão vem do payload (já sanitizado pelo admin) quando o registro muda de unidade; sem isso, da unidade do registro **recarregado** — nunca do modelo de rota, que pode estar velho.
* A checagem de permissão do funcionário roda sobre o registro recarregado, **antes** das regras de ala: numa corrida o resultado é 403, não 422.
* `ResidentService::update` e `EmployeeService::update` chamam esse helper dentro da transação com `attempts: 3`, que repete em caso de deadlock. A trava da ala vale para **qualquer** edição de registro com ala, não só quando vem `status`.
* A troca de unidade do usuário (`UserService::update`) também trava a ala do funcionário e o funcionário antes de limpar, na mesma ordem ala → registro, com `attempts: 3`.
* **Ordem dos locks:** ala primeiro, depois registro, como em `updateWings`. Só no caso raro de a ala mudar após o primeiro lock a ordem inverte; o retry cobre esse caso.
* Não há fluxo de restauração de soft delete na API (apenas listagem com `withTrashed`), então não há nada a cobrir nesse item.

### Testes

**Pest:**

* Residente e funcionário: trocar para ala inativa da unidade devolve 422 em `wing_id` e não altera a ala; manter a ala atual inativa e mudar outro campo salva; `wing_id: null` em ala inativa salva.
* Residente e funcionário: mudar o status com a ala ainda na unidade mantém o `wing_id`; mudar para um status que não mantém a ala (`discharged`/`inactive`) também mantém — a limpeza desses fica com a tela da unidade. O funcionário inativo que volta a ativo com a ala válida também mantém a ala.
* Residente e funcionário: mudar o status com a ala desvinculada (`facility_id = null` direto no banco) grava `wing_id = null` e devolve 200, tanto com o `wing_id` atual no payload quanto sem ele.
* Funcionário (admin): troca de unidade com ala inativa da nova unidade devolve 422; com `status` e sem `wing_id` limpa a ala; com o `wing_id` antigo limpa e devolve 200; com ala ativa da nova unidade grava a nova ala.
* Os testes atuais de `WingAssignmentTest` e `FacilityTest` continuam passando.

Não é preciso testar a concorrência real: o teste cobre o resultado depois do lock.

### Arquivos alterados

* `api/app/Services/WingAssignment.php` — helper `lockForUpdate()` com trava de ala, recarga do registro, checagem de permissão e a tabela de decisão.
* `api/app/Services/ResidentService.php` e `api/app/Services/EmployeeService.php` — chamam o helper; transações com `attempts: 3`.
* `api/app/Services/UserService.php` — a troca de unidade do usuário trava a ala do funcionário e o funcionário antes de limpar, com `attempts: 3`.
* `api/app/Http/Requests/UpdateResidentRequest.php` e `api/app/Http/Requests/UpdateEmployeeRequest.php` — aceitam o `wing_id` igual ao atual sem a checagem de unidade.
* `api/tests/Feature/WingAssignmentTest.php` — casos da tabela acima, para residente e funcionário.

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] `npm run test` passa em `web/` (sem mudanças esperadas).
* [ ] Criar continua exigindo ala ativa; editar só exige ala ativa ao trocar de ala.

### O que NÃO fazer nesta tarefa

* Não altere a tela de alas, o formulário de unidade nem o de residente ou funcionário.
* Não limpe a ala de residentes ou funcionários quando a ala é inativada.
* Não mude a regra de quais status mantêm a ala (`ResidentStatus::keepsWing()`).
* Não crie migration nem novos status.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-713-wing-assignment-guards`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `fix: guard wing changes on resident and employee updates`. Na entrega, liste os arquivos alterados e o resultado de cada comando.
