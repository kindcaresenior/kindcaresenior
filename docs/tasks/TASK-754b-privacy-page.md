# TASK-754b — Página pública de Privacidade

**Status:** Planejada — decisões tomadas, pronta para iniciar.
**Branch:** `feature/TASK-754b-privacy`
**Referências:** [texto sugerido](assets/TASK-754b-privacy-draft.md), [TASK-754a](completed/TASK-754a-terms-of-use-page.md) (módulo `legal`, `LegalPageLayout`), [TASK-777](completed/TASK-777-agpl-license.md) (variáveis `VITE_*` no deploy), [TASK-778](TASK-778-self-hosted-fonts.md) (fontes locais).

## Contexto

O rodapé da landing mostra **Privacidade** sem link. Os Termos de Uso (TASK-754a) já estão em `/termos`; a seção 4 deles (dados pessoais e LGPD) ainda não cita a Política de Privacidade.

O texto em português está em [`assets/TASK-754b-privacy-draft.md`](assets/TASK-754b-privacy-draft.md), revisão de 09/12/2026. Cada afirmação foi conferida no código nessa data. Ele descreve o modelo atual: o sistema é instalado no servidor de cada ILPI, que é a controladora dos dados; os autores não têm acesso a eles.

## Decisões (08/12/2026)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Identificação da instituição na seção 1 | **A** — cada instalação configura nome da instituição, e-mail de privacidade e encarregado (nome e e-mail). O item 1.3 aparece sempre: linha sem valor não aparece; sem nenhum valor, ele mostra a frase genérica indicada no rascunho, e vale a orientação da 1.4. |
| D2 | Prazo da auditoria e dos endereços IP | **A** — sem exclusão automática; a instituição define o prazo (7.4 e 7.5). |
| D3 | Google Fonts | Fontes servidas pela própria instalação, em tarefa própria: **TASK-778**. |
| D4 | Idiomas | **A** — pt-BR e en, prevalece o português (11.2), como nos Termos. |

## Escopo

- Criar `/privacidade` (`name: "privacy"`), com `meta: { requiresAuth: false, allowAuthenticated: true }`, fora do shell, no módulo `web/src/modules/legal` e com o `LegalPageLayout`.
- Texto em `legal/messages.ts` (pt-BR e en), na mesma estrutura dos Termos (`parts`/`sections`/`clauses`), sem `v-html`. Revisão e aviso de rascunho em `constants.ts` (`PRIVACY_REVISION` = 09/12/2026, a data do rascunho, e `PRIVACY_IS_DRAFT`). O nome do produto entra como `@:{'common.brand'}`, como nos Termos.
- **Versão em inglês:** traduzida por quem implementa, a partir do rascunho em português; a tradução entra na revisão do PR. Os links para a LGPD e a ANPD continuam apontando para as fontes oficiais em português.
- **Links nas cláusulas:** hoje o `TermsView.vue` só liga uma cláusula ao `AGPL_URL`. A Política tem vários destinos (LGPD, ANPD, Google, `/termos`) e a 4.4 dos Termos aponta para uma rota interna. Generalizar o mecanismo: cada cláusula com link informa o destino, externo (`<a>` com `target="_blank"` e `rel="noopener noreferrer"`) ou interno (`RouterLink` por nome de rota), ainda sem `v-html`. Os Termos passam a usar o mesmo mecanismo.
- **Tabela do 3.1:** a tabela dos Termos tem colunas fixas (papel e acesso). Generalizar para colunas definidas no catálogo, ou criar uma tabela própria para as três colunas do 3.1 (categoria, exemplos, classificação).
- **D1 — dados da instituição:** variáveis do frontend, no mesmo modelo do `VITE_SOURCE_CODE_URL` (TASK-777):
  - `VITE_PRIVACY_CONTROLLER_NAME`, `VITE_PRIVACY_CONTACT_EMAIL`, `VITE_PRIVACY_DPO_NAME`, `VITE_PRIVACY_DPO_EMAIL`;
  - declaradas em `web/src/vite-env.d.ts`, documentadas em `web/.env.example`, `deploy/deploy.env.example` e `deploy/README.md`, e exportadas por `deploy/web/deploy.sh` quando definidas;
  - os e-mails viram links `mailto:`; os valores são texto puro, nunca HTML;
  - os valores entram no build: mudar a instituição ou o encarregado exige compilar o frontend de novo. Dizer isso no `deploy/README.md`.
- **D3 — seção 9.3 (Google Fonts):** incluir o aviso nos dois idiomas enquanto a versão do frontend entregue à instalação carregar recursos do Google Fonts. Na mesma versão que passar a servir as fontes pela própria instalação (TASK-778), remover o item 9.3, renumerar o item seguinte e retirar do item 6.6 a frase que remete às fontes e aos ícones ("Para as fontes e os ícones das páginas, veja a seção 9.").
- Links: **Privacidade** no rodapé da landing vira link para `privacy`; nos Termos, a seção 4 ganha uma cláusula 4.4 ("O tratamento de dados pelo sistema está descrito na Política de Privacidade.", com link), atualizando a data de revisão dos Termos; a Política (introdução) liga de volta para `/termos`. No rodapé do dashboard, o item **Privacidade** (`Home.vue`, hoje `href="#"`) vira `RouterLink` para `privacy`, como foi feito com os Termos. Remover o comentário provisório do rodapé em `LandingView.vue`.
- Atualizar o `AGENTS.md` (rotas públicas e exceção `allowAuthenticated`).

## Critérios de aceite

- [ ] O link **Privacidade** dos rodapés da landing e do dashboard abre `/privacidade`; os Termos e a Política se ligam um ao outro.
- [ ] Visitantes e usuários logados abrem a página sem redirecionamento, fora do shell, no topo da página.
- [ ] A página mostra o texto em pt-BR e en, com aviso de rascunho e data da revisão.
- [ ] Com as variáveis configuradas, a seção 1 mostra instituição, contato e encarregado; sem elas, o item 1.3 mostra a frase genérica; linhas vazias não aparecem; o encarregado aparece com nome e e-mail ou só com o valor configurado, sem vírgula sobrando.
- [ ] Nenhuma cláusula afirma comportamento que o sistema não tem.
- [ ] Testes de navegação, paridade de idiomas e marca passam.

**Fora do escopo:** reescrever os Termos de Uso (exceto a cláusula 4.4, a data de revisão e o mecanismo de links), banner de cookies, fluxo automatizado de pedidos do titular, limpeza automática da auditoria (D2) e a troca das fontes (TASK-778).
