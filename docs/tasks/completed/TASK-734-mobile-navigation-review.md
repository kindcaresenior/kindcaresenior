# TASK-734 — Revisão da navegação mobile (só análise e proposta)

**Status:** Concluída ([relatório](../../reviews/TASK-734-mobile-navigation-review.md)).\
**Branch:** `docs/TASK-734-mobile-navigation-review`\
**Tipo:** revisão. **Não implemente nada:** o resultado é um relatório com diagnóstico, respostas às perguntas e uma proposta de navegação. A implementação será uma task separada, escrita a partir deste relatório.\
**Referências:** `web/src/App.vue`, `web/src/components/AppBottomNav.vue`, `web/src/components/MobileSecondaryMenu.vue`, `web/src/components/AppSidebar.vue` (e `SidebarNavItem.vue`, `SidebarFlyout.vue`), `web/src/components/AppTopbar.vue`, `web/src/shared/composables/useMobileMenu.ts`, `web/src/shared/composables/usePermission.ts`, `web/src/router/index.ts`, `web/src/i18n/catalogs/*/common.ts` (`common.nav`, `common.mobile`), tasks anteriores de mobile em `docs/tasks/completed/` (`TASK-FIX-MOBILE-NAV-002`, `TASK-FIX-MOBILE-OVERFLOW-001`, `TASK-309-frontend-caregiver-mobile`, `TASK-719-daily-nursing-evolution`), `AGENTS.md` (rotas, papéis, i18n, design system).

## Contexto

O KindCareSenior é usado no celular por cuidadores, enfermagem e cozinha durante o turno. A navegação mobile ficou complicada: os usuários não acham as telas, alguns botões levam a telas que o papel não pode abrir e o menu "Mais" virou uma lista longa sem ordem.

Hoje existem três listas de navegação, escritas à mão e separadas:

| Lista | Arquivo | Onde aparece |
|---|---|---|
| Sidebar (com grupos e submenus) | `AppSidebar.vue` (`nav`, `adminNav`) | desktop (≥ 768 px) |
| Barra inferior (até 4 itens + "Mais") | `AppBottomNav.vue` (`mainNav`) | mobile (< 768 px) |
| Menu "Mais" (bottom sheet) | `MobileSecondaryMenu.vue` (itens no template) | mobile |

Cada uma repete papéis e nomes de rota. Uma revisão rápida do código (feita antes desta task, **a confirmar por você**) apontou:

1. **"Escalas" no "Mais" abre a agenda de doses** (`medications-schedule`), enquanto no desktop "Escalas" é a escala de funcionários (`staff-schedule-list`, TASK-703). A escala de funcionários parece não ter entrada no mobile, e o item aparece para todos os papéis.
2. **Itens sem o filtro de papel da rota.** "Residentes" e "Medicamentos" ficam na barra para qualquer papel, mas as rotas aceitam só `admin`, `nurse` e `caregiver`: para `kitchen`, `nutritionist`, `familiar` e `doctor`, o botão volta para o dashboard. "Funcionários" aparece para `nurse` no "Mais", mas a rota é só `admin`.
3. **A tela principal de alguns papéis fica escondida.** Para `kitchen` e `nutritionist`, a Nutrição está dentro do "Mais", e a barra mostra destinos que eles não usam.
4. **Item ativo inconsistente.** Na agenda de medicação, "Medicamentos" e "Mais" ficam ativos juntos; em Relatórios, Configurações, Escalas e subtelas de Nutrição, nada fica ativo (`isMoreActive` usa uma lista fixa de nomes).
5. **"Mais" sem grupos**, com até 10 itens; o desktop separa navegação principal, Cadastros e Configurações.
6. **Acessibilidade:** itens são `<button>` com `router.push` (sem `href`, sem `aria-current`); o "Mais" não prende o foco nem se declara diálogo; o SOS usa cores fora dos tokens do tema (`rose-*`).

## Escopo

### 1. Levantamento

- Para **cada papel** do enum `UserRole` (`admin`, `head_nurse` — que também recebe `nurse` no backend —, `nurse`, `caregiver`, `kitchen`, `nutritionist`, `familiar`, `doctor`), monte uma matriz com uma linha por item da barra inferior e do "Mais", e estas colunas separadas:

  | Coluna | O que registrar |
  |---|---|
  | Item | rótulo e onde aparece (barra ou "Mais") |
  | Visível | o item aparece para o papel? |
  | Rota pedida | nome e path do destino do item |
  | Acesso à rota (Vue) | a rota abre, ou o `router.beforeEach` redireciona (para onde)? Cite o `meta.roles` |
  | Tela final | a tela em que o usuário realmente chega. Para destinos que redirecionam por papel, como a entrada da Nutrição (`NUTRITION_ROUTES.entry`), registre a tela final de cada papel |
  | Dados (API) | os dados da tela carregam, ou a API responde 403/erro? Cite a Policy |

  Visibilidade, acesso à rota e autorização da API são três coisas diferentes e podem divergir. Exemplo já conhecido: `/usuarios` (`users`) exige só autenticação no Vue, mas a listagem na API é exclusiva de `admin`. Um item pode aparecer, abrir a rota e mesmo assim mostrar um erro.
