# Prompt para agente de IA — TASK-702

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12 (`./vendor/bin/pint --test`)

Pressupostos já resolvidos (não refaça, não questione): `Facility`, `User` e o módulo base de escalas `StaffShift` (TASK-701). Respeite estritamente o `AGENTS.md`: **código, enums, colunas, validações e mensagens de erro 100% em inglês**.

Esta é a **segunda tarefa do módulo de Escala de Funcionários (Staff Schedule)**. Ela implementa um resumo dos blocos de escala que começam em cada dia da semana, por cargo, e a funcionalidade de duplicação/cópia de escala entre funcionários (atendendo ao botão "Replicar para Outros Profissionais" do protótipo). Esse resumo auxilia o planejamento, mas não mede a presença em cada horário nem comprova conformidade com o dimensionamento da ANVISA RDC 502/2021.

> **Atualização (TASK-704):** a cobertura e a cópia aqui descritas assumem uma grade semanal fixa. Com a escala 12x36 (ciclo de 2 semanas), a cobertura passa a aceitar o parâmetro `date` e a cópia leva o ciclo junto. Veja a **TASK-704**.

## Tarefa: TASK-702 — `StaffCoverageService` + API de Blocos Iniciados no Dia e Cópia de Escala

### Objetivo

Criar o serviço de contagem dos blocos de escala iniciados por dia da semana e os endpoints de API para consulta desse resumo e replicação de grades horárias entre profissionais da mesma instituição.

### Escopo

1. **`StaffCoverageService` (`app/Services/StaffCoverageService.php`)**:
* `getDailyCoverage(int $facilityId, int $dayOfWeek): array`:
* Consulta todos os blocos de escala ativos (`is_active = true`) na `facility_id` cujo início pertence ao dia da semana solicitado (`day_of_week` de 0 a 6). Um bloco de segunda-feira das `19:00` às `07:00` conta para segunda-feira, não para terça-feira.
* Agrupa e contabiliza o total de funcionários escalados por cargo/papel (`role`: `nurse`, `caregiver`, `kitchen`, `nutritionist`, etc.) e por tipo de bloco (`work`, `break`, `on_call`).
* Retorna um resumo estruturado para planejamento no dashboard. Não representa a quantidade de profissionais presentes em cada horário e não deve ser usado isoladamente para validar conformidade regulatória.


* `copySchedule(User $sourceUser, User $targetUser, ?int $dayOfWeek = null): void`:
* Copia os blocos de escala de um funcionário de origem (`sourceUser`) para um funcionário de destino (`targetUser`) dentro de uma transação atômica (`DB::transaction`).
* Se `$dayOfWeek` for fornecido, copia apenas o dia específico; caso contrário, substitui/copia toda a grade semanal.
* Garante estrito isolamento por `facility_id` (ambos os usuários devem pertencer à mesma instituição).




2. **Form Requests**:
* `CopyStaffScheduleRequest`:
* `source_user_id` obrigatório, existindo na base de dados e pertencente à mesma `facility_id`.
* `target_user_id` obrigatório, diferente de `source_user_id`, e pertencente à mesma `facility_id`.
* `day_of_week` opcional, inteiro entre `0` e `6`.




3. **Controllers e Endpoints**:
* Adicionar métodos em `StaffShiftController` (ou criar `StaffCoverageController` dedicado):
* `GET /api/staff/coverage?day_of_week={0-6}`: Retorna o consolidado dos blocos que começam no dia especificado (ou hoje, por defeito), agrupado por cargo e tipo de bloco.
* `POST /api/staff/copy-schedule`: Executa a duplicação de escala utilizando o `StaffCoverageService`.


* Autorização restrita a papéis com permissão de gestão de escala (`admin` e `nurse`), com isolamento por `facility_id`.


4. **Rotas em `routes/api.php` protegidas por `auth:sanctum**`:
* `GET /api/staff/coverage` -> `StaffShiftController@coverage`
* `POST /api/staff/copy-schedule` -> `StaffShiftController@copySchedule`


5. **Testes Pest (`tests/Feature/Staff/StaffCoverageTest.php`)**:
* O serviço contabiliza corretamente os cuidadores e enfermeiros ativos com blocos iniciados no dia da semana consultado.
* A cópia de escala duplica com sucesso os blocos horários do funcionário A para o funcionário B na mesma facility.
* Tentativa de copiar escala entre facilities diferentes (Facility A -> Facility B) é rejeitada com erro HTTP 403/404.
* Perfis sem privilégios administrativos (`caregiver` ou `familiar`) recebem HTTP 403 ao tentar aceder ao endpoint de cópia.



### Critérios de aceite

* [x] `docker compose exec api php artisan test` — todos os testes passam com sucesso.
* [x] `docker compose exec api ./vendor/bin/pint --test` — código 100% em conformidade com o PSR-12.
* [x] O resumo de blocos iniciados no dia retorna os totais agrupados por cargo de forma limpa e rápida.

### O que NÃO fazer nesta tarefa

* Não crie telas Vue nesta tarefa (será tratado nas tarefas de Frontend).
* Não altere as tabelas criadas na TASK-701.

### Entrega

Prepare as alterações para commit seguindo Conventional Commits (`feat: add StaffCoverageService and schedule copy/coverage endpoints`) e aguarde aprovação antes de commitar/pushar.

branch: `feature/TASK-702-staff-coverage-api`
