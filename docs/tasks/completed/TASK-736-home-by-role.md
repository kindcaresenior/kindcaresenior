# TASK-736 — Web: tela inicial sem erro para cozinha, nutrição e familiar

**Status:** Concluída (mergeada na `develop`, `c799ca5`).\
**Branch:** `fix/TASK-736-home-by-role`\
**Depende de:** nada (pode ir junto ou depois da TASK-735).\
**Referências:** [relatório da TASK-734](../../reviews/TASK-734-mobile-navigation-review.md) (linha "Início" da matriz), `web/src/modules/home/views/Home.vue`, `api/app/Policies/DashboardPolicy.php`, `web/src/modules/nutrition/constants.ts`.

## Contexto

O `/dashboard` é a primeira tela depois do login para todos os papéis, mas os dados dele (`DashboardPolicy`) só são liberados para `admin`, `nurse` e `caregiver`. Para `kitchen`, `nutritionist` e `familiar`, a tela dispara as requisições, recebe 403 e mostra os cartões com "Indisponível · Tentar novamente". O botão "Novo Registro" também aparece para esses papéis.

O `doctor` já tem um tratamento próprio: o `Home.vue` usa `emergencyOnly`, não carrega os dados e mostra um cartão com o link para os contatos de emergência. Esta task estende esse padrão aos outros papéis.

## Escopo

- Os dados do dashboard (contagem de residentes, atenção, alertas, resumo e atividade) e o botão "Novo Registro" só aparecem e só são carregados para quem tem `admin`, `nurse` ou `caregiver` (`head_nurse` entra por ter `nurse`). Definir essa lista uma vez no módulo `home`, com comentário apontando para a `DashboardPolicy`.
- Para os outros papéis, a tela mostra a saudação, a data e um cartão "Sua área" com o atalho do papel, no mesmo estilo do cartão do `doctor`:

| Papel | Cartão | Destino |
|---|---|---|
| `kitchen` | Cozinha do dia | `nutrition-kitchen-map` |
| `nutritionist` | Nutrição | `nutrition-dashboard` |
| `doctor` | Contatos de emergência (o que já existe) | `emergency-contacts` |
| `familiar` | Texto informando que ainda não há área para esse perfil, com link para Configurações | `settings` |

- Uma conta com vários papéis segue a regra mais ampla: se tiver qualquer papel da `DashboardPolicy`, vê o dashboard completo.
- Textos novos em `home` no `messages.ts`, com paridade pt-BR/en.

## Testes (Vitest)

- Para `kitchen`, `nutritionist` e `familiar`:
  - nenhuma chamada a `fetchActiveCount`, `loadAttention`, `loadAlerts`, `loadSummary` ou `loadActivity`;
  - o botão "Novo Registro" não aparece;
  - o cartão do papel aparece com o link certo.
- `doctor` mantém o comportamento atual.
- `admin`, `nurse` e `caregiver` continuam carregando e vendo os dados.
- Uma conta `kitchen` + `nurse` vê o dashboard completo.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Nenhum papel vê "Indisponível" na tela inicial por falta de permissão.
- [ ] Cozinha e nutrição chegam à própria área com um toque a partir do início.
- [ ] O familiar vê uma mensagem clara em vez de cartões com erro.

## Fora do escopo

- Redirecionar o login direto para a área do papel.
- Funcionalidades novas para o familiar.
- Mudanças na `DashboardPolicy`.
