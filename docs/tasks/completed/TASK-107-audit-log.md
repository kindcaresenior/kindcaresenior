# TASK-107

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): os eventos
`App\Events\RecordAccessed` e `App\Events\RecordModified` já existem e já
estão sendo disparados nas leituras/escritas de `Allergy` (TASK-104),
`HealthRecord` (TASK-105) e `NursingNote` (TASK-106), mas **sem nenhum
listener** ainda — os eventos hoje não têm efeito nenhum.

Esta tarefa é o motivo de esses eventos existirem: criar o listener e a
tabela `audit_logs` para que tudo que já foi instrumentado nas tarefas
anteriores passe a ser auditado, retroativamente, sem precisar alterar
nenhum código das tarefas 104/105/106.

## Tarefa: TASK-107 — Auditoria: evento `RecordAccessed`/`RecordModified` + tabela `audit_logs`

### Objetivo

Dado que o sistema lida com dado de saúde (sensível pela LGPD), toda
leitura e escrita em prontuário precisa deixar rastro: quem acessou/alterou
o quê, quando, e de onde. Esta tarefa entrega a persistência desse rastro.

### Modelo de dados

**Migration `audit_logs`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| user_id | foreignId, nullable, constrained('users') | nullable para cobrir eventual ação de sistema sem usuário |
| resident_id | foreignId, nullable, constrained('residents') | nullable porque nem todo evento futuro será ligado a um residente |
| model_type | string | nome da classe do model afetado, ex.: `App\Models\Allergy` |
| model_id | unsignedBigInteger, nullable | nullable para cobrir `viewAny`/listagem, que não é sobre um registro único |
| action | string | `'view'`, `'create'`, `'update'`, `'delete'` |
| ip_address | string, nullable | |
| created_at | timestamp | **sem** `updated_at` — log de auditoria nunca é alterado depois de criado |

Índices: `(resident_id, created_at)` e `(model_type, model_id)`, para
consultas futuras de "todo o histórico de acesso a este residente" e "todo o
histórico deste registro específico" (a tela de consulta desses dados é
escopo da Fase 5, TASK-501 — aqui você só garante que os índices existam
para que essa consulta futura seja performática).

### Escopo

1. Migration acima.
2. Model `AuditLog`: `$fillable`, sem `updated_at`
   (`const UPDATED_AT = null;`), `belongsTo(User::class)`,
   `belongsTo(Resident::class)`.
3. **Listener** `app/Listeners/RecordAuditLog.php`:
   - Ouve tanto `RecordAccessed` quanto `RecordModified` (pode ser um único
     listener tratando os dois eventos, ou dois listeners simples — escolha
     e documente no PR)
   - Grava uma linha em `audit_logs` a partir do payload do evento
     (`modelClass`/`modelType`, `modelId`, `userId`, `action`, mais
     `resident_id` quando o payload trouxer, mais o IP da requisição atual
     via `request()->ip()`, com fallback seguro para `null` se não houver
     requisição HTTP no contexto, ex.: rodando via job em fila)
   - Registrar o listener em `EventServiceProvider` (ou via atributo
     `#[AsListener]`, dependendo do padrão do Laravel 11 usado no projeto —
     verificar o que já está em uso no restante do código)
4. **Fila**: o listener deve implementar `ShouldQueue`, para não atrasar a
   resposta da API por causa da gravação do log. Se o projeto ainda não tem
   fila configurada (verificar `.env`/`config/queue.php`), usar o driver
   `sync` como padrão local é aceitável, mas o código deve estar pronto para
   rodar via fila real sem alteração.
5. **Retroatividade**: como TASK-104/105/106 já disparam os eventos, você
   **não precisa alterar nenhum controller delas**. O trabalho desta tarefa
   é só: criar a tabela, o model e o listener, e registrá-lo.
6. Testes Pest:
   - Disparar manualmente `RecordAccessed` e `RecordModified` (sem passar
     pela API, direto via `event(new RecordAccessed(...))`) e confirmar que
     uma linha aparece em `audit_logs` com os campos corretos
   - **Teste de integração**: fazer uma requisição real de leitura em
     `GET /api/residents/{resident}/allergies` (reaproveitando o setup da
     TASK-104) e confirmar que isso gera uma linha em `audit_logs` — este é
     o teste que prova que a retroatividade funciona de fato
   - Teste de que `user_id` nulo não quebra a gravação (cenário de ação de
     sistema, se aplicável)
   - Teste de que `audit_logs` nunca é alterado por update (não há
     `updated_at`, e não deve existir nenhuma rota/endpoint de edição desses
     registros)

### Critérios de aceite

- [x] `php artisan migrate` roda sem erro
- [x] `php artisan test` — todos os testes passam, incluindo o teste de
       integração que dispara o evento por uma chamada real de API
- [x] Nenhum controller de TASK-104/105/106 precisou ser alterado
- [x] Listener é `ShouldQueue`
- [x] Não existe nenhuma rota de escrita/edição para `audit_logs` — é
       somente-gravação via listener, somente-leitura para consultas futuras

### O que NÃO fazer nesta tarefa

- Não crie a tela de consulta de auditoria (isso é TASK-501, Fase 5) —
  esta tarefa é só a persistência
- Não altere o payload dos eventos `RecordAccessed`/`RecordModified`
  definidos na TASK-104 — se algum campo estiver faltando para o que você
  precisa, é preferível adicionar um campo novo opcional ao payload do que
  redesenhar o evento
- Não implemente rotina de retenção/expurgo de logs antigos (isso é
  TASK-503, Fase 5)

### Entrega

Abra o trabalho como um único PR com o título `TASK-107: Audit log
persistence`, confirmando no corpo do PR que o teste de integração retroativo
(via API real de Allergy) passou.

branch: `git checkout -b feature/TASK-107-audit-log`