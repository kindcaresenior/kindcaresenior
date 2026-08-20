# TASK-101: Model + Migration `Resident`

## Depende de
Fase 0 completa (projeto Laravel rodando, auth funcionando)

## Objetivo
Criar a entidade central do sistema: o residente da casa de repouso.

## Campos (migration `residents`)
| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| facility_id | foreignId | vínculo com a instituição (TASK-005) |
| name | string | |
| birth_date | date | |
| cpf | string, unique, nullable | nem todo residente tem CPF cadastrado ainda |
| admission_date | date | |
| discharge_date | date, nullable | |
| room | string, nullable | |
| status | enum('active','discharged') default 'active' | |
| emergency_contact_name | string, nullable | |
| emergency_contact_phone | string, nullable | |
| timestamps | | |
| softDeletes | | nunca apagar residente de verdade |

## Escopo
- Migration acima
- Model `Resident` com `$fillable`, casts (`birth_date` => date, etc.), `SoftDeletes`
- Factory `ResidentFactory` gerando dados plausíveis (usar Faker pt_BR se disponível)
- Testes Pest: criação válida, CPF duplicado é rejeitado no banco (constraint),
  soft delete funciona (registro não aparece em `Resident::all()` mas continua no banco)

## Critérios de aceite
- `php artisan migrate` roda sem erro
- Testes Pest cobrindo os pontos acima passam
- Nenhuma rota/controller criada nesta tarefa

## Não fazer
- Não criar controller, rotas ou tela Vue (TASK-102, TASK-103)
- Não criar relacionamento com Allergy/HealthRecord ainda (TASK-104, TASK-105)
