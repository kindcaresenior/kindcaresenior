# TASK-723a — Registro de peso (API): tabela, registro e consulta

**Status:** Concluída\
**Branch:** `feature/TASK-723a-weight-api`\
**Referências:** [TASK-720 — Sinais vitais na API](TASK-720-vital-signs-api.md) (padrão de `latest` e auditoria).\
**Continuação:** [TASK-723b](../TASK-723b-weight-invalidation-api.md) (marcação de erro), [TASK-723c](../TASK-723c-weight-web.md) (tela).

## Objetivo

Registrar peso, altura e IMC do residente como um **histórico imutável**: cada pesagem é um registro novo, que nunca é editado nem excluído. Esta task cria a tabela, o registro e a consulta. A marcação de erro fica na TASK-723b.

## Tabela `anthropometric_measurements`

| Campo | Tipo | Regra |
|---|---|---|
| `id` | id | |
| `resident_id` | FK `residents`, **`restrictOnDelete`** | A unidade vem do residente. Ver "Retenção" |
| `recorded_by` | FK `users`, `restrictOnDelete` | Usuário autenticado |
| `measured_at` | datetime (UTC) | Quando a pessoa foi pesada. Não aceita data futura (tolerância de 5 minutos) |
| `weight_kg` | decimal(4,1) | 20,0 a 250,0 |
| `height_cm` | decimal(4,1) | 100,0 a 220,0 |
| `bmi` | decimal(4,1) | **Calculado pela API**: `weight_kg / (height_cm / 100)²`, arredondado em 1 casa. Ignorar qualquer valor enviado |
| `is_estimated` | boolean, padrão `false` | `true` quando o peso não foi medido em balança |
| `notes` | string(255), opcional | Ex.: "pesada com roupa" |
| `status` | string, padrão `valid` | Enum `AnthropometricStatus`: `valid`, `entered_in_error`. Nesta task todo registro nasce `valid` |
| `invalidated_at`, `invalidated_by`, `invalidation_reason` | nulos | Criados agora e preenchidos só pela TASK-723b |
| `replaces_id` | FK da própria tabela, `restrictOnDelete`, nulo | Preenchido só pela correção da TASK-723b |
| `created_at`, `updated_at` | | |

- Índice `(resident_id, status, measured_at)`.
- **Sem `softDeletes`.**

## Imutabilidade e retenção

- Sem rotas de edição ou exclusão.
- **Única transição permitida:** `valid` → `entered_in_error`, preenchendo juntos `status`, `invalidated_at`, `invalidated_by` e `invalidation_reason` (e `updated_at`). No model (evento `updating`), lançar exceção para:
  - qualquer alteração de outro campo;
  - qualquer alteração num registro já `entered_in_error`;
  - mudança de `status` para outro valor que não `entered_in_error`;
  - `delete()`.
  Assim a regra vale também fora da API (seeder, tinker).
- **Retenção:** as pesagens são parte do prontuário e não somem com o residente. O residente já usa exclusão lógica, que não afeta as pesagens. A chave `restrictOnDelete` impede a exclusão física de um residente que tenha pesagens; o `forceDelete` passa a falhar nesse caso, e isso é intencional.
- Testes diretos no model para cada bloqueio e para a transição permitida.

## Último registro

- "Atual" = **entre os registros `valid`**, o de maior `measured_at`; o `id` desempata. **Não** usar `created_at` nem `id` sozinho: uma pesagem lançada depois com data antiga não pode virar a atual.
- O filtro `valid` precisa estar **dentro** da seleção do máximo, e não aplicado depois. Senão, quando a pesagem mais recente está marcada, o resultado vem vazio em vez do válido anterior. No Laravel: `hasOne(...)->ofMany(['measured_at' => 'max', 'id' => 'max'], fn ($query) => $query->where('status', 'valid'))`.
- Relação `Resident::latestAnthropometricMeasurement()` com essa definição. O `latest` e o `previous` do endpoint usam a mesma ordem.
- Sem tratamento de concorrência (MVP).

## Endpoints

