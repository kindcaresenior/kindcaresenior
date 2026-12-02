# TASK-756 — Alterar a própria senha em Configurações

**Status:** Planejada.\
**Branch:** `feature/TASK-756-change-own-password`\
**Depende de:** nada.\
**Referências:** `web/src/modules/settings/SettingsView.vue`, `api/routes/api.php`, `AGENTS.md`.

## Contexto

A tela de Configurações não oferece uma forma de a pessoa autenticada alterar a própria senha.

## Escopo

- Criar uma ação autenticada que altere a senha somente da conta da sessão. O corpo da requisição recebe senha atual, nova senha e confirmação.
- Conferir a senha atual e aplicar à nova senha as regras de senha já usadas pelo projeto. Gravar somente o hash. Após sucesso, revogar os demais tokens de acesso e preservar a sessão atual.
- Adicionar o formulário em Configurações para todos os papéis autenticados, com mensagens pt-BR e en, feedback de erro e sucesso e limpeza dos campos após sucesso.

## Critérios de aceite e testes

- [ ] Usuário autenticado com senha atual correta consegue trocar a senha. A antiga deixa de funcionar e a nova funciona no login.
- [ ] Senha atual incorreta, confirmação divergente ou senha inválida não alteram a conta. Visitante recebe 401.
- [ ] O fluxo não permite alterar a senha de outra conta. Os demais tokens da conta são revogados.
- [ ] Pest cobre autenticação, validação e troca. Vitest cobre envio, feedback e paridade de idiomas.

**Fora do escopo:** recuperação por e-mail e redefinição administrativa.
