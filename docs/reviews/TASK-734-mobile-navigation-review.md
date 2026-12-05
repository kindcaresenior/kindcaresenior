# TASK-734 — Revisão da navegação mobile

> **Estado: concluída.** API direta, oito perfis, matriz de rotas e dados observados, 48 capturas e medição de toques com chegada confirmada em 360×800 e 390×844. Só são chamados de medidos os percursos em que os toques e o ponto de chegada foram observados pela interface.

## Resumo

- A barra inferior não deriva a visibilidade das regras das rotas: Residentes e Medicamentos aparecem para todos; os destinos redirecionam papéis sem acesso.
- O item “Escalas” do menu “Mais” aponta para a agenda de medicamentos; a escala de funcionários do desktop não tem entrada mobile.
- Há divergências entre rota Vue e Policy da API em Usuários, Funcionários, Residentes e Dashboard.
- A indicação de item ativo é parcial e usa listas fixas. A agenda de doses marca “Medicamentos” e “Mais” simultaneamente.
- O menu “Mais” tem Escape e botão de fechar, mas não se declara diálogo nem controla/prende/devolve o foco.
- A autenticação inicial falhou porque `php artisan serve` inicia um processo PHP filho que não recebe as variáveis de conexão do container; o processo HTTP leu `api/.env` e apontou para `repouso_care`. A coleta foi reiniciada no servidor PHP embutido direto, validado por HTTP contra o banco descartável.
- As rotas, resultados de guards e chamadas de API foram observados com contas dos oito papéis. A escala de funcionários permanece sem entrada no mobile e a etiqueta “Escalas” continua apontando para agenda de medicação.
- Os seis percursos comuns foram medidos com chegada confirmada nos dois viewports: evolução e SOS em 2 toques, dose em 3, ingestão/hidratação em 4 (o mais longo, escondido no "Mais"). A primeira rodada não chegava porque o banco de revisão não tinha prescrições nem doses: o `DashboardDataSeeder` não havia populado os dados de demonstração.
- Achados novos da medição: a dose é administrada com **um toque em "Checar"**, sem confirmação nem desfazer; em 360 px o rótulo "Medicamentos" da barra é truncado; na agenda, "Medicamentos" e "Mais" ficam ativos ao mesmo tempo; o "Sair" fica abaixo da dobra no "Mais" do admin em 360×800; e a rota `reports-stock-movements` não tem breadcrumb no topo.

## Ambiente e limite da prova

O banco descartável `repouso_care_task734_20261129` foi confirmado por `DB::connection()->getDatabaseName()` antes de `migrate:fresh --seed`. A revisão usou MariaDB 10.11.20; nunca migrou, seedou ou criou usuários em `repouso_care`. A configuração da API de revisão é `QUEUE_CONNECTION=sync`, `CACHE_STORE=array` e `SESSION_DRIVER=array`. A stack principal na porta 8000 permaneceu ativa.

O primeiro container foi iniciado por `php artisan serve`. A verificação de `/proc` mostrou que o processo filho do servidor recebe apenas `PATH` e `APP_ENV`; por isso ignorou `DB_DATABASE` do container e carregou o `.env` da API. As tentativas HTTP iniciais de login e consulta de token chegaram ao banco padrão; não foram encontrados usuários nem tokens criados por elas. O banco tem sessões registradas hoje, mas a origem dessas sessões não foi determinada nesta revisão. A coleta foi retomada sem essas tentativas, usando diretamente o servidor PHP embutido, com cwd `public/`: `php -S 0.0.0.0:8125 /var/www/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`. Com essa instância, `/api/health` respondeu 200, login e `/api/me` validaram a conta/token do schema descartável, e o token de smoke test foi removido.

O ambiente executado foi `VITE_API_URL=http://localhost:8125/api` em Vite na porta 5174. `migrate:fresh --seed` foi executado no schema confirmado. A primeira execução do `DashboardDataSeeder` não deixou dados: o schema tinha 0 prescrições, 0 evoluções e 0 doses. Na medição final, o seeder foi executado de novo no schema confirmado (114 prescrições, 101 evoluções, 80 registros de saúde) e as doses do dia foram geradas: 40 pendentes. A medição administrou 16 dessas doses no banco descartável. Os oito perfis de navegação foram criados pela API; os endereços usam domínio de teste e não aparecem neste relatório. `head_nurse` recebeu `nurse` além de seu papel principal. O arquivo temporário com credenciais ficou com permissão 600 e seu conteúdo não foi copiado para relatório, captura ou saída.

