# TASK-767 — Confirmação de senha do usuário e rodapé do painel

**Status:** Implementada, para review. Item 2: os links ficam (decisão de 05/12/2026).\
**Branch:** `fix/TASK-767-user-password-and-dashboard-footer`

Dois ajustes pequenos do frontend, encontrados ao conferir o guia de uso ([TASK-755c](TASK-755c-guide-content.md)).

## Itens

### 1. Senha salva sem confirmação

**Problema:** em **Usuários**, ao cadastrar ou trocar a senha, deixar "Confirmar senha" vazio salva a senha sem conferência. `UserFormView.vue` só compara os dois campos quando ambos estão preenchidos, e a API não exige a confirmação. Um erro de digitação passa, e a pessoa não consegue entrar.

**Correção:** quando houver senha, a confirmação precisa ser igual, inclusive se estiver vazia. O erro aparece no campo ao salvar. Na edição, deixar os dois vazios continua mantendo a senha atual.

A ficha de funcionário já faz essa conferência em "Redefinir senha".

### 2. Links vazios no rodapé do painel

**Problema:** no rodapé do **Dashboard** (`Home.vue`), "Privacidade", "Termos de Serviço" e "Suporte" apontam para `#` e só levam ao topo da página.

**Decisão (05/12/2026):** nenhuma das opções. Os três links ficam como estão, para não perder a referência até existirem as páginas da TASK-754a e da TASK-754b e um destino para "Suporte".

Opções avaliadas:

| Opção | O que faz |
|---|---|
| **A (recomendada)** | Remover os três agora. "Privacidade" e "Termos" voltam com as páginas da [TASK-754a](TASK-754a-terms-of-use-page.md) e da [TASK-754b](TASK-754b-privacy-page.md). Para ajuda, já existe o ícone **?** no topo. |
| **B** | Como A, mas "Suporte" vira um link para `/ajuda`. |

## Implementação (05/12/2026)

- **Item 1:** em `UserFormView.vue`, uma senha nova precisa de confirmação igual.
  - Com a confirmação vazia, aparece "Repita a senha para confirmar.". Diferente, aparece "As senhas não coincidem". Nos dois casos a API não é chamada.
  - Na edição, deixar os dois campos vazios mantém a senha atual.
  - Testes em `UserFormView.test.ts`. O guia já pedia para repetir a senha em "Confirmar senha" e não mudou.
- **Item 2:** sem mudança, pela decisão acima.

## Critérios de aceite

- [x] Cadastrar ou trocar a senha com a confirmação vazia ou diferente mostra o erro e não chama a API.
- [x] Editar um usuário sem tocar nas senhas continua funcionando.
- ~~Nenhum link do rodapé do painel aponta para `#`.~~ Fora, pela decisão do item 2.
- [x] Textos sem uso saem dos catálogos pt-BR e en. Nenhum ficou sem uso; entrou `confirmRequired` nos dois idiomas.
- [x] Vitest, lint e build passam.
