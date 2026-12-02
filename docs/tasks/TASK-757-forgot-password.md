# TASK-757 — Recuperar a senha pela tela de login

**Status:** Planejada.\
**Branch:** `feature/TASK-757-forgot-password`\
**Depende de:** envio de e-mail configurado e validado para disponibilizar o fluxo em produção.\
**Referências:** `web/src/modules/auth/views/LoginView.vue`, `api/config/auth.php`, `api/.env.example`, `api/routes/api.php`.

## Contexto

O link **Esqueci minha senha** aparece no login, mas o clique não inicia a recuperação. O backend já tem configuração para tokens de redefinição. O ambiente de exemplo usa o mailer de log.

## Escopo

- Ligar o link do login a um formulário público de solicitação por e-mail. Exibir uma resposta genérica que não revele se o endereço está cadastrado e limitar a frequência das solicitações.
- Usar o mecanismo de tokens do Laravel. Enviar o link para a URL pública configurada da Web, com token temporário e de uso único. Exibir o formulário de nova senha e confirmação.
- Ao redefinir com sucesso, revogar os tokens de acesso da conta e orientar a pessoa a entrar novamente. Localizar formulários e mensagens em pt-BR e en.
- Documentar a configuração necessária de e-mail e da URL pública. Validar a entrega em ambiente de homologação antes da publicação.

## Critérios de aceite e testes

- [ ] O fluxo parte do login e chega à tela de nova senha pelo link enviado.
- [ ] E-mails cadastrados e desconhecidos recebem a mesma resposta pública. Solicitações repetidas são limitadas.
- [ ] Token inválido, expirado ou reutilizado não altera a senha. Com token válido, a senha nova permite login, a antiga falha e tokens anteriores são revogados.
- [ ] Pest cobre os casos de recuperação com envio simulado. Vitest cobre navegação, envio, feedback e paridade. A entrega real do e-mail é verificada separadamente.

**Fora do escopo:** troca de senha com sessão ativa e redefinição administrativa.
