# TASK-727a — Prescrição Dietética: vigência no POST

**Status:** Concluída\
**Branch:** `feature/TASK-727a-prescription-start-date`\
**Referências:** [TASK-726c](TASK-726c-prescription-close.md) (regra de `valid_until` no `PUT`), `StoreNutritionalPrescriptionRequest`, `PrescriptionService::createPrescription`, `SystemSettingsService::timezone()`, `SystemSettingsController`, `PrescriptionCreateView.vue`, `PrescriptionTargetsStep.vue`, `usePrescriptionDraft.ts`, `web/e2e/nutrition-flow.spec.ts`.

## Objetivo

Fechar três falhas de vigência no `POST /api/nutritional-prescriptions`:

1. **Início futuro entra em uso no ato.** O wizard aceita `valid_from` futuro, o POST encerra a ativa anterior na hora e a cozinha, o cuidador e a Visão Clínica escolhem a prescrição só por `is_active`. Uma dieta cadastrada hoje para começar amanhã já entra na produção de hoje, e a dieta que ainda vale hoje some.
2. **A anterior pode terminar antes de começar.** `createPrescription` encerra a ativa com `valid_until = now()`, sem a regra que a TASK-726c aplicou ao `PUT`. Se a anterior tem início futuro (dados já gravados), o histórico mostra o fim antes do início.
3. **O POST ainda aceita `is_active` e `valid_until` do cliente.** As regras têm `'is_active' => sometimes|boolean` e `valid_until`, e o `array_merge` do serviço deixa esses valores sobrescreverem os padrões. Um POST com `is_active: false` encerra a ativa e cria uma inativa (residente fica sem prescrição); um `valid_until` no passado cria uma "ativa" já vencida. O frontend não envia esses campos, mas a API permite.

## Decisão do MVP

Agendar uma prescrição para o futuro fica fora do escopo. Em vez de mudar o significado de "ativa" em todas as consultas (cozinha, cuidador, Visão Clínica, dashboard, relatórios), o POST passa a **recusar início futuro**. Assim, para as prescrições criadas a partir desta tarefa, `is_active` significa "em vigor hoje".

## Dia de referência

O fuso é **global do sistema** (configuração `default_timezone`, lida por `SystemSettingsService::timezone()`, a mesma do dashboard), não por unidade. "Hoje" é a data atual nesse fuso, calculada **no servidor**.

O navegador não pode calcular esse dia sozinho: `todayIso()` usa o fuso do navegador, e o `GET /api/settings`, que traz o fuso, é só de `admin`. Se o navegador estiver no dia 26 e o sistema já no 27 (ou o contrário), o wizard bloquearia uma data que a API aceita ou proporia uma que a API recusa.

- **Endpoint novo:** `GET /api/system/today`, para qualquer usuário autenticado, responde `{ data: { date: "YYYY-MM-DD", timezone: "<fuso>" } }`. Não expõe outras configurações e não precisa de auditoria (não é dado clínico). Teste de acesso: autenticado lê, anônimo recebe 401.
- **Uma só fonte no wizard:** a página de criação (`PrescriptionCreateView`) carrega o dia junto com o residente e a ativa (o mesmo `Promise.all`; se falhar, é erro de carga com "Tentar novamente"). Esse valor é usado para:
  - o `valid_from` inicial da criação em branco e da nova versão (TASK-726b): `emptyForm` e `draftFromPrescription` recebem a data de referência em vez de chamar `todayIso()`;
  - o `max` do campo "Vigente desde";
  - a validação da etapa 1.
- O dia vale para a sessão da página: é o dia carregado na abertura. Se a página ficar aberta além da meia-noite, o `max` e a validação continuam no dia carregado (a pessoa ainda pode salvar com esse dia, que a API aceita por ser passado), e a API continua sendo a autoridade (ver mapeamento da mensagem abaixo). Não recarregar o dia periodicamente; para usar o novo dia, recarregar a página.
- Remover `todayIso()` do rascunho se nada mais usar.

## Contrato do POST