Não houve alteração de código em `api/` ou `web/`, nem novas specs. Os testes existentes de navegação/rotas, executados durante esta revisão, passaram: 252 testes em 4 arquivos. Esse resultado não substitui a navegação Playwright, que gerou as capturas listadas adiante.

## Matriz de visibilidade observada e projeção de acesso

As capturas confirmam a barra, o menu “Mais” e uma tela interna por papel e viewport. O acesso à rota final é confirmado pelas telas internas capturadas; os demais destinos e suas regras são projetados a partir do router e das Policies. A tabela separada “Divergências adicionais” distingue regras de rota e Policy. Os papéis `head_nurse` recebem também `nurse` no backend, portanto as verificações Vue de `nurse` os incluem.

| Papel | Barra observada | “Mais” observado | Rotas finais de destaque (URL direta para conferir guard; não é contagem de toques) |
|---|---|---|---|
| `admin` | Início, Residentes, Evolução diária, Medicamentos | SOS, Escalas, Funcionários, Usuários, Alas, Contatos de emergência, Instituição, Nutrição, Relatórios, Configurações, Sair | Destinos principais abriram; “Escalas” chega em `/medicamentos/agenda`, Nutrição em `/nutrition/dashboard`. |
| `head_nurse` | Início, Residentes, Evolução diária, Medicamentos | SOS, Escalas, Funcionários, Alas, Contatos de emergência, Nutrição, Relatórios, Configurações, Sair | “Funcionários” redireciona a `/dashboard`; Nutrição chega em `/nutrition/dashboard`; outros destinos observados abriram. |
| `nurse` | Início, Residentes, Evolução diária, Medicamentos | SOS, Escalas, Funcionários, Alas, Contatos de emergência, Nutrição, Relatórios, Configurações, Sair | “Funcionários” redireciona a `/dashboard`; Nutrição chega em `/nutrition/dashboard`; outros destinos observados abriram. |
| `caregiver` | Início, Residentes, Evolução diária, Medicamentos | SOS, Escalas, Contatos de emergência, Nutrição, Relatórios, Configurações, Sair | Destinos observados abriram; Nutrição chega em `/nutrition/dashboard`. |
| `kitchen` | Início, Residentes, Medicamentos | Escalas, Nutrição, Configurações, Sair | Residentes, Medicamentos e Escalas redirecionam a `/dashboard`; Nutrição chega em `/nutrition/kitchen`. |
| `nutritionist` | Início, Residentes, Medicamentos | Escalas, Nutrição, Relatórios, Configurações, Sair | Residentes, Medicamentos e Escalas redirecionam a `/dashboard`; Nutrição chega em `/nutrition/dashboard`; Relatórios abre. |
| `familiar` | Início, Residentes, Medicamentos | Escalas, Configurações, Sair | Residentes, Medicamentos e Escalas redirecionam a `/dashboard`; Configurações abre. |
| `doctor` | Início, Residentes, Medicamentos | SOS, Escalas, Contatos de emergência, Configurações, Sair | Residentes, Medicamentos e Escalas redirecionam a `/dashboard`; SOS abre `/sos` e Contatos `/sos/contatos`. |

Na camada de dados, os requests registrados confirmam `200` para residentes, agenda de medicamentos, alertas de estoque e resumo/atividade do dashboard para admin, head_nurse, nurse e caregiver. Esses endpoints retornam `403` para kitchen e familiar. Para `nutritionist`, `/api/residents` retorna `200` embora a guarda Vue redirecione; agenda, alertas e dashboard retornam `403`. Kitchen recebe `200` em `/api/kitchen/production-summary` e `/api/kitchen/exceptions`; nutritionist em `/api/nutrition/dashboard`. Doctor carrega `/api/facilities/1`, contatos e plantões SOS com `200`; a home não chamou os endpoints normais do dashboard nessa sessão.

#### Contrato e resultado observado por item

