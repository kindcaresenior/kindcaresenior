# TASK-737 — Web: atalhos mobile por papel e ajustes visuais

**Status:** Concluída (mergeada na `develop`, `5c9164d`). Decisões confirmadas em 2026-11-29 (seção "Decisões").\
**Branch:** `feature/TASK-737-mobile-shortcuts`\
**Depende de:** [TASK-735](TASK-735-mobile-menu-route-access.md) mergeada (usa o helper de acesso à rota).\
**Referências:** [relatório da TASK-734](../../reviews/TASK-734-mobile-navigation-review.md) ("Medição de toques" e "Observações visuais"), `web/src/components/AppBottomNav.vue`, `web/src/components/MobileSecondaryMenu.vue`, `web/src/components/AppTopbar.vue`, `web/src/modules/home/views/Home.vue`.

## Contexto

A medição da TASK-734, feita a partir do dashboard, chegou a estes números:

| Tarefa | Toques hoje | Caminho |
|---|---|---|
| Registrar refeição ou hidratação | 4 | Mais → Nutrição → Registrar ingestão → botão do residente |
| Abrir SOS | 2 | Mais → SOS |
| Administrar dose | 3 | Medicamentos → Abrir agenda → Checar |
| Registrar evolução | 2 | Evoluções → Registrar |

Refeição e hidratação se repetem várias vezes por turno e são o caminho mais longo. Depois da TASK-735, `kitchen`, `nutritionist`, `familiar` e `doctor` ficam com a barra só com Início e Mais.

Também foram vistos alguns problemas visuais:

- em 360 px, o rótulo "Medicamentos" da barra aparece cortado ("Medicamen…");
- no "Mais" do admin em 360×800, "Sair" fica abaixo da dobra;
- os itens da barra e do "Mais" não informam o item atual a leitores de tela (`aria-current`);
- a rota `reports-stock-movements` não tem breadcrumb no topo.

## Decisões (confirmadas em 2026-11-29)

1. **SOS:** **fica onde está**, no topo do "Mais" (2 toques). Proposta de botão fixo no topo recusada.
2. **Refeição e hidratação:** atalho "Registrar refeição/hidratação" na tela inicial, apontando para `nutrition-intake-register`, visível para quem abre a rota (`admin`, `nurse`, `caregiver`, `nutritionist`). O caminho cai para **2 toques**. Não entra na barra, porque com Evoluções ela já tem 5 colunas, e a 6ª coluna foi removida antes justamente porque os rótulos ficavam cortados.
3. **Barra por papel** (até quatro destinos mais o "Mais", sem completar por obrigação):

| Papel | Barra |
|---|---|
| `admin`, `head_nurse`, `nurse`, `caregiver` | Início, Residentes, Evoluções, Medicamentos, Mais (sem mudança) |
| `kitchen` | Início, Cozinha (`nutrition-kitchen-map`), Mais |
| `nutritionist` | Início, Nutrição (`nutrition-dashboard`), Relatórios, Mais |
| `doctor` | Início, Contatos de emergência, Mais |
| `familiar` | Início, Mais |

   A configuração da barra lista os destinos possíveis em ordem de prioridade, e cada papel vê os que o helper de acesso permitir, até quatro. Não criar listas de papéis por item. Nutrição e Cozinha ocupam a mesma posição: aparece Nutrição para quem abre `nutrition-dashboard` e Cozinha para os demais que abrem `nutrition-kitchen-map` (a nutricionista também abre a cozinha, mas fica com Nutrição).
4. **Rótulo curto em 360 px:** usar um rótulo curto só na barra, com nova chave i18n (por exemplo, "Remédios" / "Meds"). A sidebar mantém "Medicamentos".

## Escopo

- Implementar as decisões 2 a 4.
- Agrupar o "Mais" como a sidebar (pedido em 2026-11-29): SOS no topo; bloco principal com Nutrição, Escalas e Relatórios; grupo "Administração" com Instituição, o subgrupo "Cadastros" (Funcionários, Usuários, Alas, Contatos de emergência) e Configurações. Itens, subgrupos e grupos sem acesso não aparecem.
- Subitem **"Registrar Hidratação / Refeição"** (`nutrition-intake-register`) logo abaixo de Nutrição, no "Mais" e na sidebar (pedido em 2026-11-29). Na sidebar, Nutrição vira grupo com "Visão Geral" e esse subitem; para quem não abre o registro (cozinha), continua um link simples. Na tela de registro, só o subitem fica marcado como atual.
- "Sair" sempre visível no "Mais": no cabeçalho do painel, ao lado do botão de fechar, ou num rodapé fixo fora da área que rola.
- `aria-current="page"` no item ativo da barra e do "Mais".
- Breadcrumb de `reports-stock-movements` no `AppTopbar`, no grupo Relatórios, igual a `reports-stock`.
- Textos novos com paridade pt-BR/en.

## Testes (Vitest)

- Atalho de refeição/hidratação na tela inicial: aparece só para quem abre `nutrition-intake-register`.
- Barra por papel: para cada um dos 8 papéis, os itens e a ordem batem com a tabela da decisão 3, nunca passam de 4 destinos mais o "Mais".
- "Sair" fica fora do contêiner que rola.
- Subitem de registro: aparece para admin, nurse, caregiver e nutritionist, logo depois de Nutrição; some para kitchen; é o único item atual na tela de registro. Na sidebar, o grupo Nutrição abre sozinho nas rotas de Nutrição.
- Grupos do "Mais": ordem igual à da sidebar para admin, e grupos ou subgrupos vazios somem (caregiver, familiar, kitchen).
- `aria-current` no item ativo.
- Breadcrumb do relatório de movimentações.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`. Conferir manualmente em 360×800 e 390×844 que nenhum rótulo da barra fica cortado.

## Critérios de aceite

- [ ] Refeição e hidratação em no máximo 2 toques a partir do início, e a lista de registro em 2 toques de qualquer tela (Mais → Registrar Hidratação / Refeição).
- [ ] Cozinha, nutrição e médico têm a própria área na barra.
- [ ] Nenhum rótulo cortado em 360 px e "Sair" visível sem rolar.
- [ ] O "Mais" tem os mesmos grupos e a mesma ordem da sidebar.

## Fora do escopo

- Confirmação ou desfazer ao checar uma dose (é regra clínica, fica para uma task própria).
- Foco preso e semântica de diálogo no "Mais" (`role="dialog"`, `aria-modal`, devolução de foco).
- Variante de navegação para tablet.
- Testes e2e da matriz de papéis.
