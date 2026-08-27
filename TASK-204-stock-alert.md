# TASK-204

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Medication` com
`stock_quantity` e `minimum_stock_threshold` (TASK-201).

### Contexto de produto (referência visual)

O card "Alertas de Medicamento" do dashboard aprovado no design (Stitch) e o
bloco "Próximas Horas → Baixo Estoque" da tela de "Gestão de Medicamentos"
são exatamente o que esta tarefa alimenta. Hoje esses elementos existem no
frontend como dado fictício (mock) — depois desta tarefa, existe uma fonte
de dado real para substituí-los.

## Tarefa: TASK-204 — Job de fila: alerta de estoque baixo

### Objetivo

Detectar automaticamente quando o estoque de um medicamento cai abaixo do
limite mínimo configurado, e manter um registro consultável desse alerta —
sem duplicar alertas para o mesmo problema.

### Modelo de dados

**Migration `medication_stock_alerts`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| medication_id | foreignId, constrained | |
| facility_id | foreignId, constrained | denormalizado, para consulta rápida por instituição |
| triggered_at | datetime | quando o alerta foi gerado |
| resolved_at | datetime, nullable | preenchido quando o estoque volta a ficar acima do limite |
| status | enum('ativo','resolvido') default 'ativo' | |
| stock_at_trigger | decimal(10,2) | valor do estoque no momento do disparo, para histórico |
| timestamps | | |

Constraint: **não permitir mais de um alerta `ativo` simultâneo para o
mesmo `medication_id`** — se já existe um ativo, não crie outro, apenas
mantenha o existente.

### Escopo

1. Migration acima.
2. Model `MedicationStockAlert`: `$fillable`, `belongsTo(Medication::class)`,
   `belongsTo(Facility::class)`.
3. **Observer do model `Medication`** (`app/Observers/MedicationObserver.php`,
   registrado no `AppServiceProvider` ou local equivalente do Laravel 13):
   no evento `updated`, se `stock_quantity` foi alterado e o novo valor é
   `<= minimum_stock_threshold`, despachar o job abaixo. Se o novo valor
   voltou a ficar acima do limite e existe um alerta `ativo` para esse
   medicamento, marcar esse alerta como `resolvido` (`resolved_at` = agora).
4. **Job** `app/Jobs/CheckMedicationStockJob.php`, implementando
   `ShouldQueue`:
   - Recebe o `medication_id`
   - Verifica se já existe alerta `ativo` para esse medicamento (se sim, não
     faz nada — idempotência)
   - Se não existe, cria o registro em `medication_stock_alerts` com os
     dados do medicamento no momento
5. **API**:
   - `GET /api/medications/stock-alerts?status=ativo` — lista os alertas,
     escopados à facility do usuário autenticado, com filtro opcional por
     `status`. É esta rota que o dashboard vai consumir para substituir o
     card mock de "Alertas de Medicamento".
   - Reaproveitar a `MedicationPolicy` já existente (TASK-201) para
     controlar quem pode visualizar — não é necessário criar uma Policy
     nova só para isso, mas se preferir isolar em `MedicationStockAlertPolicy`
     por clareza, documente a escolha no PR.
6. Testes Pest:
   - Reduzir o estoque de um medicamento abaixo do limite mínimo dispara o
     job e cria um alerta
   - Reduzir o estoque de um medicamento **sem** cruzar o limite não cria
     alerta
   - Reduzir o estoque duas vezes seguidas, ambas abaixo do limite, não
     duplica o alerta (idempotência)
   - Aumentar o estoque de volta para acima do limite marca o alerta
     existente como `resolvido`
   - `GET /api/medications/stock-alerts` retorna apenas alertas da facility
     do usuário autenticado

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam, incluindo idempotência e
      resolução automática do alerta
- [ ] Nunca existe mais de um alerta `ativo` simultâneo para o mesmo
      medicamento
- [ ] Job implementa `ShouldQueue`

### O que NÃO fazer nesta tarefa

- Não implemente notificação por e-mail/push do alerta — apenas a
  persistência e a API de consulta (se isso for necessário depois, é uma
  tarefa própria de notificações)
- Não implemente o job de alerta de horário de medicação (TASK-205) — são
  independentes, apesar de ambos gerarem "alertas"
- Não altere o card mock do dashboard nesta tarefa — esta é uma tarefa de
  backend; conectar o frontend a este endpoint real é uma tarefa separada

### Entrega

Abra o trabalho como um único PR com o título `TASK-204: Low stock alert
job`, confirmando no corpo do PR que o teste de idempotência e o de
resolução automática passaram.

---

use: `git checkout -b feature/TASK-204-stock-alert`