| Item do menu | Rota pedida e papel da guarda Vue | Resultado final no teste de rota | API observada |
|---|---|---|---|
| Início | `/dashboard`; só `requiresAuth` | Todos chegaram a `/dashboard` ao abrir a rota. O doctor recebe conteúdo de Emergência; cozinha, nutrição e familiar veem erros 403 nos requests normais do dashboard. | `DashboardPolicy`: admin/nurse/caregiver. Requests 200 para admin/head_nurse/nurse/caregiver; 403 para kitchen/nutritionist/familiar. Doctor não acionou esses requests. |
| Residentes | `/residentes`; admin/nurse/caregiver | Admin/head_nurse/nurse/caregiver chegam; kitchen/nutritionist/familiar/doctor são enviados a `/dashboard`. | `ResidentPolicy`: admin/nurse/caregiver/nutritionist. Request `/api/residents`: 200 para nutritionist apesar do bloqueio Vue; 403 para kitchen/familiar. Não foi chamada para doctor porque a guarda interceptou. |
| Evolução diária | `/evolucoes`; admin/nurse/caregiver | Item visível e acessível para admin/head_nurse/nurse/caregiver; oculto aos demais. | `/api/nursing-notes/daily-overview`: 200 para os quatro papéis autorizados. |
| Medicamentos | `/medicamentos`; admin/nurse/caregiver | Admin/head_nurse/nurse/caregiver chegam; kitchen/nutritionist/familiar/doctor são enviados a `/dashboard`. | `/api/medication-schedules`, `/api/medications/stock-alerts`: 200 para admin/head_nurse/nurse/caregiver; 403 para kitchen/nutritionist/familiar. Doctor não requisitou devido ao redirect Vue. |
| “Escalas” | `/medicamentos/agenda`; admin/nurse/caregiver | Admin/head_nurse/nurse/caregiver chegam à agenda de medicação; kitchen/nutritionist/familiar/doctor são enviados a `/dashboard`. | Política consultada é `MedicationSchedulePolicy`, com admin/nurse/caregiver. Não é escala de funcionários. |
| SOS | `/sos`; admin/head_nurse/nurse/caregiver/doctor | Os cinco papéis chegam a `/sos`; botão não é exibido a kitchen/nutritionist/familiar. | Requests de contatos e plantões retornaram 200 para admin/head_nurse/nurse/caregiver/doctor. |
| Contatos de emergência | `/sos/contatos`; admin/head_nurse/nurse/caregiver/doctor | Os cinco papéis permitidos chegam; outros não veem o item. | `/api/emergency-contacts`, `/api/on-call-shifts/current` e `/api/on-call-shifts`: 200 nos papéis testados que exibem o item. |
| Funcionários | `/funcionarios`; Vue admin | Admin chega; head_nurse/nurse veem o item, mas são enviados a `/dashboard`. Outros não veem. | `EmployeePolicy::viewAny` aceita admin/nurse. A lista foi observada com 200 para admin; a rota impede a request de lista para nurse. |
| Usuários | `/usuarios`; apenas `requiresAuth` no Vue | Item só para admin; conta admin abre a lista. | `/api/users`: 200 para admin. `UserPolicy::viewAny` é admin-only. |
| Alas | `/alas`; admin/nurse | Admin/head_nurse/nurse chegam; os demais não veem. | `/api/wings`: 200 para os perfis autorizados testados. |
| Instituição | `/instituicoes`; admin | Só admin vê e abre. | `/api/facilities` e `/api/facilities/summary`: 200 para admin. |
| Nutrição | entrada `/nutrition`; admin/nutritionist/nurse/caregiver/kitchen | Admin/head_nurse/nurse/caregiver/nutritionist terminam em `/nutrition/dashboard`; kitchen termina em `/nutrition/kitchen`. | Dashboard Nutrição 200 para admin/head_nurse/nurse/caregiver/nutritionist; API de produção/exceções da cozinha 200 para kitchen. |
| Relatórios | `/reports`; admin/nurse/nutritionist/caregiver | Hub abre nos quatro grupos; oculto a kitchen/familiar/doctor. | `ReportPolicy::viewAny` exige instituição e o mesmo conjunto de papéis; o request de dados do hub não foi separado do tráfego dos subrelatórios. |
| Configurações | `/configuracoes`; só `requiresAuth` no Vue | Todos os oito papéis abrem a tela de preferência de idioma. | Preferência de idioma fica no navegador; `SystemSettingPolicy` limita os parâmetros globais a admin. |
| Sair | ação sem rota Vue | Visível no “Mais” para todos; não foi acionado para preservar as sessões durante a matriz. | Logout não foi medido. |

As flags da barra são codificadas em `AppBottomNav.vue:28-43`; só Evolução diária tem filtro de papel. No “Mais”, a agenda de medicamentos é visível para todos (`MobileSecondaryMenu.vue:161-171`), enquanto Funcionários aceita admin/nurse (`:173-184`), Usuários e Instituição admin (`:186-197`, `:225-236`), Alas admin/nurse (`:199-210`), Emergência depende de `EMERGENCY_VIEWER_ROLES` (`:129-159`, `:212-223`), Nutrição/Relatórios usam constantes de papéis (`:238-262`) e Configurações/Sair aparecem para todos (`:264-287`).

Esta tabela confirma a visibilidade da barra/drawer pelos templates e capturas. As rotas finais foram abertas em navegador para conferir os guards, e os códigos HTTP listados são requests observados nos fluxos capturados. Abrir uma rota diretamente serve para testar o guard, nunca para contar toques.