- Inclua também as telas que o papel **pode** abrir (rota e API permitem) mas **não têm** entrada no mobile.
- Compare item a item o mobile com o desktop (`AppSidebar.vue`): destinos diferentes para o mesmo rótulo, itens que só existem de um lado, papéis divergentes.
- Liste, para cada rota autenticada do `router/index.ts`, qual item de menu deve aparecer ativo, e qual aparece hoje.

### 2. Teste no app (viewport de celular)

- **Ambiente isolado, obrigatório.** O banco local padrão (`repouso_care` no MariaDB do Docker) tem dados de quem trabalha no projeto. **Nunca** rode `migrate:fresh`, `db:seed` nem crie usuários nele.
  - Use um banco descartável exclusivo para a revisão (por exemplo, `repouso_care_task734`, criado no mesmo MariaDB), e aponte para ele todos os processos da revisão: a API que o frontend usa, os comandos `artisan` e qualquer worker.
  - **Instância separada da API, em outra porta**, para a coleta rodar ao lado da stack de desenvolvimento sem mexer nela. Por exemplo, um serviço próprio num arquivo de override do Compose fora do repositório, com outro `container_name`, a porta `8001` e as variáveis da revisão (`DB_DATABASE=repouso_care_task734` e as abaixo). A API padrão, na porta `8000`, continua apontando para `repouso_care`.
  - **Não use `php artisan serve` nessa instância.** O processo HTTP que o `serve` cria só recebe `PATH` e `APP_ENV` (`ServeCommand::$passthroughVariables`), então lê o `api/.env` e volta a usar `repouso_care`, mesmo com `DB_DATABASE` da revisão no container. O Tinker e o `migrate` usam o banco certo, mas as requisições HTTP não. O sintoma é login 422 e `/api/me` 401 para contas que só existem no banco da revisão. Rode o servidor embutido do PHP diretamente, com o diretório de trabalho em `public/`: `php -S 0.0.0.0:8001 /var/www/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php` (no container, `-w /var/www/public`). Antes de coletar, confirme pelo HTTP, não pelo Tinker, que um token criado no banco da revisão responde 200 em `/api/me`.
  - **Fila, cache e sessão isolados.** Hoje a API usa `QUEUE_CONNECTION`, `CACHE_STORE` e `SESSION_DRIVER` iguais a `database`. Com o `DB_DATABASE` da revisão, cache e sessão já ficam no banco da revisão: confirme isso na instância da revisão (por exemplo, `config('cache.default')`, `config('session.driver')` e o banco de cada um). Rode essa instância com `QUEUE_CONNECTION=sync`, para que eventos de auditoria e jobs não dependam do worker padrão. Se algum driver for `redis` ou `file`, isole com prefixo ou caminho próprio.
  - **Frontend da revisão** apontando para a API da revisão, em outra porta: por exemplo, `VITE_API_URL=http://localhost:8001/api npm run dev -- --port 5174` em `web/`. O `npm run dev` padrão, na porta `5173`, continua apontando para a API padrão.
  - Antes de qualquer `migrate:fresh` ou seed, confirme o banco de destino (`php artisan db:show` ou `DB::connection()->getDatabaseName()` com as mesmas variáveis do comando) e registre essa confirmação no relatório.
  - Se não conseguir isolar o ambiente, pare e peça orientação ao usuário. Ao terminar, descreva como derrubar a instância da revisão e apagar o banco dela.
- No banco da revisão: `migrate:fresh --seed` e, se útil, `DashboardDataSeeder`. Crie **contas fictícias** para os oito papéis pela API, como fazem os testes e2e (`web/e2e/nursing-evolution-report.spec.ts`), com e-mails de um domínio reservado (por exemplo, `@example.test`). Não grave senhas, tokens nem e-mails reais no relatório.
- Com o Playwright (já é dependência do `web/`), navegue em **360×800** e **390×844** com cada papel. Para cada papel e tamanho, capture no mínimo: a barra inferior no dashboard, o "Mais" aberto e uma tela interna profunda (por exemplo, o detalhe do residente, ou a tela final do papel quando ele não abre residentes). São **pelo menos 48 capturas** (8 papéis × 2 tamanhos × 3 telas), em `docs/reviews/assets/TASK-734/`, com nome `<papel>-<largura>-<tela>.png`. Os scripts de captura podem ficar fora do repositório; não acrescente specs e2e nesta task.