- **`valid_from`:** `required|date_format:Y-m-d`. Recusar horário (`2026-11-26T23:00:00`, `2026-11-26 23:00`), datas inexistentes (`2026-02-30`) e outros formatos (`26/11/2026`). Não pode ser posterior ao dia de referência. Datas passadas continuam aceitas (registro de prescrição em papel). Mensagem em inglês, por exemplo `The valid from date cannot be in the future.`
- **Gravação de `valid_from`:** a data às 00:00 **UTC**, sem horário vindo do cliente, como hoje (`YYYY-MM-DD 00:00:00`, que o frontend já lê com `slice(0, 10)`). O valor representa só uma **data**: quem compara `valid_from` com um instante (por exemplo a TASK-727d) deve comparar a data, no fuso do sistema, e não o instante.
- **`is_active` e `valid_until`:** passam a `missing` (recusar a chave presente, inclusive com `null`), como no `PUT`. Toda prescrição criada pelo POST nasce ativa e sem fim.
- **Serviço:** montar o registro com lista explícita (`resident_id`, `diet_type`, `route`, `thickening_level`, metas, `valid_from`, `notes`), sem `array_merge` com o payload inteiro. `facility_id`, `dietitian_id` e `is_active` vêm sempre do servidor.
- **Encerramento da anterior:** um método único do serviço, usado pelo POST e pelo `PUT`, para as duas regras não divergirem. Como `valid_from` é uma **data** (00:00 UTC), "já começou" se decide por **data**, nunca comparando `valid_from` com `now()` como instante:
  - já começou (data de `valid_from` `<=` hoje no fuso do sistema): `valid_until = now()`;
  - ainda não começou (data de `valid_from` posterior a hoje no fuso do sistema): `valid_until` = **primeiro instante da data de `valid_from` no fuso do sistema**, convertido para UTC (vigência de duração zero). Gravar `valid_from` (00:00 UTC) como fim estaria errado em fusos à frente de UTC: em `Asia/Tokyo`, uma dieta do dia 27 encerrada no dia 26 terminaria às 09h locais do dia 27, e a regra da TASK-727d aceitaria uma ingestão às 02h desse dia para uma dieta que nunca entrou em vigor.
  - A regra atual da TASK-726c (`valid_from->gt(now())`) erra em fusos à frente de UTC: em `Asia/Tokyo`, uma dieta que começa no dia 27 já vale à 01h local do dia 27, mas a meia-noite UTC só chega às 09h locais, e o encerramento gravaria `valid_until = valid_from` (09h locais) em vez do instante real. Isso também faria a TASK-727d aceitar ingestões ligadas à dieta depois do encerramento.

## Frontend

- `PrescriptionTargetsStep`: `max` do campo de data igual ao dia de referência.
- `usePrescriptionDraft`: a validação da etapa 1 recusa data posterior ao dia de referência com a chave nova `nutrition.clinical.wizard.errors.futureDate` ("A vigência não pode começar no futuro.").
- Mapear a mensagem nova da API em `shared/errors.ts` e nos catálogos `errors.ts` (pt-BR e en), para o caso de a página ter ficado aberta além da meia-noite.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Prescrições futuras já gravadas (legado)

Esta tarefa não migra nem encerra prescrições com início futuro que já existem. Cozinha e cuidador continuam consultando `is_active`, então essas prescrições ainda podem aparecer antes do início.

- No PR, registrar a consulta usada e quantas existem no banco local (`is_active = true` e `valid_from` posterior a hoje no fuso do sistema).
- Se houver alguma em uso real, abrir uma tarefa separada para tratá-las. Não faz parte dos critérios de aceite desta.

## E2E (`nutrition-flow.spec.ts`)

- A preparação cria a prescrição anterior com `is_active: true`: remover a chave, que o contrato novo recusa.
- `today()` usa `toISOString()`, ou seja, o dia em UTC. Trocar pelo dia de referência da API (`GET /api/system/today` com o `adminApi` já usado na preparação), tanto no `valid_from` da preparação quanto no valor digitado no wizard.

## Testes

### Pest