## Seis achados iniciais

| # | Veredito (código e navegação observada) | Evidência |
|---|---|---|
| 1 | **Confirmado.** “Escalas” em “Mais” navega para `medications-schedule`; a sidebar usa `staff-schedule-list` para escala de funcionários. Não há atalho mobile para `staff-schedule-list`/`staff-schedule`. | `MobileSecondaryMenu.vue:161-171`; `AppSidebar.vue:93-101`; `router/index.ts:322-334`. |
| 2 | **Confirmado, com mais divergências.** Residentes e Medicamentos não filtram a barra por papel. `funcionarios-list` aparece para nurse no “Mais”, mas a rota permite somente admin. | `AppBottomNav.vue:28-43`; `MobileSecondaryMenu.vue:173-184`; `router/index.ts:62-65, 278-282`. |
| 3 | **Confirmado.** Nutrição aparece em “Mais”, não na barra. Para `kitchen`, a rota de entrada redireciona para o mapa da cozinha; os itens Residentes/Medicamentos da barra não são úteis para esse papel. | `MobileSecondaryMenu.vue:238-249`; `router/index.ts:409-414`. |
| 4 | **Confirmado.** `medications-schedule` casa com `medications-hub` pelo prefixo e também com a lista de “Mais”. Relatórios detalhados, Configurações, ajuda e escala de funcionários não estão na lista de nomes ativos do botão Mais. O breadcrumb do relatório de movimentações também não tem entrada própria. | `AppBottomNav.vue:50-63`; `AppTopbar.vue:133-151`. |
| 5 | **Confirmado.** O conteúdo é uma lista plana; há separadores visuais para o bloco de emergência e para Sair, mas não há grupos nomeados de navegação. | `MobileSecondaryMenu.vue:127-288`. |
| 6 | **Parcial.** Barra e a maioria dos itens do drawer são `<button>` sem `aria-current`; o item de Nutrição já define `aria-current`. O drawer fecha com Escape e botão, mas não tem `role="dialog"`, `aria-modal`, foco preso ou retorno de foco. SOS usa `rose-*`, fora dos tokens do tema. | `AppBottomNav.vue:82-118`; `MobileSecondaryMenu.vue:135-149, 238-249`; listener Escape em `MobileSecondaryMenu.vue:47-59`. |

## Divergências adicionais e telas sem atalho mobile

| Caso | Vue | API / regra de dados | Efeito |
|---|---|---|---|
| `/usuarios` (`users`) | Só `requiresAuth`, sem `roles`. | `UserPolicy::viewAny` permite apenas admin. | Usuário não admin pode entrar na rota, mas a listagem depende da resposta da API. Contraria também o padrão explicitado em `AGENTS.md`. |
| `/funcionarios` (`funcionarios-list`) | Só admin. | `EmployeePolicy::viewAny` permite admin e nurse. | Nurse vê o item em “Mais”, mas guarda Vue o redireciona; a Policy concederia a listagem. |
| `/funcionarios/:id` | Admin, nurse e caregiver. | `EmployeePolicy::view` permite admin ou nurse da instituição. | A guarda deixa caregiver passar; a API deve negar. |
| `/residentes` e detalhe | Admin, nurse e caregiver. | `ResidentPolicy::viewAny/view` também inclui nutritionist. | Nutritionist é autorizado pela API, mas redirecionado pelo Vue; não aparece atalho de residentes para nutritionist. |
| `/dashboard` | Só exige autenticação. | `DashboardPolicy::view` permite admin, nurse e caregiver. | Kitchen, nutritionist, familiar e doctor podem abrir o shell Vue, mas o resumo pode responder 403. |
| `/configuracoes` | Só exige autenticação. | `SystemSettingPolicy` restringe configurações globais a admin; preferência de idioma é documentada como comum a todos. | É necessário separar preferência local/idioma dos endpoints de configuração global ao medir dados carregados. |
| Escala de funcionários | `staff-schedule-list` e `staff-schedule` aceitam admin/nurse. | `StaffShiftPolicy::viewAny` também autoriza caregiver, nutritionist e kitchen (lista limitada aos próprios blocos). | Nurse/admin não têm entrada mobile; os outros papéis aceitos pela Policy não passam pela rota Vue. |

Outras telas autenticadas sem item direto próprio no mobile incluem `/ajuda`, `/dashboard/history`, formulários de cadastro/edição de residente, usuário, medicamento, instituição, ala e contato de emergência, estoque, locais de armazenamento, subtelas de relatórios, formulários clínicos de Nutrição e formulários/lista de plantões SOS. Algumas são alcançáveis a partir de uma lista ou hub, mas isso não foi confirmado em navegação real. O caso mais importante para o turno é a escala de funcionários, hoje sem destino mobile.