### Medição de toques

Para que os números sejam comparáveis entre papéis:

- **Ponto de partida:** sempre o dashboard (`/dashboard`) logo depois do login, com o "Mais" fechado.
- **Ponto de chegada** de cada tarefa:

  | Tarefa | Chegada |
  |---|---|
  | Registrar evolução | formulário de evolução de um residente aberto |
  | Administrar dose | administração de uma dose confirmada |
  | Ver o residente | detalhe de um residente aberto |
  | Registrar ingestão ou hidratação | modal de ingestão ou de hidratação aberto |
  | Ver a cozinha do dia | tela da cozinha com o dia atual |
  | Abrir o SOS | tela de SOS aberta |

- Conte cada toque (abrir o "Mais", escolher um item, abrir um card, confirmar). Não conte digitação em campos.
- Classifique cada tarefa por papel como: **atalho direto** (um item da barra ou do "Mais" leva à tela), **por outra tela** (só se chega passando por uma tela intermediária), **só por URL** (sem caminho pela interface) ou **não se aplica** (o papel não tem permissão).

### 3. Respostas às perguntas

Responda **todas** as perguntas da seção "Perguntas" no relatório, com a justificativa e, quando houver, a evidência (arquivo e linha, captura de tela ou contagem de toques). Se uma pergunta depender de uma decisão de produto que o código não responde, diga isso, dê a sua recomendação e marque como **decisão pendente**.

### 4. Proposta

- **Mapa de navegação por papel:** **até quatro** destinos na barra inferior (mais o "Mais"), e o conteúdo do "Mais" em grupos, para cada papel. A quantidade de cada papel resulta dos destinos úteis e autorizados para ele; não preencha a barra só para completar quatro.
- **Mais de um papel:** separe duas regras. Os **acessos** são a união do que cada papel do usuário pode abrir. Os **atalhos da barra** seguem uma ordem de prioridade entre papéis (defina qual), para que a barra não passe de quatro destinos. `head_nurse` sempre vem com `nurse` (`roles` com `head_nurse` primeiro).
- **Fonte única:** onde e como definir a navegação uma vez só, para sidebar, barra e "Mais" usarem a mesma configuração. A direção é: **a visibilidade dos itens é derivada das regras das rotas** (por exemplo, resolvendo a rota e lendo `meta.roles`). As rotas continuam donas das regras de acesso; a configuração de navegação só define rótulos, ícones, grupos e prioridades, sem repetir papéis. Respeite o `AGENTS.md`: `shared/` é só para utilitários sem conhecimento de domínio, e a navegação conhece os módulos.
- **Regras de item ativo** que funcionem para todas as rotas, sem listas fixas de nomes.
- **Acessibilidade:** links reais, `aria-current`, foco no "Mais", alvos de toque de pelo menos 44 px, rótulos que não trunquem em 360 px.
- **Testes** que a implementação deve ter (por exemplo: para cada papel, todo item visível leva a uma rota que o papel pode abrir).
- **Plano de implementação** em tasks pequenas (uma task = um PR revisável em poucos minutos), com a ordem entre elas. Escreva esse plano no relatório, não crie os arquivos das tasks.

## Perguntas

Responda no relatório, numeradas como aqui.

**Diagnóstico**

1. Os seis achados do Contexto se confirmam? Para cada um: confirmado, parcial ou não confirmado, com a evidência.
2. Há outros erros de destino, de papel ou de item ativo que a revisão rápida não pegou?
3. Quais telas autenticadas não têm nenhuma entrada no mobile, e quais delas importam no uso do celular?
4. Quantos toques leva cada tarefa comum de cada papel hoje, medidos como na seção "Medição de toques"? Quais passam de 2, e quais estão só por URL?

**Estrutura da navegação**

