# TASK-781b — Aceite dos Termos de Uso no primeiro acesso

**Status:** Concluída (na `develop`, `517de16`). Depende da [TASK-781a](TASK-781a-temporary-password.md). O aceite só passa a ser exigido quando os Termos forem publicados como versão final.
**Branch:** `feature/TASK-781b-terms-acceptance`
**Visão geral:** [TASK-781](../TASK-781-account-first-access.md) (D4, D10, D17).
**Referências:** `web/src/modules/legal/constants.ts` (`TERMS_REVISION`), `web/src/modules/legal/views/TermsView.vue` e testes, `web/src/modules/legal/messages.ts` (texto da Política), middleware e tela da 781a, `api/bootstrap/app.php` (proxies confiáveis), [TASK-754a](TASK-754a-terms-of-use-page.md), [TASK-754b](TASK-754b-privacy-page.md).

## Contexto

Os Termos estão em `/termos` com uma data de revisão definida no frontend e marcados como rascunho, e ninguém registra o aceite. Esta task cria o registro, leva a revisão para a API e pede o aceite no primeiro acesso.

## Escopo — API

1. **Revisão publicada** em código da API (não no `.env`: o texto é do produto), por exemplo `config/legal.php`: `terms.revision` (data), `terms.final` (boolean; `false` enquanto for rascunho) e `terms.content_hashes` (SHA-256 do texto aprovado, um por idioma).
2. **Endpoint público** `GET /api/legal/terms` → `{ revision: "2026-12-09", final: false }`. Só esses dados, sem nada da conta.
3. **Tabela `terms_acceptances`:** `id`, `user_id` (FK, `cascadeOnDelete`), `terms_revision` (date), `locale` (idioma do texto exibido), `content_hash` (SHA-256 do texto exibido), `accepted_at` (timestamp), `ip_address` (string, nulo), `user_agent` (até 255 caracteres, nulo), `created_at`. Sem `updated_at` e sem endpoint de alteração ou exclusão: o registro é imutável. Índice único (`user_id`, `terms_revision`). O registro continua enquanto o cadastro existir, inclusive desativado ou excluído logicamente (o app só faz exclusão lógica de usuários); o `cascadeOnDelete` só age numa exclusão física.
4. **IP correto:** configurar os proxies confiáveis (`trustProxies` no `bootstrap/app.php`, por variável do `.env`), para não gravar o IP do proxy nem aceitar `X-Forwarded-For` de qualquer origem. Documentar em `deploy/` e no `.env.example`.
5. **Pendência** `terms_acceptance` em `pending_actions` **só quando `terms.final = true`** e não houver aceite da revisão atual. Middleware da 781a: 403 `terms_acceptance_required`, depois de `password_change_required`.
6. **Aceitar:** `POST /api/terms/accept` (autenticado, liberado pelo middleware) com `{ revision, locale, content_hash }` do texto exibido. Grava só se a revisão for a atual e final e o hash for o do texto aprovado para aquele idioma; senão 422 (`terms_revision_mismatch`). Aceitar de novo a mesma revisão não duplica.
7. Model `TermsAcceptance`, relação `User::termsAcceptances()`, regra no Service, controller fino.

## Escopo — Web

1. **Texto com a própria revisão.** O texto dos Termos continua no catálogo do frontend, acompanhado da identificação da revisão daquele texto (`TERMS_REVISION`, ao lado do texto em `modules/legal`). `TERMS_IS_DRAFT` sai: o aviso de rascunho passa a depender de `final`, vindo de `GET /api/legal/terms`.
2. **Hash do texto.** O frontend calcula o SHA-256 do texto exibido no idioma atual (Web Crypto, sobre uma forma canônica definida na task, por exemplo as chaves e valores do catálogo em ordem). Um teste Vitest calcula o mesmo hash e falha se o texto mudar sem atualizar a revisão e os hashes; os mesmos hashes vão para `config/legal.php` no mesmo PR, e uma checagem simples no CI compara os dois lados.
3. **Divergência.** Se a revisão do texto exibido for diferente da publicada pela API (por exemplo, uma aba aberta com o frontend anterior), a página `/termos` avisa que há versão nova, e a tela de primeiro acesso bloqueia o aceite e pede para recarregar.
4. **Tela `/primeiro-acesso`**, seção "Termos de Uso": caixa desmarcada "Li e aceito os Termos de Uso", link para `/termos` (nova aba) e link para a Política de Privacidade, sem caixa para a Política. O botão só habilita com a caixa marcada. Com as duas pendências, conclui na ordem senha → Termos.
5. Interceptor e store tratam `terms_acceptance_required` como na 781a.
6. **Política de Privacidade:** novo trecho dizendo que o aceite dos Termos registra conta, revisão, idioma e identificação do texto, data e hora, IP e navegador, para comprovar o aceite e apoiar a segurança; que o IP pode não identificar a pessoa (VPN, proxy, rede compartilhada); e que o registro é mantido enquanto o cadastro existir, inclusive desativado ou excluído do sistema, respeitando as finalidades e prazos aplicáveis pela LGPD (mesmo modelo do item 7.4). A data acompanha a revisão do texto. O item 7.6 integra a revisão de 9 de dezembro de 2026, data já exibida pela Política no dia da alteração.

## Critérios de aceite

- [x] Com `terms.final = false`, ninguém recebe a pendência e `/termos` mostra o aviso de rascunho.
- [x] Com `terms.final = true`, quem não aceitou a revisão atual cai em `/primeiro-acesso` (só a seção dos Termos, se a senha já foi trocada) e as outras chamadas respondem 403 `terms_acceptance_required`.
- [x] Aceitar grava revisão, idioma, hash do texto, data, IP real (atrás do proxy configurado) e `User-Agent`; aceitar de novo não duplica; não há como alterar o registro pela API.
- [x] Frontend antigo (revisão do texto diferente da publicada): a tela bloqueia o aceite e pede para recarregar; um `POST` forçado com revisão ou hash antigos responde 422.
- [x] Nova revisão faz todos voltarem a ter a pendência; os aceites antigos continuam.
- [x] `POST /terms/accept` com revisão diferente da atual, ou com Termos em rascunho, responde 422.
- [x] `/termos` mostra a revisão do texto e o estado (final ou rascunho) vindo da API; `GET /api/legal/terms` não exige sessão e não devolve dados da conta.
- [x] Mudar o texto dos Termos sem atualizar a revisão e os hashes faz um teste falhar.
- [x] Testes Pest (endpoint público, pendência, middleware, aceite, unicidade, IP com proxy confiável e não confiável) e Vitest (página `/termos`, tela, guard, interceptor); paridade de idiomas.
- [x] Política de Privacidade atualizada; `docs/modules/usuarios-e-funcionarios.md` de "Planejada" para "Implementada".

**Fora do escopo:** consentimento para a Política de Privacidade, registro de recusa, aceite por familiar, texto dos Termos no banco, publicação da versão final dos Termos (é decisão do produto, feita à parte).