## Item ativo atual

| Rotas autenticadas do `router/index.ts` | Barra inferior | Botão “Mais” | Linha dentro do drawer |
|---|---|---|---|
| `dashboard` | Início | Inativo | Nenhuma |
| `dashboard-history`, `help` | Nenhum | Inativo | Nenhuma |
| `settings` | Nenhum | Inativo | Configurações destaca só com drawer aberto |
| `facilities`, `facilities-new`, `facilities-edit` | Nenhum | Ativo pelo prefixo `facilities` | Instituição destaca só na rota `facilities` exata |
| `users`, `user-new`, `user-edit` | Nenhum | Ativo só para `users` (prefixo plural) | Usuários destaca só na rota `users` exata |
| `resident-list`, `resident-new`, `resident-edit`, `resident-detail` | Residentes, pelo prefixo `resident` | Inativo | Nenhuma |
| `daily-evolution` | Evolução diária, correspondência exata | Inativo | Nenhuma |
| `medications-hub`, `medications-schedule`, `medications-pharmacy`, `medications-stock-entry`, `storage-locations`, `medication-new`, `medication-edit`, `medication-schedule-new`, `medication-schedule-edit` | Medicamentos, pelo prefixo `medication` | Ativo só em `medications-schedule` | “Escalas” destaca só em `medications-schedule`; demais sem item |
| `reports`, `resident-evolution-report`, `reports-nursing-evolutions`, `reports-occupancy`, `reports-medication-adherence`, `reports-stock`, `reports-stock-movements`, `reports-nutrition` | Nenhum | Inativo | Relatórios destaca só em `reports` exata |
| `nutrition`, `nutrition-dashboard`, `nutrition-prescription-new`, `nutrition-prescription-create`, `nutrition-prescription-view`, `nutrition-kitchen-map`, `nutrition-intake-register` | Nenhum | Ativo pelo prefixo `nutrition` | Nutrição destaca para todos os nomes de `NUTRITION_ROUTES` |
| `funcionarios-list`, `funcionarios-new`, `funcionarios-detail`, `funcionarios-edit` | Nenhum | Ativo só em `funcionarios-list` | Funcionários destaca só na rota `funcionarios-list` exata |
| `wings`, `wings-new`, `wings-edit` | Nenhum | Ativo pelo prefixo `wings` | Alas destaca pelo prefixo `wings` |
| `staff-schedule-list`, `staff-schedule` | Nenhum | Inativo | Nenhuma; a sidebar desktop associa a grade semanal a “Escalas” |
| `emergency-sos`, `emergency-contacts`, `emergency-contact-new`, `emergency-contact-edit`, `on-call-list` | Nenhum | Ativo pela lista fixa (SOS, `emergency-contact*`, `on-call-list`) | Contatos/plantões destacam; SOS é ação sem estado ativo próprio |

O grupo de relatórios confirma que `reports-stock-movements` não tem entrada no mapa estático de breadcrumbs de `AppTopbar.vue:139-148`, então o topo não apresenta o breadcrumb de Relatórios para essa rota.

A recomendação é colocar a associação no `meta` das rotas (por exemplo, `meta.navSection`) e usar essa chave para computar um único item ativo, incluindo rotas filhas. Evitar prefixos e arrays independentes em cada componente.

## Respostas às 18 perguntas

### Diagnóstico

1. Os achados 1–5 estão confirmados. O achado 6 é parcial: Nutrição publica `aria-current` e Escape fecha o drawer, mas os outros itens não publicam estado atual e o drawer não implementa semântica/foco de diálogo. Evidências estão na tabela “Seis achados iniciais” e nas capturas.
2. Sim. A coleta confirmou divergências de rota e Policy documentadas anteriormente, além de itens visíveis que levam a redirects. A matriz separa apresentação, guarda Vue e requests/API; status HTTP refere-se aos requests efetivamente registrados.
3. Rotas profundas sem entrada direta incluem escala de funcionários, estoque/locais, subtelas de relatórios, histórico, ajuda e formulários de cadastro/edição; estão relacionadas acima. A prioridade recomendada é escala de funcionários, administração de dose e SOS, sujeita à validação de produto. A medição confirma que ingestão/hidratação (4 toques, via “Mais”) e SOS (2 toques, via “Mais”) são os candidatos mais fortes a atalho.
4. Veja “Medição de toques”. A contagem inclui apenas toques observados desde o dashboard após login. Caminhos abertos diretamente por URL são classificados como “só por URL”. Todas as tarefas autorizadas chegaram com confirmação: evolução, residente, cozinha e SOS em 2 toques; dose em 3; ingestão/hidratação em 4.

