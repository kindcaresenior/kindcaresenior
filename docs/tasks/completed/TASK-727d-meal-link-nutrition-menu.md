# TASK-727d — SeniorNutri: ingestão ligada à refeição prescrita e menu "Nutrição" por papel

**Status:** Concluída\
**Branch:** `feature/TASK-727d-meal-link-nutrition-menu`\
**Referências:** `MealIngestionModal.vue`, `CaregiverMobileView.vue`, `caregiverStore.ts`, `StoreMealIngestionLogRequest`, `MealIngestionLogController`, `ResidentEvolutionReportService`, `AppSidebar.vue`, `AppBottomNav.vue`, `MobileSecondaryMenu.vue`, `web/src/router/index.ts`, `NUTRITION_ROUTES` (`constants.ts`).

**Dependência:** a sugestão de refeição usa o fuso retornado por `GET /api/system/today`, entregue pela [TASK-727a](TASK-727a-prescription-start-date.md). A validação da API de ingestão e o menu podem ser implementados sem esse endpoint.

## Objetivo

Duas lacunas de uso, independentes entre si:

1. **A ingestão registrada pelo cuidador não diz de qual refeição é.** O modal só pede a aceitação; não mostra a refeição nem envia `prescribed_meal_id`. A API já aceita o vínculo (`StoreMealIngestionLogRequest`) e o relatório de evolução já o lê (`ResidentEvolutionReportService`), mas os registros feitos pela tela ficam fora dos recortes por refeição e dieta.
2. **O menu "Nutrição" não leva cada papel ao seu destino.** O item em `AppSidebar.vue` não tem `roles` (aparece para todos, inclusive `familiar`) e aponta para `/nutrition/dashboard`, que é de `admin`, `nutritionist`, `nurse` e `caregiver`. O perfil `kitchen`, que tem `/nutrition/kitchen`, clica e é redirecionado para `/dashboard`. O item também não fica ativo nas outras telas do módulo (Visão Clínica, cozinha, cuidador, prescrição).

## Parte 1 — refeição prescrita na ingestão

### Frontend

- O modal recebe as refeições da prescrição ativa do residente (`card.prescription.meals`, que a lista do cuidador já carrega com os itens).
- **Com refeições prescritas:** listar as refeições por horário, com tipo e horário em botões grandes. Sugerir a última refeição com horário igual ou anterior à hora atual no fuso global do sistema. Abrir sem sugestão e permitir escolha manual quando todas estiverem no futuro, houver empate no horário mais recente ou o fuso estiver indisponível. Usar o fuso retornado pelo servidor para calcular a hora a partir do instante atual cada vez que o modal abrir.
- O cuidador confirma a refeição ao tocar na opção sugerida ou em outra da lista. A sugestão pode exibir os detalhes, mas o envio fica bloqueado até a escolha explícita. Mostrar as orientações ao cuidador e os itens da refeição (descrição, preparo, marca de substituição), só para leitura. Enviar o `prescribed_meal_id` da opção confirmada.
- **Sem prescrição ativa ou sem refeições:** o modal funciona como hoje e envia `prescribed_meal_id: null`.
- **Prescrição não confirmada:** se a lista de prescrições veio incompleta e o residente ficou sem confirmação, mostrar o aviso existente e bloquear o envio até a consulta confirmar a prescrição ou sua ausência.
- Trocar de residente ou reabrir o modal limpa a confirmação e recalcula a sugestão para o residente atual.
- Nenhum texto literal; chaves novas em pt-BR e en.

### API

- Validar o vínculo no instante da ingestão. Usar o `recorded_at` validado quando informado e o horário do servidor quando omitido. Usar o mesmo instante na validação e na persistência, inclusive quando o horário for gerado pelo servidor.
- A prescrição precisa ter iniciado no dia da ingestão. `valid_from` representa uma **data** (gravada às 00:00 UTC, ver TASK-727a), então comparar datas: `valid_from` (só a data) `<=` data de `recorded_at` no fuso do sistema. Comparar como instante aceitaria, em São Paulo, uma ingestão das 22h do dia 25 numa prescrição que começa no dia 26 (00:00 UTC = 21h do dia 25). Com `valid_until` preenchido, o fim é exclusivo (`recorded_at < valid_until`), inclusive para registro retroativo de uma prescrição hoje encerrada. Com `valid_until` nulo, exigir `is_active = true`. Manter o aceite de `prescribed_meal_id: null`.
- Validar que a refeição pertence à prescrição do residente e da unidade autenticada. Comparar os IDs do residente como inteiros após a validação do formato, aceitando strings numéricas válidas. Quando a prescrição estiver ausente, excluída logicamente ou fora de vigência, retornar 422 em `prescribed_meal_id`, com mensagem em inglês mapeada no frontend. Preservar a checagem de residente e unidade antes de informar erro de vigência.

## Parte 2 — "Nutrição" por papel

