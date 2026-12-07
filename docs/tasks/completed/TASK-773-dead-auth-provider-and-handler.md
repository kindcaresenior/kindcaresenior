# TASK-773 — Arquivos mortos de autorização e de erros na API

**Status:** Concluída na branch da tarefa, aguardando revisão. Opção B implementada.\
**Branch:** `fix/TASK-773-dead-auth-provider-and-handler`\
**Referências:** `api/app/Providers/AuthServiceProvider.php`, `api/app/Exceptions/Handler.php`, `api/bootstrap/providers.php`, `api/bootstrap/app.php`, `api/app/Policies/EmergencyAccessPolicy.php`, `api/app/Policies/StaffShiftPolicy.php`, os controllers e FormRequests listados em "Inventário", `web/src/shared/errors.ts`.

## Origem

Esta task vem de uma análise da API feita por outro agente em 07/12/2026. Conferi a análise no código e uma segunda revisão conferiu esta task no mesmo dia.

Três achados da análise não se confirmaram:

- **SQL injection nas raw queries:** os 19 trechos só juntam literais do próprio código. O termo de busca vai como binding.
- **Comentários em português:** os 5 casos estão em seeders, factory e migration, e são nomes ou dados, como "São Paulo" e "Armário Geral".
- **Migrations de backfill sem `down()`:** as duas têm `down()`, vazio de propósito e com comentário.

O ponto mais importante a análise não encontrou: o código de autorização e de erros tem dois arquivos que nunca rodam. A padronização dos controllers fica na TASK-774, que depende desta.

## Problema

### 1. `AuthServiceProvider` nunca é carregado

- `bootstrap/providers.php` só registra `AppServiceProvider` e `EventServiceProvider`, e nada no código cita o `AuthServiceProvider`.
- O arquivo declara um `Gate::before` que libera **qualquer ação** para quem tem o papel `admin`, em qualquer instituição. O `@todo` dele cita a TASK-005.
- Como ele nunca roda, o admin hoje **não** passa por cima das policies. As policies resolvem sozinhas, pela descoberta automática do Laravel (`App\Models\X` → `App\Policies\XPolicy`).
- O risco está no futuro: se alguém registrar o arquivo, achando que ele faz parte da configuração, todo admin passa a ver e alterar dados clínicos de qualquer instituição.
- Oito comentários justificam código com esse comportamento que não existe ("`Gate::before` lets admins bypass Policies..."). Eles estão listados no inventário abaixo.

### 2. Checagens de instituição que repetem a policy

As policies já comparam a instituição:

- `OnCallShiftPolicy` e `EmergencyContactPolicy` fazem isso em `view`, `update` e `delete`, via `EmergencyAccessPolicy::canRead` e `canManage`.
- `StaffShiftPolicy` faz isso em `view`, `update`, `delete` (que chama `update`), `syncWeekly` e `viewCycle`.

#### Inventário (conferido em 07/12/2026)

| Lugar | Ação | O que fazer | Resposta 403 hoje → depois |
|---|---|---|---|
| `EmergencyContactController.php:55` | `show` | Apagar o `abort_unless` e o comentário | `""` → `"This action is unauthorized."` |
| `EmergencyContactController.php:70` | `destroy` | Apagar o `abort_unless` | `""` → `"This action is unauthorized."` |
| `OnCallShiftController.php:78` | `show` | Apagar o `abort_unless` e o comentário | `""` → `"This action is unauthorized."` |
| `OnCallShiftController.php:93` | `destroy` | Apagar o `abort_unless` | `""` → `"This action is unauthorized."` |
| `StaffShiftController.php:102` | `destroy` | Apagar o `abort_unless` e o comentário | `""` → `"This action is unauthorized."` |
| `StaffShiftController.php:130` | `cycle` | Apagar o `abort_unless` e o comentário | `""` → `"This action is unauthorized."` |
| `UpdateEmergencyContactRequest.php:11` | `update` | Apagar a comparação de instituição e o comentário. Fica só a policy | Já é `"This action is unauthorized."`, não muda |
| `UpdateOnCallShiftRequest.php:13` | `update` | Idem | Não muda |
| `UpdateStaffShiftRequest.php:18` | `update` | Idem | Não muda |
| `SyncStaffWeeklyScheduleRequest.php:20` | `syncWeekly` | Idem: `syncWeekly` já compara a instituição do funcionário | Não muda |
| `CopyStaffScheduleRequest.php:21` | `copySchedule` | **Manter** a checagem de origem e destino: `StaffShiftPolicy::copySchedule` só avalia o ator. Trocar o comentário pelo motivo verdadeiro (a policy não recebe os funcionários) | Não muda |

As seis linhas dos controllers mudam o corpo do 403: de mensagem vazia para `"This action is unauthorized."`. O web já traduz essa mensagem, então a mudança é para melhor, mas é uma mudança de resposta e entra no aceite.

### 3. `App\Exceptions\Handler` também não é usado

- No Laravel 11+, os erros são tratados em `bootstrap/app.php` (`withExceptions`). Nada liga o `App\Exceptions\Handler` ao container.
- Conferi pelo handler que o app realmente usa (07/12/2026):

