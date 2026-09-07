# Prompt para agente de IA — Situação assistencial (`care_status`) do Resident

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra
para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software
open-source de gestão para casas de repouso (ILPIs). Stack: PHP 8.3 +
Laravel 13, em `api/`, MySQL, Pest.

Pressupostos já resolvidos (não refaça, não questione): `Resident` já
existe com `status` (enum `ResidentStatus`: `active`, `discharged`) — esse
campo representa o **vínculo** do residente com a instituição e **não deve
ser alterado nesta tarefa**.

### Contexto de produto

`status` (vínculo: ativo/desligado) e a **situação assistencial** do
residente são conceitos diferentes e não devem ser misturados no mesmo
campo. Um residente pode estar `active` (vínculo) e, ao mesmo tempo, ter uma
situação assistencial que varia com o tempo — de "estável" até "cuidados
especiais" — sem que isso afete o vínculo dele com a instituição.

## Tarefa: Adicionar `care_status` ao `Resident`

### Objetivo

Modelar a situação assistencial como um campo separado do vínculo,
seguindo a taxonomia de MVP definida:
- `stable` (estável) — sem alteração recente, sem atenção adicional
- `under_observation` (em observação) — alteração temporária que exige
  acompanhamento mais próximo
- `special_care` (cuidados especiais) — necessita de cuidado/acompanhamento
  diferenciado

### Modelo de dados

**Migration** (nova, `add_care_status_to_residents_table`):

| campo | tipo | observação |
|---|---|---|
| care_status | enum('stable', 'under_observation', 'special_care') | not null, default `'stable'` |

### Escopo

1. Migration adicionando a coluna acima na tabela `residents`.
2. Criar `app/Enums/ResidentCareStatus.php`, seguindo exatamente o mesmo
   padrão dos enums já existentes no projeto (ex.: `ResidentStatus`,
   `MedicationScheduleStatus`) — `enum ResidentCareStatus: string` com casos
   `Stable`, `UnderObservation`, `SpecialCare` e o método estático
   `values(): array` já usado nos outros enums do projeto.
3. Atualizar o model `Resident`:
   - Adicionar `care_status` ao `$fillable`
   - Adicionar o cast `'care_status' => ResidentCareStatus::class` junto
     aos outros casts existentes
4. Atualizar `StoreResidentRequest`/`UpdateResidentRequest`: adicionar
   `'care_status' => ['sometimes', 'in:'.implode(',', ResidentCareStatus::values())]`,
   seguindo o mesmo padrão já usado para o campo `status` nesses mesmos
   arquivos.
5. Atualizar `ResidentResource`: incluir `'care_status' =>
   $this->care_status?->value` no array retornado.
6. Atualizar `ResidentFactory`: adicionar `'care_status' =>
   fake()->randomElement(ResidentCareStatus::values())` (ou fixar em
   `'stable'` como padrão do factory — escolha e documente no PR; se
   escolher aleatório, garanta que os testes que dependem de um valor
   específico setem isso explicitamente, não confiem no padrão do
   factory).
7. **Não crie nenhuma Policy nova** — a permissão para alterar
   `care_status` segue exatamente a mesma regra já existente para editar
   um `Resident` (`admin`/`nurse` podem, `caregiver` só visualiza,
   isolamento por facility) — não precisa de lógica adicional na
   `ResidentPolicy`.

### Testes Pest

- Criar um residente sem informar `care_status` explicitamente recebe o
  padrão `stable`
- Criar/atualizar um residente com `care_status: 'under_observation'` ou
  `'special_care'` persiste corretamente
- Valor inválido de `care_status` (ex.: `'sick'`) retorna 422
- `ResidentResource` retorna `care_status` no JSON de resposta
- A matriz de permissão para atualizar `care_status` é idêntica à já
  existente para atualizar outros campos do `Resident` (não precisa
  reescrever a matriz inteira — um teste confirmando que `admin`/`nurse`
  conseguem mudar e `caregiver` não consegue já é suficiente, já que a
  Policy não mudou)

### Critérios de aceite

- [x] `php artisan test` — todos os testes passam
- [x] `care_status` nunca aceita valor fora do enum
- [x] Nenhuma mudança foi feita no campo `status` (vínculo) existente
- [x] Nenhuma Policy nova foi criada

### O que NÃO fazer nesta tarefa

- Não altere o campo `status` (vínculo) existente
- Não implemente o campo de "motivo/condição" (ex.: risco de queda,
  oxigenoterapia) mencionado na discussão de produto — isso fica de fora
  do MVP, é histórico/prontuário (`HealthRecord`), não um campo estruturado
  novo
- Não crie tela Vue — esta tarefa é 100% backend

### Entrega

Abra o trabalho como um único PR com o título `Add care_status (assistance
status) to Resident`.

---

use a branch: `git checkout -b feature/TASK-403-resident-care-status`