- Registrar `/nutrition` (`name: "nutrition"`) com um componente vazio de marcação (o Vue Router exige `component`, `redirect` ou `children` em cada rota; ele nunca chega a ser exibido, porque o guard sempre redireciona) e `meta.requiresAuth: true` e a união dos papéis abaixo em `meta.roles`. Resolver o destino no `beforeEach` existente após `authStore.hydrate()` e as verificações de autenticação e papéis. O `redirect` declarativo roda antes do guard.
  - `admin`, `nutritionist`, `nurse` e `caregiver` → `nutrition-dashboard`. Esse grupo tem prioridade se o usuário também tiver `kitchen`.
  - `kitchen`, sem papel elegível ao dashboard → `nutrition-kitchen-map` (`/nutrition/kitchen`).
  - Usuário anônimo segue para o login com `redirect=/nutrition`; após o login, a navegação retorna à entrada e aplica a regra de papéis. Usuários com apenas `familiar` ou `doctor` seguem a regra atual de acesso negado.
- O item "Nutrição" da `AppSidebar` passa a apontar para `{ name: "nutrition" }` e usa os mesmos papéis da rota. Marcar o item ativo em todas as rotas do módulo (`nutrition-dashboard`, `nutrition-prescription-new`, `nutrition-prescription-create`, `nutrition-prescription-view`, `nutrition-kitchen-map`, `nutrition-intake-register`).
- **Menu mobile:** hoje não há item de Nutrição no `AppBottomNav` nem no menu **Mais** (`MobileSecondaryMenu`); no celular, o módulo só é alcançável por link. Adicionar o item "Nutrição" ao menu **Mais**, com o mesmo destino e os mesmos papéis. No `AppBottomNav`, o estado ativo do botão **Mais** compara prefixos de nome de rota (`moreRouteNames` com `startsWith`): incluir o prefixo `nutrition`, que cobre todas as rotas do módulo.
- Não ampliar as permissões do dashboard nem de nenhuma rota existente.

## Testes

### Vitest

- Modal com refeições: lista em ordem de horário e usa a hora no fuso do sistema (relógio fixo com `vi.setSystemTime` e fuso do ambiente diferente). Verificar que uma refeição futura mais próxima não é sugerida, que o envio exige escolha explícita e que selecionar outra opção atualiza orientações, itens e `prescribed_meal_id`.
- Modal sem sugestão (todas as refeições futuras, empate no horário mais recente ou fuso indisponível): permite escolher manualmente e exige confirmação. Modal sem prescrição ativa ou com lista vazia: envia `prescribed_meal_id: null`.
- Troca de residente e reabertura limpam a confirmação anterior. Nenhum ID do residente anterior pode ser enviado.
- Cartão com prescrição não confirmada abre o modal com aviso e não permite registrar a ingestão com vínculo nulo.
- Router: acesso direto com sessão ainda não carregada leva `kitchen` à cozinha após carregar os papéis. Cobrir destino dos papéis de dashboard, usuário com `kitchen` e `nurse`, login com retorno a `/nutrition` e recusa para `familiar` e `doctor`.
- Sidebar e menu **Mais**: "Nutrição" aparece para `caregiver` e `kitchen` com destino `/nutrition`, fica ativo nas rotas do módulo e fica oculto para `familiar`. Cobrir também o estado ativo do botão **Mais**.

### Pest

- Ingestão atual com refeição da prescrição vigente: 201 com vínculo e horário gravados. Cobrir `recorded_at` omitido e `resident_id` como string numérica.
- Ingestão retroativa dentro da vigência de uma prescrição hoje encerrada: 201 com o vínculo e o instante informado. Ingestão anterior a `valid_from`, no instante de `valid_until`, após o fim ou vinculada a uma prescrição inativa sem data final: 422 em `prescribed_meal_id`.
- Refeição de prescrição excluída logicamente: 422 em `prescribed_meal_id`. Registro sem vínculo: 201 com `prescribed_meal_id` nulo.
- Refeição de outro residente ou de outra unidade continua recusada. Manter a cobertura de isolamento e auditoria do endpoint.

### Comandos

`docker compose exec api php artisan test`, `docker compose exec api ./vendor/bin/pint --test`, e em `web/` `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [x] Com refeições prescritas, o cuidador confirma qual refeição foi servida e o registro grava o ID confirmado. A sugestão usa o horário no fuso do sistema e a escolha manual funciona sem sugestão.
- [x] O cuidador vê as orientações e os itens da refeição ao registrar.
- [x] A API valida o vínculo no instante registrado, aceita registros retroativos dentro da vigência e devolve 422 para vínculo com prescrição excluída ou fora da vigência.
- [x] O menu "Nutrição" funciona na sidebar e no menu **Mais**. O acesso direto respeita o carregamento da sessão, encaminha cada papel elegível e mantém o item oculto para `familiar` e `doctor` sem papéis elegíveis.
- [x] Nenhuma permissão de rota existente foi ampliada.
- [x] Testes, Pint, lint e build passam.

## Fora do escopo

- Mostrar no modal o que já foi registrado no dia (depende do dia local da TASK-727c).
- Mudanças no relatório de evolução.
- Novas telas para `familiar` ou `doctor`.
