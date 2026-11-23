# ISSUE-008 — Dose pode ser administrada (e baixar estoque) antes do horário agendado

**Status:** Corrigida (2026-11-22)
**Tipo:** bug de regra de negócio (API e frontend); risco clínico
**Relacionada:** ISSUE-009 (configurações do sistema), ISSUE-004 (dose atrasada sem botão)
**Encontrada em:** 2026-11-20, em teste manual da TASK-716
**Não foi introduzida pela TASK-716** (a API não tinha essa checagem; a TASK-715a só passou a baixar o estoque na administração, o que agrava o efeito).

## Sintoma

É possível confirmar a administração de uma dose de **amanhã** (ou de qualquer horário futuro). Não deveria ser possível adiantar uma dose.

Evidência no banco de desenvolvimento (agora = 2026-11-21 01:23 UTC):

| Dose | Agendada (UTC) | Administrada (UTC) | Antecedência |
|---|---|---|---|
| #4 | 11-21 17:40 | 11-21 01:07 | 16 h 32 min |
| #5 | 11-21 20:00 | 11-21 01:08 | 18 h 51 min |
| #6 | 11-21 20:10 | 11-21 01:08 | 19 h 01 min |

Os três registros ficaram `administered`, com `administered_at` anterior ao `scheduled_at`, e o estoque foi baixado (medicamentos 46 e 54).

## Causa

* **API (autoridade):** `MedicationAdministrationService::changeStatus()` valida só a transição de status (`pending`/`late` → `administered`/`cancelled`). Não compara `scheduled_at` com o instante atual. `UpdateMedicationScheduleRequest` e `MedicationSchedulePolicy` também não.
* **Frontend:** em `MedicationScheduleCard.vue` o botão de confirmar depende só de `canConfirm && sched.status === 'pending'` (lista e tabela), não do horário. A agenda deixa escolher qualquer data (`<input type="date">` e botões de dia seguinte), então doses futuras aparecem com o botão.
* `config/medications.php` só tem tolerância de **atraso** (`late_tolerance_minutes`, 30, via `.env`). Não existe tolerância de antecedência, e nenhuma delas é configurável pela interface.

## Impacto

* Registro clínico incorreto: a dose consta como administrada horas antes do prescrito e some da agenda do horário correto.
* A baixa de estoque acontece na hora errada, antes de a dose existir de fato.
* A medicação real pode ser dada de novo no horário certo, sem registro correspondente.

## Decisão do produto (2026-11-20)

A **janela de aplicação da dose** é configurável **pelo sistema**, no menu **Configurações**, e não por variável de ambiente. A mesma tela também guarda o **fuso horário padrão das unidades** (ver ISSUE-009, que cria o armazenamento e a tela de configurações).

## Regra

Uma dose `pending` ou `late` só pode ser **administrada** dentro da janela de aplicação:

* **Antecedência:** a partir de `scheduled_at − antecedência (min)`. Antes disso, a API devolve 422 e a interface não oferece a ação.
* **Atraso:** a tolerância de atraso que hoje é `late_tolerance_minutes` (padrão 30, via `.env`) passa a vir da mesma configuração. É o que faz a dose virar `late`.
* Os valores vêm das configurações do sistema; enquanto não houver valor salvo, valem os padrões de `config/medications.php` (compatibilidade com o que já roda).
* **Não** se aplica à administração PRN/SOS (`administer-prn`), que é imediata por definição.
* Cancelar uma dose futura (motivo obrigatório) continua permitido; confirmar com o usuário se deve haver restrição.
* A comparação é entre instantes (`now()` e `scheduled_at`), sem fuso.

## Correção sugerida (API primeiro, web depois)

**Dependência:** ISSUE-009 (configurações do sistema) deve existir antes, ou ser feita junto como primeira tarefa de API.

**API**
1. Ler a antecedência e a tolerância de atraso das configurações do sistema, com fallback para `config/medications.php`.
2. Em `changeStatus()`, depois de revalidar a transição sob lock e antes de gravar, recusar `administered` quando `now() < scheduled_at − antecedência`, com 422 em `status` e mensagem em inglês (por exemplo, `This dose cannot be administered before its scheduled time.`). Nenhuma baixa de estoque e nenhum evento nesse caso.
3. O `MarkOverdueMedicationSchedulesJob` passa a usar a tolerância de atraso configurada.
4. Testes: antes da janela (422, estoque e estado intactos), exatamente no limite, dentro da janela e depois do horário (inclui `late`); janela alterada nas configurações passa a valer sem reiniciar; `cancelled` e PRN não afetados; isolamento entre unidades e Policy continuam.

**Web**
5. Não exibir o botão de confirmar (ou exibi-lo desabilitado, com o motivo) para dose cuja janela ainda não abriu; precisa conhecer a antecedência configurada (devolvida pela API de configurações).
6. Traduzir a nova mensagem em `shared/errors.ts` (pt-BR e en) e tratar o 422 como as demais (mensagem traduzida e recarga da lista).

## Decisões da implementação (2026-11-22)

* **Padrão da antecedência: 30 minutos** (`config/medications.php`, `MEDICATION_EARLY_TOLERANCE_MINUTES`), simétrico à tolerância de atraso. Antes isso era 0 (nada de antecipar); o administrador ajusta em Configurações.
* **Erro 422 estruturado** (`DoseTooEarly`): mantém `message` e `errors.status` em inglês e acrescenta `code: dose_too_early`, `scheduled_at`, `administrable_at` e `early_minutes`. A tela mostra "a partir das HH:mm (N min antes do horário)" no idioma do usuário.
* **Interface:** a API envia `administrable_at` em cada dose. A tela desabilita o botão até a janela abrir, com **um único `setTimeout`** até a próxima abertura (sem polling) e releitura do relógio quando a aba volta a ficar visível. Se `administrable_at` faltar, o botão **não** trava: a API é a autoridade.
* Com o app fechado nada precisa rodar: ao abrir, a agenda carrega os dados do servidor. Aviso com o app fechado exigiria notificação push (fora do escopo).

## Dados já afetados

No banco de desenvolvimento as doses #4, #5 e #6 estão administradas antes da hora e o estoque dos medicamentos 46 e 54 foi baixado. Para reverter em desenvolvimento: voltar as doses para `pending`, limpar `administered_at` e `administered_by`, e repor o estoque. Em produção, identificar registros com `administered_at < scheduled_at` e decidir caso a caso, sem alteração automática.

## Critérios de aceite

* [x] A API recusa administrar uma dose antes da janela (422) sem alterar estado, estoque ou auditoria.
* [x] A administração dentro da janela e após o horário continua funcionando, incluindo dose `late`.
* [x] A interface não permite confirmar dose fora da janela e mostra o motivo.
* [x] Testes de API e de frontend; `docker compose exec api php artisan test`, `./vendor/bin/pint --test`, `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam.

## Fora do escopo

* Mudar a regra de atraso (`late`) ou a tolerância de atraso.
* Restringir o cancelamento ou a administração PRN.
* Criar o armazenamento e a tela de configurações (ISSUE-009).
* O tratamento de fuso horário (tarefa própria).
