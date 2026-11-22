# ISSUE-002 — Padronizar a API totalmente em inglês (testes, seeders e enums)

**Status:** Corrigida
**Tipo:** débito técnico / aderência ao AGENTS.md
**Encontrada em:** 2026-11-20, durante a revisão da gestão de medicamentos

## Contexto

O AGENTS.md define que todo o código de `api/` é **somente em inglês**: valores de enum, regras e mensagens de validação, mensagens de resposta e comentários. A API é a fonte única de verdade dos dados; o frontend localiza.

Na revisão do módulo de medicamentos apareceram sobras em português. Dois enums já foram corrigidos (ver "Já resolvido"), mas o padrão se repete no restante da API.

## Sintoma

Exemplo: `api/tests/Feature/MedicationApiTest.php:57`

```php
it('index filtra por status', function () {
```

Levantamento rápido (heurística por palavras, os números são aproximados):

* ~808 declarações `it(...)`/`test(...)` em `api/tests`, a maioria com título em português ("retorna", "rejeita", "enfermeiro NÃO...", "admin de facility A...").
* 27 arquivos de teste com caracteres acentuados.
* Arquivos com mais títulos em português: `PrescriptionApiTest`, `ResidentApiTest`, `MedicationApiTest`, `NutritionalPrescriptionApiTest`, `AuditLogApiTest`, `NursingNoteApiTest`, `CaregiverIngestionHydrationApiTest`, `Nutrition/MultiTenantIsolationTest`, `KitchenProductionApiTest`, `AllergyApiTest`.
* `api/app` não tem caracteres acentuados, mas a ausência de acento não prova que está em inglês; vale uma revisão de nomes de métodos, variáveis e mensagens.
* `api/database`: seeders e migrations com texto acentuado. Parte é dado de exemplo legítimo (nomes de medicamentos, pessoas, alas), parte é código (nomes de cases, comentários). Separar os dois.

## Escopo da padronização

1. **Títulos de testes** (`it`, `test`, `describe`) em inglês.
2. **Comentários e docblocks** em `api/` em inglês.
3. **Mensagens** de validação, de erro e de resposta em inglês (conferir `FormRequest`, controllers, services, jobs).
4. **Nomes de cases de enum** em inglês. Ao conferir, listar todos os enums em `api/app/Enums` e verificar nomes e valores.
5. **Valores de enum e colunas `enum`** em inglês, incluindo migrations antigas que ainda criam colunas em português e dependem de migration posterior de conversão (por exemplo `2026_08_28_000002_convert_portuguese_enum_values_to_english`). Não reescrever migrations já aplicadas em produção; criar nova se algo restar.
6. **Dados de seeders e factories:** manter em português o que for dado de exemplo do domínio brasileiro (nomes de pessoas, medicamentos, alas). Só traduzir identificadores, comentários e valores de enum.

## Já resolvido

* `MedicationStatus`: `Ativo`/`Descontinuado` → `Active`/`Discontinued` (valores inalterados: `active`, `discontinued`).
* `HealthRecordStatus`: `Ativo`/`Resolvido`/`EmAcompanhamento` → `Active`/`Resolved`/`InMonitoring` (valores inalterados).
* Frontend: removidos os casos legados `"ativo"`/`"curado"` de `HealthRecordsSection.vue` e ajustadas as fixtures de teste.

## Abordagem sugerida

* Fazer **por módulo**, um PR/commit por área (medicamentos, prescrições, residentes, nutrição, auditoria, relatórios), para o diff continuar revisável. A regra do projeto é uma tarefa por PR.
* Renomear títulos de testes não muda comportamento, mas muda o nome nos relatórios e nos filtros. Antes de renomear, procurar usos de `--filter=` em scripts, CI e documentação (`docs/`, `AGENTS.md`).
* Para os enums, usar a busca por `Enum::Caso` em `app`, `tests`, `database` e `routes` antes de renomear (o PHP só falha em tempo de execução).
* Adicionar uma verificação automática para impedir regressão, por exemplo um teste ou script que falhe se `api/app` e `api/tests` tiverem títulos/comentários com caracteres acentuados fora de uma lista de exceções (dados de seeders).

## Critérios de aceite

* [x] Títulos de teste e comentários identificados foram traduzidos; mensagens e enums foram revisados.
* [x] Seeders e factories preservam dados de exemplo do domínio brasileiro.
* [x] Verificação automática contra regressão em `api/tests/Unit/ApiEnglishOnlyGuardTest.php`.
* [x] Suíte PHP completa (1.102 testes) e Pint passam na integração com `develop`.
* [x] Os valores de enum expostos pela API não foram alterados nesta correção.

O teste automático usa uma heurística de palavras e acentos para títulos e comentários em linhas individuais. Ele não substitui a revisão de mensagens, enums, títulos em múltiplas linhas ou comentários ao final de instruções.

## Fora do escopo

* Traduzir o frontend ou os catálogos de i18n.
* Alterar valores de enum já expostos pela API.
* Traduzir dados de exemplo dos seeders que representem o domínio brasileiro.
