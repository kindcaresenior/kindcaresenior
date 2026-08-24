## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia, em `web/`
- **Banco de dados**: MySQL/MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission
- **Testes**: Pest (backend)
- **Padrão de código**: PSR-12 no backend

Pressupostos já resolvidos em tarefas anteriores (não refaça, não questione):
- Backend Laravel scaffolded e rodando (TASK-001).
- Frontend Vue scaffolded (TASK-002) — **fora do escopo desta tarefa**, que é
  100% backend.
- Sanctum já instalado: `POST /api/login`, `POST /api/logout`, `GET /api/me`
  já funcionam (TASK-003).

Esta tarefa é **pré-requisito direto** de TASK-005 (Facility/User CRUD) e
TASK-006 (Policy base + login Vue) — ambas dependem dos papéis existindo no
banco. Não avance para o escopo delas.

## Tarefa: TASK-004 — Instalar Spatie Permission + seed dos papéis

### Objetivo

Instalar o pacote `spatie/laravel-permission` e garantir que os 4 papéis do
sistema (`admin`, `enfermeiro`, `cuidador`, `familiar`) existam no banco desde
o primeiro `migrate` + `seed`, de forma que qualquer tarefa futura possa
simplesmente atribuir um papel a um usuário sem se preocupar em criá-lo.

### Escopo

1. **Instalação do pacote**
   - `composer require spatie/laravel-permission`
   - Publicar a config e as migrations do pacote:
     `php artisan vendor:publish --provider="Spatie\Permission\PermissionServiceProvider"`
   - Rodar as migrations do pacote (tabelas `roles`, `permissions`,
     `model_has_roles`, `model_has_permissions`, `role_has_permissions`)

2. **Trait no model `User`**
   - Adicionar `use Spatie\Permission\Traits\HasRoles;` ao model `User`
     (`app/Models/User.php`)

3. **Cache de permissão**
   - Confirmar que o cache de permissões do Spatie está configurado
     (`config/permission.php`) com um tempo razoável (padrão do pacote está
     ok, não precisa customizar a não ser que haja um motivo claro — se
     customizar, justifique no PR)

4. **Seeder de papéis**
   - Criar `database/seeders/RoleSeeder.php` que cria (com
     `firstOrCreate`, para ser idempotente — pode rodar o seeder mais de uma
     vez sem duplicar) os 4 papéis:
     - `admin`
     - `enfermeiro`
     - `cuidador`
     - `familiar`
   - Registrar o `RoleSeeder` em `DatabaseSeeder.php` (`$this->call([RoleSeeder::class]);`)
   - **Não crie `permissions` granulares nesta tarefa** (ex.: `edit
     residents`, `view medications`) — o sistema, por ora, trabalha só com
     papéis (role-based), não com permissões finas (permission-based). Se
     permissões granulares forem necessárias no futuro, isso é escopo de uma
     tarefa própria, a ser aberta quando surgir a necessidade real em algum
     módulo.

5. **Helper de conveniência (opcional, mas recomendado)**
   - Um enum ou classe de constantes `app/Enums/UserRole.php` (ou
     `app/Support/Roles.php`, dependendo do padrão que você preferir, mas
     documente a escolha no PR) listando os 4 papéis como constantes
     (`UserRole::ADMIN`, etc.), para que código futuro não espalhe strings
     soltas (`'admin'`) pelo projeto. Se usar enum nativo do PHP 8.1+, garanta
     que o `RoleSeeder` e qualquer checagem futura de papel usem essa mesma
     fonte de verdade.

6. **Testes Pest**
   - Teste de que, após rodar o `RoleSeeder`, os 4 papéis existem no banco
     com os nomes exatos esperados.
   - Teste de que o seeder é idempotente (rodar duas vezes não gera erro nem
     duplicata).
   - Teste de que um `User` (via factory) consegue receber um papel
     (`$user->assignRole('cuidador')`) e que `$user->hasRole('cuidador')`
     retorna `true`.
   - Teste de que `$user->hasRole('admin')` retorna `false` para um usuário
     que só tem o papel `cuidador`.

### Critérios de aceite (checklist final antes de abrir o PR)

- [x] `php artisan migrate:fresh --seed` roda sem erro a partir de um banco
      limpo e deixa os 4 papéis criados
- [x] Rodar `php artisan db:seed --class=RoleSeeder` uma segunda vez não gera
      erro nem duplicata (idempotência confirmada por teste)
- [x] `php artisan test` — todos os testes relacionados passam
- [x] Nenhuma permissão granular (`permissions`) foi criada nesta tarefa —
      apenas os 4 `roles`
- [x] Existe uma única fonte de verdade (enum/constantes) para o nome dos 4
      papéis, usada tanto no seeder quanto disponível para uso futuro

### O que NÃO fazer nesta tarefa

- Não crie o CRUD de `User` ou `Facility` (isso é TASK-005)
- Não crie nenhuma Policy concreta (isso começa na TASK-006, com a
  `BasePolicy`, e nas tarefas de cada módulo)
- Não crie permissões granulares (`permissions` do Spatie) — apenas os
  `roles`
- Não mexa no frontend — esta tarefa é 100% backend
- Não atribua papel a nenhum usuário "real"/seed de exemplo além do que for
  estritamente necessário para os testes automatizados (não é escopo desta
  tarefa criar um usuário admin de demonstração — isso, se necessário, é de
  uma tarefa de seed de dados de exemplo/demo)

### Entrega

Abra o trabalho como um único PR com o título `TASK-004: Install Spatie
Permission and seed roles`, descrevendo no corpo do PR a decisão tomada para
a fonte de verdade dos papéis (enum vs. constantes) e confirmando a
idempotência do seeder.