### Estrutura da navegação

5. Proposta provisória: Início em todos; Residentes e Evolução para admin/nurse/caregiver; agenda de doses para admin/nurse/caregiver; mapa da cozinha para kitchen; Nutrição/registro de ingestão para nutritionist conforme prioridade decidida pelo produto; SOS em atalho de acesso imediato para papéis autorizados. `head_nurse` herda acessos de nurse. Para multi-papel, união dos acessos e prioridades dos atalhos em ordem administrável; recomendação provisória: `admin` > `head_nurse` > `nurse` > papel operacional secundário, mas precisa de decisão de produto.
6. Recomendo uma barra com estrutura previsível e destinos escolhidos por utilidade/permissão; até quatro destinos, sem completar por obrigação. A barra atual fixa em parte, mas isso cria destinos inválidos para alguns papéis.
7. Manter o bottom sheet por enquanto, agrupado em **Rotina**, **Cadastros e gestão**, **Relatórios**, **Preferências** e **Sessão**. Ordenar por prioridade operacional, com SOS destacado e separado. Confirmar com observação de uso se a lista exige uma tela Menu dedicada.
8. Sim. Preservar a navegação interna de Medicamentos em uma página hub com links para Visão geral, Agenda, Farmácia, Entrada de estoque e Locais; não replicar todos como destinos da barra. No mobile, grupos no “Mais” ou atalhos no hub, conforme frequência observada. Cadastros ficam agrupados no “Mais”.
9. Recomendo SOS acessível em um toque a partir de qualquer tela para os papéis autorizados, no topo ou em ação persistente. Hoje exige abrir “Mais” e tocar SOS. Decidir se precisa permanecer visível na barra ou no topo em todos os tamanhos.
10. Recomendo voltar contextual no topo em telas filhas, com destino explícito de retorno quando há deep link. Hoje o topo apresenta breadcrumb, mas não botão voltar; em telas de lista/detalhe o usuário depende do botão da página ou voltar do navegador, comportamento ainda não medido.
11. Reservar “Escalas” para funcionários e renomear a rota atual do menu para **Agenda de medicação**. Verificar a compreensão com usuários antes de finalizar a nomenclatura.

### Implementação

12. A configuração deve morar em `web/src/modules/navigation/` (domínio de navegação do app), com tipos e chaves i18n, consumida por sidebar, barra e drawer. `shared/` não é adequado porque a configuração conhece rotas e módulos.
13. A visibilidade deve resolver o destino no router e derivar permissões do `meta.roles`/`requiresAuth`, sem repetir papel na configuração do item. Para rotas de entrada que redirecionam, definir destino final/rotas-alvo de forma explícita, preservando a guarda. Divergências a resolver em task própria, sem alterar Policy aqui: `/usuarios`, listagem/detalhe de funcionários, listagem/detalhe de residentes, dashboard e escala. Para settings, separar preferência de idioma da API global admin-only.
14. Usar metadado de seção de navegação no registro da rota. Rotas filhas apontam para o identificador da seção pai; a barra e o drawer consultam o mesmo metadado. Prefixos de nomes de rota são frágeis.
15. Usar um componente de diálogo acessível ou adaptar o drawer para `role="dialog"`, `aria-modal="true"`, foco inicial e trap, fechamento por Escape, devolução do foco ao gatilho e bloqueio de foco no conteúdo de fundo. `web/src/shared/components/AppModal.vue` já oferece `trapFocus` e semântica de diálogo; avaliar reutilização sem mover lógica de navegação para `shared/`. Garantir alvo mínimo de 44 px e não truncar rótulos em 360 px; substituir `rose-*` por tokens existentes.
16. Os testes Vitest existentes de `AppBottomNav`, `AppSidebar`, `AppTopbar` e router passaram (252 testes, 4 arquivos). Faltam testes que cruzem todos os papéis × rotas/menu, itens com `aria-current`, navegação por teclado/foco do drawer, largura 360 px sem truncamento, e e2e autenticado para os seis percursos e os dois viewports. As capturas e a medição com chegada confirmada foram concluídas por runner ad hoc fora do repositório; elas ainda não são e2e versionado.
17. Pelo breakpoint `md`, a sidebar aparece a partir de 768 px e a barra inferior desaparece. Em tablet 768–1024, portanto, há sidebar colapsada de 80 px por padrão e topbar; a busca mobile da topbar só aparece quando a tela tem `topbarSearch`. Recomendo manter a sidebar colapsada e revisar largura útil em 768 px com captura real antes de decidir variante tablet.

