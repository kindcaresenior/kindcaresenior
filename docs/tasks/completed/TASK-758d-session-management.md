# TASK-758d — Gerenciar as próprias sessões

**Status:** Concluída (na `develop`, `f74d7e6`). Decisões na [TASK-758](../TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758d-session-management`\
**Depende de:** [TASK-758c](TASK-758c-session-security.md), que deixa a API somente por token e define quais sessões são válidas.\
**Referências:** `api/app/Http/Controllers/Auth/LoginController.php`, `api/app/Services/UserService.php`, `web/src/modules/settings/SettingsView.vue`, `web/src/modules/settings/components/ChangePasswordCard.vue`.

## Contexto

A pessoa pode estar conectada em vários dispositivos, mas não vê quais. Só consegue encerrar os outros trocando a senha. O token guarda data de criação e último uso, e o nome é sempre `web`: não há como distinguir um dispositivo do outro.

## Escopo

### API

- **Identificação:** gravar no login o navegador e o sistema informados pelo dispositivo (`User-Agent`, limitado em tamanho), em coluna nova e opcional de `personal_access_tokens`. Não guardar IP nem localização: são dados pessoais a mais e, atrás de proxy, o IP pode estar errado.
- **`GET /api/me/sessions`:** sessões válidas da própria conta, com id, dispositivo, data do login, último uso e qual é a atual (o token da própria requisição). Nunca devolver o token nem o hash.
- **`DELETE /api/me/sessions/{id}`:** encerra uma sessão da própria conta. Id de outra conta ou inexistente responde 404. A sessão atual responde 422: para ela existe **Sair**.
- **`DELETE /api/me/sessions`:** encerra todas, menos a atual.

### Web

- Cartão **Sessões ativas** em Configurações, para todos os papéis: dispositivo em texto simples ("Chrome no Windows"), data do login, último uso e a marca **Este dispositivo**. Sem identificação, mostrar "Dispositivo não identificado", como nas sessões anteriores a esta tarefa.
- **Encerrar** em cada sessão e **Encerrar todas as outras**, sempre com confirmação que diga o que será desconectado.
- Orientar a trocar a senha se a pessoa não reconhecer uma sessão.
- O nome do dispositivo sai de uma função própria e simples, sem dependência nova. Textos em pt-BR e en.

### Regra: nada é encerrado sem a pessoa pedir

Entrar em outro dispositivo nunca desconecta os demais. As exceções são de segurança e já existem:

- vencimento da sessão (TASK-758c);
- redefinição da senha pelo link, que encerra todas (TASK-757);
- troca da senha em Configurações, que encerra as outras e avisa isso no cartão (TASK-756);
- conta desativada pelo administrador (TASK-739).

A troca de senha pelo administrador não encerra sessões hoje. É a decisão em aberto da [TASK-758](../TASK-758-login-code-after-failure.md).

## Critérios de aceite e testes

- [x] A lista mostra só as sessões válidas da própria conta e marca a atual. Token e hash não aparecem.
- [x] Entrar em um segundo dispositivo mantém o primeiro conectado, e os dois aparecem na lista.
- [x] Encerrar uma sessão desconecta só aquela, que recebe 401 na ação seguinte. Encerrar todas as outras preserva a atual.
- [x] Sessão de outra conta responde 404 e continua ativa. A atual responde 422. Visitante recebe 401.
- [x] Nada é encerrado sem confirmação na tela.
- [x] Pest e Vitest cobrem os casos, o nome dos dispositivos mais comuns e a paridade de idiomas.
- [x] Conferência no navegador, com duas sessões da mesma conta, em desktop e celular.

**Fora do escopo:** localização, IP, aviso por e-mail de novo acesso, dispositivos confiáveis e administrador ver ou encerrar sessões de outras pessoas.
