# TASK-754a — Página pública de Termos de Uso

**Status:** Planejada — aguardando conteúdo.
**Branch:** `feature/TASK-754a-terms-of-use`

## Escopo

- Criar `/termos` (`name: "terms"`) com acesso para visitantes e usuários logados, fora do menu do app.
- Renderizar o conteúdo fornecido para revisão. Se for um rascunho, identificá-lo claramente na página. A licença só entra no texto após confirmação.
- Transformar o texto **Termos de Uso** no rodapé da homepage em link para a rota.
- Manter os rótulos da interface nos catálogos pt-BR e en. Documentar se o conteúdo dos termos terá uma única versão ou versões traduzidas.

## Critérios de aceite

- [ ] O link **Termos de Uso** do rodapé abre `/termos`.
- [ ] Visitantes e usuários logados abrem a página sem redirecionamento.
- [ ] A página mostra o texto fornecido e identifica a versão como rascunho quando aplicável.
- [ ] Testes de navegação e paridade de idiomas passam.

**Fora do escopo:** política de privacidade, escolha de licença e aceite obrigatório no login.
