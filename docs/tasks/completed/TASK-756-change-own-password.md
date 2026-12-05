# TASK-756 — Alterar a própria senha em Configurações

**Status:** Concluída (na `develop`, `d101b01`).\
**Branch:** `feature/TASK-756-change-own-password`\
**Depende de:** nada.\
**Referências:** `web/src/modules/settings/SettingsView.vue`, `web/src/shared/errors.ts`, `api/routes/api.php`, `api/app/Http/Controllers/Auth/LoginController.php`, `docs/modules/usuarios-e-funcionarios.md`, `AGENTS.md`.

## Contexto

A tela de Configurações não oferece uma forma de a pessoa autenticada alterar a própria senha.

## Decisões

- **Limite de tentativas:** a rota usa `throttle:6,1`, como o login. Sem ele, quem pegar uma sessão aberta pode testar senhas à vontade.
- **Senha repetida:** a nova senha deve ser diferente da atual.

## Escopo

### API

- Criar `PUT /api/me/password` no grupo autenticado (`auth:sanctum` + `EnsureActiveUser`). A conta é sempre a da sessão: não há id na URL nem no corpo, e por isso não há Policy.
- Validar em um FormRequest:

  | Campo | Regras |
  |---|---|
  | `current_password` | `required`, `string`, `current_password` |
  | `password` | `required`, `string`, `min:8`, `confirmed`, `different:current_password` |
  | `password_confirmation` | conferido por `confirmed` |

  Manter esses nomes. O Laravel não remove espaços das pontas nesses três campos, mas removeria em `new_password`: a senha gravada ficaria diferente da digitada e o login falharia.
- Senha atual incorreta responde **422**, nunca 401: o cliente HTTP da Web encerra a sessão em qualquer 401.
- Gravar a senha pelo model (o cast `hashed` do `User` gera o hash; não usar `Hash::make`) e, na mesma transação, revogar os demais tokens da conta, preservando o da requisição.
- Dentro dessa transação, bloquear o registro do usuário e conferir de novo a senha atual. De duas trocas simultâneas, só a primeira vale; a outra recebe 422 em `current_password`.
- Recusar com 422 em `password` uma nova senha que o Laravel reconheça como hash (`Hash::isHashed`). O cast `hashed` a gravaria sem gerar o hash, e o login falharia, ou lançaria erro 500.
- Responder 200 com `message` em inglês, sem dados da conta.

### Web

- Criar o cartão "Alterar senha" em um componente próprio do módulo `settings` (ex.: `components/ChangePasswordCard.vue`), exibido a todos os papéis, com o visual do cartão de idioma.
- Campos: senha atual, nova senha e confirmação, com `autocomplete` `current-password` e `new-password`.
- Cada campo tem um botão (olho) para mostrar ou ocultar a senha. Após sucesso, as senhas voltam a ficar ocultas.
- Ocultar o olho nativo do Edge (`::-ms-reveal`) nesses campos e no do login, que já tem o próprio botão.
- Avisar a divergência da confirmação durante a digitação. O botão de envio só fica ativo quando a nova senha e a confirmação estão preenchidas e iguais. A API devolve esse erro em `password`, não em `password_confirmation`.
- Mostrar os erros 422 no campo correspondente e os demais (inclusive 429) em um aviso do cartão. Após sucesso, mostrar a confirmação e limpar os campos. A pessoa continua conectada.
- Textos em `settings/messages.ts`, em pt-BR e en. Em `common.fields`, incluir `current_password`.
- Em `shared/errors.ts`, traduzir "The password is incorrect.", "The password field and current password must be different." e "The password must not be a password hash.". Sem isso, cairiam em "Verifique o campo…".

### Documentação

- Registrar a regra em `docs/modules/usuarios-e-funcionarios.md`.

## Critérios de aceite e testes

- [x] Usuário autenticado com senha atual correta consegue trocar a senha. A antiga deixa de funcionar e a nova funciona no login, inclusive com espaços nas pontas.
- [x] Senha atual incorreta, confirmação divergente, nova senha com menos de 8 caracteres ou igual à atual respondem 422 e não alteram a senha nem os tokens.
- [x] Se outra requisição trocar a senha depois da validação, a troca responde 422 e não altera a senha nem os tokens.
- [x] Nova senha em formato de hash (mesma configuração, outro custo ou outro algoritmo) responde 422 e não altera a conta.
- [x] Visitante recebe 401. A sétima tentativa em um minuto recebe 429.
- [x] Um id de outra conta enviado no corpo é ignorado: a senha e os tokens da outra conta não mudam.
- [x] Após a troca, o token da requisição continua válido e os demais tokens da conta são revogados. O teste usa tokens reais (`createToken` + `withToken`), pois `actingAs` não grava token no banco.
- [x] O cartão aparece para admin e para os demais papéis. Os parâmetros globais continuam restritos ao admin.
- [x] Pest cobre autenticação, validação, limite, troca e revogação. Vitest cobre envio, mostrar/ocultar senha, aviso de divergência, ativação do botão, erros por campo, aviso geral, limpeza após sucesso, tradução das mensagens novas e paridade de idiomas.
- [x] `SettingsView.test.ts` continua passando. Os testes atuais pegam o primeiro `form` e o primeiro `button[type=button]` da tela, e um deles exige que não haja formulário para quem não é admin: trocar por seletores `data-test`, sem perder o que cada teste verifica.

**Fora do escopo:** recuperação por e-mail (TASK-757), redefinição administrativa, mudança na regra de senha das outras telas e aviso por e-mail após a troca.
