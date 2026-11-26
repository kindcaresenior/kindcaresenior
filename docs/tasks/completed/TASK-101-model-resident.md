# TASK-101

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos em tarefas anteriores da Fase 0 (não refaça, não
questione): projeto Laravel rodando, Sanctum funcionando, Spatie Permission
com os 4 papéis (`admin`, `enfermeiro`, `cuidador`, `familiar`) seedados,
model `Facility` já existe (`facilities` table, TASK-005), convenção de
Policy (`BasePolicy`) definida em TASK-006.

Esta tarefa é o **primeiro passo da Fase 1** (Residentes e Prontuário). Ela é
puramente de modelagem — não crie API nem tela aqui, isso é escopo de
TASK-102 e TASK-103.

## Tarefa: TASK-101 — Model + Migration `Resident`

### Objetivo

Criar a entidade central de todo o sistema: o residente da casa de repouso.
Praticamente todos os módulos futuros (prontuário, medicamentos, escalas,
portal familiar) vão referenciar `Resident`.

### Modelo de dados

**Migration `residents`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| facility_id | foreignId, constrained('facilities') | todo residente pertence a uma instituição |
| name | string | |
| birth_date | date | |
| cpf | string, unique, nullable | nem todo residente tem CPF cadastrado |
| admission_date | date | |
| discharge_date | date, nullable | |
| room | string, nullable | |
| status | enum('active','discharged') default 'active' | |
| emergency_contact_name | string, nullable | |
| emergency_contact_phone | string, nullable | |
| timestamps | | |
| softDeletes | | nunca apagar residente de verdade do banco |

### Escopo

1. Migration conforme tabela acima.
2. Model `Resident` (`app/Models/Resident.php`):
   - `$fillable` com todos os campos exceto `id`/timestamps
   - Casts: `birth_date` e `admission_date`/`discharge_date` como `date`
   - Trait `SoftDeletes`
   - Relação `belongsTo(Facility::class)`
   - Deixe comentários `// TODO` nos pontos onde relações futuras serão
     adicionadas: `allergies()` (TASK-104), `healthRecords()` (TASK-105),
     `nursingNotes()` (TASK-106) — não implemente essas relações agora, os
     models relacionados ainda não existem
3. `ResidentFactory` (`database/factories/ResidentFactory.php`): gerar dados
   plausíveis (usar Faker `pt_BR` se o locale estiver disponível no projeto;
   caso contrário, usar Faker padrão e registrar isso no PR). CPF gerado deve
   ser único a cada chamada da factory.
4. Testes Pest (`tests/Feature/ResidentModelTest.php` ou similar):
   - Criação de um `Resident` válido vinculado a uma `Facility`
   - CPF duplicado é rejeitado pela constraint do banco (capturar a exceção
     de integridade, não confiar só em validação de aplicação — esta tarefa
     não tem FormRequest ainda, é só o nível de banco/model)
   - Soft delete: após `$resident->delete()`, o registro não aparece em
     `Resident::all()` mas continua existindo na tabela (`Resident::withTrashed()`)
   - `$resident->facility` retorna a instituição correta

### Critérios de aceite

- [x] `php artisan migrate` roda sem erro a partir de um banco limpo
- [x] `php artisan test` — todos os testes desta tarefa passam
- [x] Nenhuma rota, controller ou Policy foi criada nesta tarefa
- [x] Nenhuma relação para `Allergy`, `HealthRecord` ou `NursingNote` foi
       implementada (só comentada como TODO)

### O que NÃO fazer nesta tarefa

- Não crie controller, FormRequest, Resource ou rotas (TASK-102)
- Não crie tela Vue (TASK-103)
- Não implemente `Allergy`, `HealthRecord` ou `NursingNote` (TASK-104/105/106)
- Não adicione lógica de auditoria (TASK-107) — esta tarefa é só o model base

### Entrega

Abra o trabalho como um único PR com o título `TASK-101: Resident model and
migration`.
