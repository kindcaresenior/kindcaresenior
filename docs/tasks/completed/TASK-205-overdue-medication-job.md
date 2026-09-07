# TASK-205

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `MedicationSchedule`
existe com `status` (`pendente`, `administrado`, `atrasado`, `cancelado`) e
`scheduled_at` (TASK-203) — a TASK-203 deixou explicitamente um `// TODO`
apontando que a transição automática para `atrasado` seria feita aqui.

### Contexto de produto (referência visual)

No design aprovado da tela "Gestão de Medicamentos" (Stitch), a linha de
"Losartana 50mg" às 08:00 aparece com o badge "Atrasado" em vermelho, e o
card de resumo "Atrasados: 2" no topo da tela — é exatamente esse estado que
esta tarefa passa a manter atualizado automaticamente, sem precisar de ação
manual de ninguém.

## Tarefa: TASK-205 — Job de fila: alerta de horário de medicação

### Objetivo

Atualizar automaticamente, em intervalos regulares, o status de
`MedicationSchedule` de `pendente` para `atrasado` quando o horário previsto
já passou além de uma tolerância, e notificar a equipe responsável.

### Escopo

1. **Tolerância configurável**: definir uma constante/config
   (`config/medications.php`, chave `late_tolerance_minutes`, padrão `30`)
   — um horário só vira `atrasado` se já passou `scheduled_at +
   late_tolerance_minutes` e ainda está `pendente`. Não hardcode o valor
   `30` espalhado pelo código, centralize no arquivo de config.
2. **Job** `app/Jobs/MarkOverdueMedicationSchedulesJob.php`, implementando
   `ShouldQueue`:
   - Busca todos os `MedicationSchedule` com `status = 'pendente'` e
     `scheduled_at <= now() - tolerância`
   - Atualiza cada um para `status = 'atrasado'`
   - Dispara um evento `App\Events\MedicationScheduleOverdue` (novo evento,
     específico deste domínio — não reutilize `RecordModified`, que é para
     dado clínico de residente; este é um evento operacional) para cada
     ocorrência marcada, com o payload mínimo necessário (`medicationScheduleId`,
     `residentId`, `facilityId`) para uma futura tarefa de notificação
     (e-mail/push) escutar, sem que você precise implementar o listener
     dessa notificação agora
   - Processar em lote (não instanciar um Job por registro individual — um
     único job varre todos os registros vencidos de uma vez, para não
     sobrecarregar a fila desnecessariamente)
3. **Agendamento**: registrar o job para rodar a cada 5 minutos, usando a
   sintaxe de agendamento do Laravel 13 (mesma forma usada na TASK-203 para
   o comando de geração diária — reaproveite o mesmo padrão/local de
   configuração).
4. **API**: nenhum endpoint novo é necessário nesta tarefa — o `GET
   /api/medication-schedules` da TASK-203 já reflete o novo status
   automaticamente, já que é uma consulta simples ao mesmo campo.
5. Testes Pest:
   - Um `MedicationSchedule` `pendente` com `scheduled_at` no passado além
     da tolerância é marcado como `atrasado` ao rodar o job
   - Um `MedicationSchedule` `pendente` com `scheduled_at` no passado, mas
     **dentro** da tolerância, permanece `pendente`
   - Um `MedicationSchedule` já `administrado` ou `cancelado` nunca é
     alterado pelo job, mesmo com `scheduled_at` no passado
   - O evento `MedicationScheduleOverdue` é disparado uma vez para cada
     ocorrência marcada como atrasada (`Event::fake()` +
     `assertDispatchedTimes` ou equivalente)
   - Rodar o job duas vezes seguidas não dispara o evento de novo para
     ocorrências que já viraram `atrasado` na primeira execução

### Critérios de aceite

- [x] `php artisan test` — todos os testes passam
- [x] Tolerância vem de `config/medications.php`, não hardcoded no job
- [x] Job processa em lote, não um job por registro
- [x] `MedicationScheduleOverdue` não é disparado repetidamente para o
      mesmo registro em execuções subsequentes do job

### O que NÃO fazer nesta tarefa

- Não implemente o listener/notificação real (e-mail, push) que vai reagir
  ao evento `MedicationScheduleOverdue` — apenas dispare o evento, o
  consumo dele é uma tarefa futura de notificações
- Não implemente o alerta de estoque baixo (TASK-204) — são jobs
  independentes
- Não crie tela Vue

### Entrega

Abra o trabalho como um único PR com o título `TASK-205: Overdue medication
alert job`, confirmando no corpo do PR o valor de tolerância padrão usado e
a frequência de execução configurada.

---

use: `git checkout -b feature/TASK-205-overdue-medication-job`