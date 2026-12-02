# TASK-754b — Página pública de Privacidade

**Status:** Planejada — aguardando conteúdo.
**Branch:** `feature/TASK-754b-privacy`

## Escopo

- Criar `/privacidade` (`name: "privacy"`) com acesso para visitantes e usuários logados, fora do menu do app.
- Renderizar o conteúdo fornecido para revisão. Se for um rascunho, identificá-lo claramente na página. Identidade do responsável pelos dados, contatos e demais informações sobre tratamento entram conforme o conteúdo confirmado.
- Transformar o texto **Privacidade** no rodapé da homepage em link para a rota.
- Manter os rótulos da interface nos catálogos pt-BR e en. Documentar se a política terá uma única versão ou versões traduzidas.

## Critérios de aceite

- [ ] O link **Privacidade** do rodapé abre `/privacidade`.
- [ ] Visitantes e usuários logados abrem a página sem redirecionamento.
- [ ] A página mostra o texto fornecido e identifica a versão como rascunho quando aplicável.
- [ ] Testes de navegação e paridade de idiomas passam.

**Fora do escopo:** termos de uso, banner de cookies e fluxo automatizado de pedidos do titular.