| Erro | Resposta hoje | O que o `Handler.php` diria |
|---|---|---|
| `AuthorizationException` (`$this->authorize()`) | 403 `"This action is unauthorized."` | 403 `"This operation is not authorized."` |
| `abort(403)` | 403 `"message": ""` | — (não trata) |
| `ModelNotFoundException` (binding) | 404 com a mensagem padrão do Laravel, que cita a classe do model (`No query results for model [App\Models\...]`) | 404 `"Resource not found."` |

- O web (`web/src/shared/errors.ts`) traduz `"This action is unauthorized."`, `"This operation is not authorized."` e `"Resource not found."`. Uma mensagem vazia ou a mensagem padrão do 404 caem no texto genérico.
- **Como o Laravel instalado converte o 404:** `Handler::render` chama `prepareException` antes dos callbacks de `withExceptions`. Nesse passo, `ModelNotFoundException` vira `NotFoundHttpException`, com a original em `getPrevious()`. Um callback para `NotFoundHttpException` em `api/*` alcança, além do binding ausente, rota inexistente e `abort(404)`, como o `assertOwned` dos controllers clínicos.

## Decisão (07/12/2026): opção B para o `Handler.php`

| Opção | O que faz | Efeito |
|---|---|---|
| **A** | Apagar o `Handler.php` | Nenhuma mudança no 404. O 404 de binding continua citando a classe do model |
| **B (escolhida)** | Apagar o arquivo e, em `withExceptions`, para pedidos em `api/*`, trocar a mensagem **só quando `getPrevious()` for `ModelNotFoundException`** por `"Resource not found."` | O 404 de binding da API deixa de expor a classe e passa a ser traduzido no web. Rota inexistente e `abort(404)` não mudam |
| **C** | Como a B, mas para todo `NotFoundHttpException` em `api/*` | Todo `NotFoundHttpException` da API passa a dizer `"Resource not found."`, inclusive rota inexistente e `abort(404)`. Mais amplo; afeta os testes que conferem esses corpos, se houver |

Nenhuma opção alcança respostas 404 montadas direto no controller, porque elas não passam pelo tratamento de exceções. Exemplo: `AllergyController::destroy` devolve `response()->json(['message' => 'Association not found.'], 404)` e continua igual.

Nas três opções, o 403 de policy fica com a mensagem padrão (`"This action is unauthorized."`), que o web já traduz. Levar `"This operation is not authorized."` adiante não traria ganho.

## Escopo

1. Apagar `app/Providers/AuthServiceProvider.php`.
2. Aplicar o inventário da seção 2, linha por linha.
3. Aplicar a opção escolhida para o `Handler.php`.
4. Testes:
   - **Admin entre instituições:** um admin da instituição A não lê nem altera dados clínicos e de plantão da B (residente, contato de emergência, plantão, escala, prescrição).
     - Reaproveitar os testes que já usam admin: `tests/Feature/Emergency/EmergencyContactTest.php`, `OnCallShiftTest.php`, `tests/Feature/Staff/StaffShiftTest.php`, `StaffCycleTest.php`. Criar casos só onde faltar.
     - Cada caso confere o código que o endpoint já devolve hoje, que pode ser 403 ou 404.
     - **Não** testar usuários, funcionários e alas: por regra do projeto, o admin é o root do sistema nesses cadastros (TASK-709 e TASK-741).
     - Esse teste também protege contra a volta do `Gate::before`: se alguém registrar um bypass de admin, ele falha.
   - **Mensagem do 403:** nas seis ações dos controllers do inventário, conferir `"This action is unauthorized."` para um usuário de outra instituição.
   - **`CopyStaffScheduleRequest`:** continua devolvendo 403 quando a origem ou o destino é de outra instituição.
   - **404 (opções B e C):** testes separados para binding ausente, rota inexistente e `abort(404)`, cada um com o corpo esperado pela opção escolhida.

## Fora do escopo

- Trocar `app(Policy::class)` + `abort(403)` por `$this->authorize()`: fica na TASK-774.
- Mudar regras das policies.
- Mudar o que o admin pode fazer em usuários, funcionários e alas.

## Critérios de aceite

- [x] `AuthServiceProvider.php` removido e sem referências no código da API.
- [x] Removidos os oito comentários sobre o bypass de admin.
- [x] Removidas as checagens redundantes. `CopyStaffScheduleRequest` continua verificando a instituição da origem e do destino.
- [x] As seis ações dos controllers retornam 403 com `"This action is unauthorized."` para registros de outra instituição. Os demais 403 do inventário preservam o corpo anterior.
- [x] `Handler.php` removido. Os testes da opção B conferem o corpo do 404 de binding, rota inexistente e `abort(404)`.
- [x] Os testes de isolamento do admin cobrem residente, contato de emergência, plantão, escala e prescrição de outra instituição.
- [x] Pest e Pint passaram no container da API.

## Resultado da validação

- Pest passou com 1.853 testes e 8.909 asserções.
- Pint aprovou 559 arquivos.