5. Quais devem ser os destinos da barra (até quatro) para cada papel? Para quem tem mais de um papel (por exemplo, `head_nurse` com `nurse`, ou um admin que também é `nurse`), qual é a união dos acessos e qual é a prioridade dos atalhos?
6. A barra deve ser fixa por papel ou ter destinos fixos para todos, com variação só no "Mais"? Qual é mais previsível para quem troca de turno e de aparelho?
7. Como organizar o "Mais": em grupos (quais?), em ordem de uso ou alfabética? Ele deve continuar um bottom sheet ou virar uma tela "Menu"?
8. Os submenus do desktop (Medicamentos: Visão geral, Agenda, Farmácia, Locais de armazenamento; Cadastros) precisam existir no mobile? Se sim, como: grupo no "Mais", abas dentro do módulo ou acesso pela tela do módulo?
9. Onde fica o SOS: barra, topo ou "Mais"? Ele precisa estar a no máximo um toque em qualquer tela?
10. O topo (`AppTopbar`) deve ter voltar em telas internas? Hoje, como o usuário volta do detalhe do residente ou de um formulário?
11. O nome "Escalas" deve continuar para a escala de funcionários? Que nome evita confusão com a agenda de doses ("Agenda de medicação")?

**Implementação**

12. Onde deve morar a configuração única de navegação (pasta, formato, tipos), e como a sidebar, a barra e o "Mais" a consomem sem duplicar regras?
13. Como derivar a visibilidade dos itens das regras das rotas para que nunca divirjam (por exemplo, ler `meta.roles` com `router.resolve`), e como tratar destinos que redirecionam por papel, como a Nutrição? Quais rotas têm `meta.roles` diferente da Policy da API, incompleto ou ausente? `/usuarios` (`users`) já é um caso conhecido: só `requiresAuth` no Vue e listagem exclusiva de `admin` na API; compare com a regra do `AGENTS.md` para rotas de admin.
14. Como definir o item ativo por rota sem listas fixas: por prefixo de path, por `meta` na rota, por grupo?
15. O que precisa mudar para o "Mais" ser acessível (diálogo, foco preso, `Esc`, retorno do foco)? Existe componente no projeto que já resolve isso (por exemplo, `AppModal` com `trapFocus`)?
16. Que testes Vitest e e2e existem hoje para a navegação mobile, e quais faltam?
17. Entre 768 e 1024 px (tablet), o que aparece hoje e o que deveria aparecer?

**Fora do código**

18. Que decisões dependem do responsável pelo produto e não podem ser tomadas pelo código (por exemplo, a prioridade de cada tela por papel)? Liste-as como perguntas objetivas para ele responder.

## Entrega

- Relatório em `docs/reviews/TASK-734-mobile-navigation-review.md`, em pt-BR, com:
  1. resumo (até 10 linhas) com os problemas mais graves e a recomendação;
  2. tabelas do levantamento por papel e a comparação com o desktop;
  3. respostas às 18 perguntas;
  4. proposta (mapa por papel, fonte única, item ativo, acessibilidade, testes);
  5. plano de implementação em tasks, com a ordem;
  6. decisões pendentes para o responsável pelo produto.
- Capturas de tela em `docs/reviews/assets/TASK-734/`, referenciadas no relatório.
- Linha da task no `docs/tasks/README.md` atualizada com o status.

## Critérios de aceite

- [ ] O levantamento cobre os oito papéis, com visibilidade, acesso à rota, tela final e carga dos dados da API em colunas separadas.
- [ ] A revisão rodou num banco descartável e numa instância separada da API (outra porta), com fila, cache e sessão isolados, tudo confirmado no relatório, sem tocar no banco nem na stack de desenvolvimento; as contas são fictícias.
- [ ] Há pelo menos 48 capturas (8 papéis × 2 tamanhos × 3 telas), referenciadas no relatório.
- [ ] A contagem de toques usa o ponto de partida e as chegadas definidos, com a classificação de cada caminho.
- [ ] Cada um dos seis achados do Contexto tem veredito e evidência.
- [ ] As 18 perguntas estão respondidas, e as que dependem de produto estão marcadas como decisão pendente, com recomendação.
- [ ] A proposta traz o mapa por papel (até quatro destinos), a regra para quem tem mais de um papel e a fonte única com a visibilidade derivada das rotas.
- [ ] O plano de implementação está dividido em tasks pequenas, com a ordem.
- [ ] Nenhum arquivo de código foi alterado.

## Não faça

- Não altere código em `web/` nem em `api/`, nem acrescente testes: esta task é só de análise.
- Não crie os arquivos das tasks de implementação; descreva-as no relatório.
- Não proponha mudar papéis ou permissões da API para resolver a navegação. Se encontrar uma rota com papéis errados, registre como achado.
- Não use valores visuais fora dos tokens do `@theme` (`web/src/style.css`) na proposta; se precisar de um token novo, diga qual e por quê.
- Não rode `migrate:fresh`, seeds nem crie usuários no banco local padrão; use só o banco descartável da revisão.
- Não grave senhas, tokens ou e-mails reais no relatório nem nas capturas.
- Não faça commit nem push sem a aprovação do usuário.