- Sistema em `America/Sao_Paulo`, `Carbon::setTestNow` em 27/11 01:30 UTC (26/11 22:30 no fuso): `GET /api/system/today` responde `2026-11-26`; o POST aceita `valid_from = 2026-11-26` e recusa `2026-11-27`.
- `valid_from` amanhã responde 422 e **não** encerra a ativa anterior. Hoje e no passado respondem 201.
- `valid_from` com horário (`2026-11-26T23:00:00`, `2026-11-26 23:00`), data inexistente (`2026-02-30`) e outro formato (`26/11/2026`): 422.
- `valid_from` aceito é gravado à meia-noite da data enviada.
- `is_active` (`true`, `false`, `null`) e `valid_until` (valor e `null`): 422, sem criar prescrição nem encerrar a ativa.
- Anterior com `valid_from` futuro (criada pela factory): o POST grava `valid_until` no primeiro instante da data de início no fuso do sistema. Anterior já em vigor: `valid_until = now()`.
- **Fuso atrás de UTC:** sistema em `America/Sao_Paulo`, `Carbon::setTestNow` em 27/11 01:30 UTC (26/11 22:30 local), prescrição com `valid_from = 2026-11-27`: ainda não começou, encerrar (POST e `PUT`) grava `valid_until = 2026-11-27 03:00 UTC`.
- **Fuso à frente de UTC, antes do início:** sistema em `Asia/Tokyo`, `Carbon::setTestNow` em 26/11 10:00 UTC (26/11 19:00 local), prescrição com `valid_from = 2026-11-27`: encerrar (POST e `PUT`) grava `valid_until = 2026-11-26 15:00 UTC` (00:00 local do dia 27).
- **Fuso à frente de UTC:** sistema em `Asia/Tokyo`, `Carbon::setTestNow` em 26/11 16:00 UTC (27/11 01:00 local), prescrição com `valid_from = 2026-11-27`: já começou, encerrar (POST e `PUT`) grava `valid_until = now()`.
- O `PUT` de encerramento continua passando (mesmo método de cálculo). Ajustar, se preciso, o teste da TASK-726c de início futuro para fixar o fuso e o relógio.
- `GET /api/system/today`: qualquer papel autenticado lê; anônimo recebe 401.
- Isolamento entre unidades e auditoria (`RecordModified` com `create`) continuam cobertos. Listar no PR os testes atuais que enviavam `is_active`, `valid_until` ou `valid_from` com horário no POST e foram ajustados.

### Vitest

- A página de criação usa a data da API como `valid_from` inicial e como `max`, mesmo com o relógio do navegador (`vi.setSystemTime`) em outro dia, nos dois sentidos.
- Etapa 1 com data posterior ao dia de referência mostra o erro e não avança; o próprio dia de referência avança.
- A nova versão (TASK-726b) começa com o dia de referência.
- Falha ao buscar o dia de referência mostra o erro de carga com "Tentar novamente".
- O payload continua sem `is_active` e `valid_until`.

### Comandos

`docker compose exec api php artisan test`, `docker compose exec api ./vendor/bin/pint --test`, e em `web/` `npm run test`, `npm run lint`, `npm run build` e `npm run test:e2e` (depois de `migrate:fresh --seed`, que apaga o banco local: confirmar antes).

## Critérios de aceite

- [x] Nenhuma prescrição **criada a partir desta tarefa** começa no futuro, nem com horário; a cozinha e o cuidador nunca recebem uma dieta nova que ainda não vale.
- [x] O wizard e a API usam o mesmo dia de referência, o carregado na abertura da página: nesse dia, nenhuma data aceita pela API é bloqueada no wizard, e o valor inicial nunca é recusado pela API. Depois da meia-noite com a página aberta, o dia carregado continua aceito; o dia novo exige recarregar a página.
- [x] A prescrição encerrada nunca tem fim antes do primeiro instante do seu dia de início no fuso do sistema, e uma prescrição encerrada antes de começar não cobre nenhum instante do dia de início.
- [x] O POST não aceita `is_active` nem `valid_until` do cliente.
- [x] POST e `PUT` usam o mesmo cálculo de encerramento, que decide "já começou" pela data no fuso do sistema, inclusive em fusos à frente de UTC.
- [ ] Testes, Pint, lint, build e E2E passam. *(Testes, Pint, lint e build passaram; o E2E está pendente porque exige `migrate:fresh --seed`, que apaga o banco local.)*

## Fora do escopo

- Agendar prescrições futuras (exigiria redefinir "ativa" em todas as consultas).
- Migrar ou corrigir prescrições futuras já gravadas (tarefa separada, se o levantamento do PR encontrar alguma).
- Fuso por unidade.
- Exibir `valid_until` (instante) no fuso do sistema na página da prescrição: hoje a tela mostra a data UTC (`slice(0, 10)`), o que pode deslocar o dia de um encerramento feito perto da meia-noite.
- Impedir que um `valid_from` no passado se sobreponha à vigência da anterior.
