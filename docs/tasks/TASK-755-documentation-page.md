# TASK-755 — Guia de uso: `/documentacao` e `/ajuda`

**Status:** Dividida em três recortes, para review.\
**Depende de:** [TASK-752](completed/TASK-752-landing-fixes.md) e [TASK-753](completed/TASK-753-landing-content.md), concluídas.

| Recorte | Entrega | Quem executa |
|---|---|---|
| [755a — Base do guia](TASK-755a-guide-foundation.md) | Rota pública, `/ajuda`, índice, componente de seção, links e testes, com a área Emergência como modelo | Agente principal |
| [755b — Capturas](TASK-755b-guide-screenshots.md) | Imagens da versão atual, com dados de demonstração, e o script que as gera | Agente principal |
| [755c — Conteúdo por área](TASK-755c-guide-content.md) | As outras seis áreas, em pt-BR e en | Agentes Haiku, um por área, com revisão do agente principal |

**Ordem:** a → b → c. Os links da página inicial só aparecem quando a 755c terminar, para não publicar um guia pela metade.

## Contexto

A página inicial não tem link para documentação, porque a página não existe. `/ajuda` só abre com login e mostra "Em desenvolvimento". O que há em `docs/` é técnico, escrito para quem desenvolve.

## Decisões

1. **Público:** quem usa o sistema na casa de repouso. Sem conteúdo para desenvolvedores e sem link para o repositório.
2. **`/ajuda`** mostra o mesmo guia dentro do app. Uma fonte só de conteúdo.
3. **O texto fica no catálogo de idiomas**, com um arquivo por área, em pt-BR e en. Sem dependência nova.
4. **Com imagens**, refeitas na versão atual e só com dados de demonstração. As capturas de 29/11 em `tmp/assets/capturas` servem só de referência: os menus mudaram depois (TASK-735 a TASK-737).
5. **Agentes Haiku** escrevem as áreas, cada um em uma cópia limpa do repositório, sem os arquivos `.env` e `deploy/deploy.env`. O agente principal confere cada texto contra o sistema antes de juntar.

## Fora do escopo

Documentação de API, busca no guia, vídeos, tutoriais interativos, perguntas frequentes, canal de suporte, privacidade e termos ([TASK-754a](TASK-754a-terms-of-use-page.md) e [TASK-754b](TASK-754b-privacy-page.md)).
