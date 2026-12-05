# TASK-751 — URL do repositório na página inicial

**Status:** Concluída (mergeada na `develop`, `01c9642`; publicada em produção junto com a TASK-753).\
**Branch:** `fix/TASK-751-landing-repository-url` (o mesmo PR inclui a [TASK-752](TASK-752-landing-fixes.md)).\
**Depende de:** nada.\
**Origem:** relatório da [TASK-744](TASK-744-hardcoded-text-audit.md), seção 5, e exceção da varredura de script ([TASK-746](TASK-746-script-text-scan-rules.md)).\
**Referências:** `web/src/modules/landing/views/LandingView.vue` (`GITHUB_URL`), `web/src/modules/landing/__tests__/LandingView.test.ts`, `web/src/vite-env.d.ts`, `web/.env.example`, `deploy/web/deploy.sh`, `deploy/lib.sh`, `web/src/test/literal-scan.test.ts` (`SCRIPT_TEXT_EXCEPTIONS`).

## Contexto

A página inicial pública (`/`) tem **cinco links "GitHub"**: menu do topo, menu do celular, botão do topo da página, bloco de chamada e rodapé. Todos apontam para a constante:

```ts
// Placeholder até definir a URL definitiva do repositório no GitHub
const GITHUB_URL = "<AJUSTAR: URL do repositório no GitHub>";
```

O valor não aparece como texto, mas vai para o `href`. Hoje, clicar em qualquer um dos cinco links abre uma nova aba em um endereço relativo inválido do próprio site; a landing original continua aberta. Esse comportamento já está **em produção**. A varredura da TASK-746 mantém o texto como exceção até esta decisão.

## Opções

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Fixar a URL no código** | `GITHUB_URL = "https://github.com/…"` | Mínimo | Trocar a URL exige um deploy novo; e se o repositório não for público, o link leva a uma página 404 do GitHub |
| **B. URL por variável de ambiente, links ocultos sem ela (recomendada)** | `VITE_REPOSITORY_URL` no `.env` (e no `.env.example`, comentada). Sem valor, os cinco links **não aparecem**; com valor, apontam para ela | Nenhum link quebrado enquanto a URL não existir; cada ambiente tem a sua; a constante provisória sai do código | Precisa definir a variável no build de produção (`deploy/web/deploy.sh` já passa `VITE_API_URL`; a nova entra igual) |
| **C. Remover os links** | Tira os cinco links e os textos do catálogo | Simples | Perde o atalho para o repositório, se ele vier a ser público |

## Decisão

**Opção B escolhida.** A URL definitiva ainda não foi informada: até ela entrar em `deploy/deploy.env` (ou `web/.env`), os links ficam ocultos.

## Escopo (se a decisão for B)

- `LandingView.vue`:
  - lê `import.meta.env.VITE_REPOSITORY_URL` dentro de `<script setup>`, a cada montagem, para permitir a configuração do ambiente nos testes;
  - sem valor (vazio ou ausente), não mostra os cinco links;
  - em layouts onde o link divide espaço (botões do topo e do bloco de chamada), o outro botão continua alinhado.
- `web/.env.example`: `VITE_REPOSITORY_URL=` com um comentário.
- `web/src/vite-env.d.ts`: declarar `VITE_REPOSITORY_URL` opcional em `ImportMetaEnv`.
- `deploy/web/deploy.sh`: repassa `VITE_REPOSITORY_URL` ao build, se estiver em `deploy.env`, do mesmo jeito que `VITE_API_URL`. `deploy/lib.sh` já carrega esse arquivo. Documentar em `deploy/README.md` e em `deploy/deploy.env.example`.
- `literal-scan.test.ts`: remover a exceção de `LandingView.vue`.

## Testes (Vitest)

- Sem `VITE_REPOSITORY_URL`: nenhum link do GitHub aparece.
- Com `VITE_REPOSITORY_URL`: os cinco links apontam para ela, com `target="_blank"` e `rel="noopener"`.
- Usar `vi.stubEnv` antes de montar o componente em cada cenário e restaurar o ambiente após os testes.
- Varredura de script verde sem a exceção da landing.

## Critérios de aceite

- [x] Nenhum link da página inicial leva a um endereço inválido.
- [x] A URL vem do ambiente, e os links somem quando ela não está definida.
- [x] A exceção de `LandingView.vue` saiu da varredura.

## Fora do escopo

- Tornar o repositório público ou escolher a licença: decisão de produto, fora do código.
