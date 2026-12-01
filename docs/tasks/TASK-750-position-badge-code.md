# TASK-750 — Cor do selo do cargo escolhida pelo nome

**Status:** Planejada — aguardando decisão.\
**Branch:** `fix/TASK-750-position-badge`\
**Depende de:** nada.\
**Origem:** relatório da [TASK-744](completed/TASK-744-hardcoded-text-audit.md), seção 3.3, e exceção da varredura de script ([TASK-746](completed/TASK-746-script-text-scan-rules.md)).\
**Referências:** `web/src/modules/funcionarios/domain.ts` (`employeePositionBadgeClass`), `web/src/modules/funcionarios/views/EmployeeListView.vue`, `web/src/modules/funcionarios/views/EmployeeDetailView.vue`, `web/src/style.css`, `api/database/seeders/EmployeePositionSeeder.php`, `api/app/Http/Requests/StoreEmployeePositionRequest.php`, `api/app/Http/Requests/UpdateEmployeePositionRequest.php`, `api/app/Http/Resources/EmployeePositionResource.php`, `api/app/Http/Resources/EmployeeResource.php`, `api/app/Http/Resources/StaffMemberResource.php`.

## Contexto

Na lista e no detalhe de funcionários, o cargo aparece num selo colorido. A cor vem de `employeePositionBadgeClass(position.name)`, que compara o **nome** do cargo, texto livre, com quatro nomes em português:

| Nome comparado | Cor |
|---|---|
| `enfermeiro`, `enfermeiro chefe` | verde (`badge-success`) |
| `cuidador`, `cuidador sênior` | amarelo (`badge-warning`) |
| Outros | cinza (`badge-muted`) |

### O que existe

- O cargo (`employee_positions`) tem só `name`, `description` e `status`. Não há código estável.
- O seed cria **Cuidador, Enfermeiro, Médico, Fisioterapeuta, Nutricionista e Psicólogo**. "Enfermeiro chefe" e "cuidador sênior", comparados no front, **não existem no seed**, e Médico, Fisioterapeuta, Nutricionista e Psicólogo ficam todos cinza.
- **Não há tela para cadastrar cargo.** Os cargos vêm do seed e da API (`POST/PUT /employee-positions`).

### Problemas

1. Renomear um cargo ("Enfermeiro(a)", "Técnico de enfermagem") faz o selo perder a cor.
2. A regra depende do português do dado. A varredura da TASK-746 mantém `"enfermeiro chefe"` e `"cuidador sênior"` como exceção até esta decisão.
3. Quatro dos seis cargos do seed não têm cor própria.

## Opções

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter** | Nada muda; a exceção vira permanente | Nenhum trabalho | Quebra ao renomear; quatro cargos sem cor |
| **B. Código do cargo na API (recomendada)** | Coluna nova `code`, opcional e não única, em `employee_positions`. Valores: `nurse`, `caregiver`, `doctor`, `physiotherapist`, `nutritionist` e `psychologist`. O recurso do cargo devolve `code`, e o front mapeia **código → cor** em `domain.ts`. Uma migração preenche o código dos cargos existentes pelo nome do seed. As requests de cargo aceitam `code` | A cor independe do nome e do idioma; o código permite agrupar cargos por área | Migração com preenchimento; lista de códigos a manter; cargos sem código ficam cinza |
| **C. Cor guardada no cargo** | Coluna `badge_tone` (`success`, `warning`, `info`, `muted`) escolhida por quem cadastra o cargo | Flexível, sem lista de áreas | Sem tela de cadastro de cargo, a cor só muda pela API; mistura apresentação com dado |

## Decisão

**Pendente.** Recomendação: **B**. Se adotada, usar `nurse` verde (`badge-success`), `caregiver` amarelo (`badge-warning`) e os demais códigos, inclusive `doctor`, cinza (`badge-muted`). Não há `badge-info` no design system atual.

## Escopo (se a decisão for B)

### API

- **Migração:**
  - cria `employee_positions.code`, `nullable` e sem índice único, com os valores do enum `EmployeePositionCode`, em inglês, como pede o `AGENTS.md`. Mais de um cargo pode compartilhar um código, por exemplo, Enfermeiro e Técnico de enfermagem com `nurse`;
  - percorre os cargos existentes em PHP e normaliza os nomes com `Str::ascii` e minúsculas antes de comparar, sem depender da collation do banco. Preenche os seis nomes do seed (Cuidador → `caregiver`, Enfermeiro → `nurse`, Médico → `doctor`, Fisioterapeuta → `physiotherapist`, Nutricionista → `nutritionist`, Psicólogo → `psychologist`);
  - os demais ficam `null`, que representa ausência de classificação; não há valor `other` no enum.
- `EmployeePositionSeeder`: grava o `code` de cada cargo.
- `StoreEmployeePositionRequest` e `UpdateEmployeePositionRequest`: `code` opcional, dentro do enum.
- `EmployeePositionResource` devolve `code`; `EmployeeResource` também o inclui no objeto `position`, que é montado separadamente.
- `StaffMemberResource` continua devolvendo apenas o nome do cargo em `employee.position`; esse contrato não alimenta os selos desta task.

### Web

- `Employee.position` ganha `code`.
- `employeePositionBadgeClass(code)` mapeia código → classe; sem código, cinza.
- Lista e detalhe passam o `code` em vez do `name`.
- `literal-scan.test.ts`: remover a exceção de `funcionarios/domain.ts`.

## Testes

- **Pest:**
  - a migração preenche os seis cargos do seed, inclusive variantes de acento e maiúsculas, e deixa um nome desconhecido como `null`;
  - criar e editar cargo com `code` válido funciona, e com `code` inválido dá 422;
  - dois cargos podem compartilhar `code`; o recurso do cargo e o funcionário devolvem o código.
- **Vitest:**
  - cada código ganha a cor definida, e cargo sem código fica cinza;
  - a lista e o detalhe usam o código, e renomear o cargo não muda a cor.
- Varredura de script verde sem a exceção de cargos.

## Critérios de aceite

- [ ] A cor do selo vem do código do cargo, não do nome.
- [ ] Os seis cargos do seed têm código depois da migração.
- [ ] A exceção de `funcionarios/domain.ts` saiu da varredura.

## Fora do escopo

- Tela de cadastro de cargo.
- Alterar o contrato de cargo de `StaffMemberResource`.
- Ligar o cargo ao papel de acesso (fora do escopo desde a TASK-738).