### Produto

18. Decisões objetivas para o responsável:

   - Qual tarefa deve ocupar cada destino prioritário da barra para cada papel?
   - SOS precisa ficar visível permanentemente, em um toque, ou duas ações no menu são aceitáveis?
   - Na tela de Nutrição, qual é o destino principal de `nutritionist` e de `kitchen`? O menu “Mais” mantém entrada única que redireciona por papel?
   - Qual prioridade aplicar quando a conta tem vários papéis, além da união dos acessos?
   - “Escalas” será o nome da escala de funcionários e “Agenda de medicação” o nome da agenda de doses?
   - O “Mais” permanece bottom sheet ou vira tela de Menu quando os grupos crescerem?
   - Em tablet, a sidebar colapsada é suficiente ou precisa de uma navegação compacta própria?
   - Os usuários esperam retorno contextual na seta do topo, ou o botão do navegador deve continuar sendo a única volta global?

## Comparação estática com a sidebar

| Destino | Sidebar desktop | Barra/“Mais” mobile | Divergência observada |
|---|---|---|---|
| Início | Barra lateral, todos | Barra, todos | Mesmo destino; dados do dashboard dependem de Policy mais restrita. |
| Residentes | Item sem filtro local, mas rota tem papéis | Barra sem filtro | Ambos podem apresentar destino para papéis que a rota bloqueia. |
| Evolução diária | Filtro admin/nurse/caregiver | Barra com o mesmo filtro | Destino compatível. |
| Medicamentos | Grupo com visão geral, agenda, farmácia e locais | Hub na barra; “Escalas” no Mais aponta à agenda | Perde subrotas no menu e “Escalas” significa outra coisa no desktop. |
| Nutrição | Item com papéis e rotas internas | Só “Mais”, entrada redireciona por papel | Destino existe, mas fica escondido no uso da cozinha/nutrição. |
| Escalas de funcionários | Admin/nurse; lista e grade semanal | Sem item | Tela importante sem entrada mobile. |
| Relatórios | Admin/nurse/nutritionist/caregiver | “Mais” com o mesmo hub | Subtelas não mantêm item “Mais” ativo. |
| Cadastros | Grupo com funcionários, usuários, alas e emergência | Lista plana | Item Funcionários do mobile aceita nurse, rota listagem é admin; sidebar lista só admin. |
| SOS | Ação destacada no rodapé/área de gestão | Linha SOS dentro de “Mais” | No celular requer duas ações e fica fora da tela interna. |
| Configurações | Grupo inferior, todos | “Mais”, todos | A rota é comum, mas a API de parâmetros é admin-only. |

## Proposta e plano de implementação

1. **TASK-734a — alinhar permissões de rota e menu:** comparar `meta.roles` com as Policies, corrigir as rotas divergentes aprovadas em task própria e cobrir a matriz por papel. Não modificar permissões do backend nesta task de navegação.
2. **TASK-734b — configuração única e item ativo:** introduzir o modelo em `modules/navigation`, derivar visibilidade pelo router e adicionar metadados de seção; migrar sidebar, barra e “Mais” para consumi-lo.
3. **TASK-734c — destinos e grupos mobile:** aplicar o mapa aprovado por papel, organizar grupos do “Mais”, renomear Agenda/Escalas conforme decisão, priorizar SOS e validar 360/390 px.
4. **TASK-734d — acessibilidade mobile:** converter destinos em links, implementar `aria-current`, semântica e foco do drawer, alvos de 44 px e rótulos legíveis; cobrir navegação por teclado.
5. **TASK-734e — cobertura e2e:** automatizar a matriz de papel × destino e os percursos comuns nos viewports mobile; adicionar checks de tablet conforme a decisão de navegação.

## Capturas

As 48 capturas foram feitas com Playwright em 360×800 e 390×844: para cada papel, a barra no dashboard, o "Mais" aberto e uma tela interna (admin, head_nurse, nurse e caregiver: detalhe do residente; kitchen: Cozinha e Produção; nutritionist: Dashboard Nutrição; familiar: Configurações; doctor: SOS). A medição de toques gerou mais 4 capturas de percursos. As imagens não são versionadas: ficaram só na cópia local, em `tmp/assets/capturas/` (ignorado pelo git), porque deixam de valer quando a navegação mudar nas tarefas seguintes. Os achados que elas mostram estão descritos em texto neste relatório.

## Evidências, medição de toques e limites