| Método e rota | Função |
|---|---|
| `GET /api/residents/{resident}/anthropometric-measurements?from&to` | Histórico paginado (15), `measured_at DESC, id DESC`. Nesta task devolve só `valid` |
| `GET /api/residents/{resident}/anthropometric-measurements/latest` | `{ data: { current, previous, change }, meta: { timezone } }`, ou `{ data: null, meta: { timezone } }` sem registro |
| `POST /api/residents/{resident}/anthropometric-measurements` | Novo registro. Corpo: `measured_at`, `weight_kg`, `height_cm`, `is_estimated`, `notes` |

- `previous` é o registro `valid` imediatamente anterior ao `current`. `change` traz `weight_kg` (diferença com sinal) e `percent` (1 casa), ou `null` sem `previous`.
- **Fuso:** a listagem e o `latest` devolvem `meta.timezone` (`SystemSettingsService::timezone()`), **inclusive sem registros**, para a tela formatar as datas e montar o "agora" do formulário. A tela não pode depender de `/settings`, que é restrito ao admin.
- No `POST`, `measured_at` sem offset é interpretado no fuso do sistema. Com offset explícito, a API preserva o instante informado. Ambos são armazenados em UTC. Peso e altura aceitam até uma casa decimal.
- Resource `AnthropometricMeasurementResource`: `id`, `measured_at` (ISO 8601), `weight_kg`, `height_cm`, `bmi`, `is_estimated`, `notes`, `status`, `recorded_by` (`id`, `name`, autor com `withTrashed()`), `created_at`.
- Datas de filtro `from`/`to` em `YYYY-MM-DD` no fuso do sistema (`SystemSettingsService::timezone()`), limite final exclusivo, como na TASK-722a.
- Mensagens de validação em inglês.

## Autorização e auditoria

- `AnthropometricMeasurementPolicy` estendendo `BasePolicy`:
  - `viewAny`/`view`: `admin`, `nurse`, `caregiver` (como `HealthRecordPolicy::READ_ROLES`);
  - `create`: `admin`, `nurse`, `caregiver`. `head_nurse` entra por `nurse`. `doctor` fica fora por enquanto.
- Sempre conferir `resident.facility_id === user.facility_id` **fora da policy** também, por exemplo no `authorize()` do FormRequest ou com `abort_unless`, como o `EmergencyContactController`. O `Gate::before` libera qualquer `admin` sem olhar a unidade, então a policy sozinha não isola o admin de outra unidade. Residente de outra unidade → 404.
- `RecordModified` (`create`) na criação e `RecordAccessed` (`view`) na listagem e no `latest`, com o `residentId`. Usar o listener existente.
- Sem restrição pelo status do residente, como nas evoluções.

## Testes (Pest)

- Criação: IMC calculado e valor enviado ignorado; `is_estimated`; faixas de peso e altura; data futura recusada.
- Último registro: registro lançado depois com `measured_at` antigo não vira o atual; empate de `measured_at` resolvido pelo `id`; `previous` e `change`; **a pesagem mais recente marcada como erro** (inserida direto no banco nesta task) faz o `latest` devolver a válida anterior.
- `meta.timezone` presente com e sem registros.
- Imutabilidade no model (update de outro campo e delete lançam exceção).
- Autorização: 401; 403 para `nutritionist`, `kitchen`, `familiar`, `doctor` e usuário sem unidade; 201/200 para `admin`, `nurse`, `head_nurse` e `caregiver`.
- Isolamento: residente de outra unidade em todos os endpoints, **inclusive para um `admin` de outra unidade**.
- Retenção: `forceDelete` de residente com pesagens falha; a exclusão lógica mantém as pesagens.
- Auditoria com `Event::fake()` + `assertDispatched`.

## Critérios de aceite

- [x] Tabela, model imutável, policy, requests, resource e os três endpoints criados.
- [x] O "atual" segue `measured_at` e ignora a ordem de cadastro.
- [x] O IMC sempre vem da API.
- [x] Testes de autorização, isolamento e auditoria passando.
- [x] `php artisan test` e `pint --test` passam.

## Fora do escopo

- Marcação de erro e correção (TASK-723b).
- Telas (TASK-723c e TASK-723d).
- Alertas de perda de peso.