- Banco descartável e API isolada confirmados; login e `/api/me` funcionaram via HTTP. Os oito perfis foram provisionados pela API.
- As 48 imagens têm nomes padronizados e dimensões 360×800/390×844, e foram conferidas para admin, caregiver, kitchen, nutritionist, familiar e doctor. Ficam fora do repositório, em `tmp/assets/capturas/`.
- Os status HTTP são os requests ocorridos nos fluxos observados. As demais Policies são citadas como regra do código, sem afirmar chamada que não foi emitida.
- A tabela de toques documenta número e classificação por papel, com chegada confirmada em todos os percursos autorizados nos dois viewports.
- A API de revisão está no container `task734-api-direct` (porta 8125); para encerrá-la, `docker stop task734-api-direct`. O Vite da revisão roda na porta 5174; interrompa o processo do terminal que o iniciou. O container antigo `task734-api-clean` já está parado. Para remover os dados descartáveis, confirme primeiro `SELECT DATABASE();` no MariaDB e que o alvo é exatamente `repouso_care_task734_20261129`, então execute `DROP DATABASE repouso_care_task734_20261129;`. Não remover nem alterar o banco principal.

### Medição de toques

O runner usou cliques reais no Playwright, partindo do dashboard logo após o login, e só considerou o percurso medido quando o elemento de chegada apareceu (ou, na dose, quando o `PATCH /api/medication-schedules/{id}` respondeu 200). Navegação por URL nunca conta como toque. Todos os 46 percursos chegaram nos dois viewports (360×800 e 390×844), com a mesma contagem em ambos.

| Tarefa e chegada confirmada | `admin` | `head_nurse` | `nurse` | `caregiver` | `kitchen` | `nutritionist` | `familiar` | `doctor` |
|---|---|---|---|---|---|---|---|---|
| Registrar evolução — folha "Registrar evolução" aberta (`quick-sheet`) | 2, atalho direto (barra Evolução → Registrar) | 2 | 2 | 2 | Não se aplica | Não se aplica | Não se aplica | Não se aplica |
| Administrar dose — `PATCH` 200 | 3 por dois caminhos: barra Medicamentos → Abrir agenda → Checar, ou Mais → "Escalas" → Checar | 3 | 3 | 3 | Não se aplica | Não se aplica | Não se aplica | Não se aplica |
| Ver residente — detalhe aberto | 2, atalho direto; `/residentes/16` | 2 | 2 | 2 | Não se aplica | Só por URL; API permite, guarda Vue redireciona | Não se aplica | Não se aplica |
| Registrar ingestão ou hidratação — modal aberto | 4, por outra tela (Mais → Nutrição → Registrar ingestão → Refeição/Hidratação) | 4 | 4 | 4 | Não se aplica | 4 | Não se aplica | Não se aplica |
| Ver cozinha do dia — tela do dia atual | Não se aplica | Não se aplica | Não se aplica | Não se aplica | 2, atalho direto; `/nutrition/kitchen` | Não se aplica | Não se aplica | Não se aplica |
| Abrir SOS — tela `emergency-sos` aberta | 2 (Mais → SOS) | 2 | 2 | 2 | Não se aplica | Não se aplica | Não se aplica | 2 |

"Ver residente" e "Ver cozinha do dia" vêm da rodada anterior, que já confirmava a chegada pela URL final. "Não se aplica" decorre das rotas e papéis autorizados documentados na matriz. `familiar` não tem tarefa comum autorizada além de Configurações.

Leitura dos números:

- **Ingestão/hidratação é o percurso mais longo (4 toques) e passa por duas telas intermediárias** (dashboard de Nutrição e lista do cuidador). É uma tarefa repetida várias vezes por turno e não tem atalho na barra.
- **SOS custa 2 toques e depende de abrir o "Mais"**, para todos os papéis autorizados.
- **A dose tem dois caminhos de 3 toques**, um deles pelo item "Escalas", o que confirma o achado 1: o rótulo leva à agenda de medicação.
- **"Checar" administra a dose com um único toque**, sem confirmação nem opção de desfazer. O card troca para "Checado" logo após o `PATCH`. Para uma ação clínica irreversível pelo endpoint de atualização (estado terminal), vale decisão de produto sobre confirmação ou desfazer por alguns segundos.

Observações visuais da medição:

- Em 360 px o rótulo "Medicamentos" da barra é truncado ("Medicamen…").
- Na agenda, "Medicamentos" e "Mais" aparecem ativos ao mesmo tempo.
- No card de dose, a forma vem sem tradução ("1 injectable") ao lado da via. É um problema de i18n fora do escopo desta revisão.
- No "Mais" do admin em 360×800, "Sair" fica abaixo da dobra e exige rolagem.

Os dados usados estão em `/tmp/task734-touch-results.json` (rodada anterior) e no resultado da rodada final; nenhum deles entra no repositório.
