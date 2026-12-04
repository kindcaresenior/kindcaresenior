# TASK-758a — Código no login: fluxo básico

**Status:** Implementada, para review. Decisões na [TASK-758](TASK-758-login-code-after-failure.md).\
**Branch:** `feature/TASK-758a-login-code-basic`\
**Depende de:** [TASK-757](completed/TASK-757-forgot-password.md) e [TASK-758c](completed/TASK-758c-session-security.md) (API somente por token) na `develop`.\
**Referências:** `api/app/Http/Controllers/Auth/LoginController.php`, `api/routes/api.php`, `api/app/Services/PasswordRecoveryService.php`, `api/app/Services/UserService.php`, `web/src/modules/auth/views/LoginView.vue`, `web/src/modules/auth/api.ts`, `web/src/shared/stores/auth.ts`.

O menor fluxo completo. O que protege o código em si entra já aqui, pois não dá para acrescentar depois sem refazer: uso único, prazo, tentativas e um login aberto por conta.

## Escopo

### API

- **Ativação:** `LOGIN_CODE_ENABLED`, lida por `config()`, com padrão `false`. Desligada, o login funciona exatamente como hoje.
- **Chave do estado:** buscar a conta primeiro. Se existir, o bloqueio usa o **id da conta**, e contagem, login aberto e horário do último envio usam o **id e a versão da senha**. Só e-mail sem conta usa o hash do e-mail em minúsculas. O MariaDB trata como iguais grafias que geram hashes diferentes (`jose@` e `josé@`), e a chave pelo e-mail daria contadores separados à mesma conta.
- **Versão da senha:** hash SHA-256 do campo `password` da conta. Vem sempre do registro que o `Auth::validate` conferiu (`Auth::getLastAttempted()`), nunca de uma nova consulta: uma troca entre as duas leituras daria ao login antigo a versão da senha nova. Quando a senha muda, o estado antigo deixa de ser lido e vence sozinho. Uma operação em andamento que grave depois da mudança grava na versão antiga, sem efeito sobre a senha nova.
- **Contagem de erros** no Cache, também para e-mails desconhecidos. Só a senha errada conta. O total define por quanto tempo o código é exigido, a partir do último erro:

  | Erros | Código exigido por |
  |---|---|
  | 1 | 15 minutos |
  | 2 | 45 minutos |
  | 3 ou mais | 3 horas |

  O total fica guardado por 24 horas desde o último erro, mesmo depois que a exigência termina, e zera após login completo. Se fosse apagado junto com a exigência, uma tentativa a cada 15 minutos nunca passaria do primeiro nível.
- **Conferir a senha sem autenticar.** Com a ativação ligada, usar `Auth::validate` no lugar de `Auth::attempt`: confere a senha com o mesmo tempo mínimo de resposta, sem autenticar. O token é a única credencial e só é criado quando o login estiver completo.
- **`POST /api/login`:**

  | Situação | Resposta |
  |---|---|
  | Senha errada, e-mail desconhecido ou conta inativa | a mesma de hoje (422) |
  | Senha certa, sem código exigido | a mesma de hoje (200, `token` e `user`) |
  | Senha certa, com código exigido | 202 com `message`, `challenge` e `expires_in` (segundos), **sem token**, e o código vai por e-mail |
  | Senha certa, com um login por código já aberto, ou com código exigido e menos de 60 segundos após o último envio | o mesmo 422 da senha errada, com o mesmo corpo, sem e-mail, sem contar erro e sem mexer no login aberto |

- **Login aberto:** um registro por conta no Cache, com o hash do `challenge` (aleatório e opaco), o hash do código de 6 dígitos (`random_int` e `Hash::make`, o padrão do projeto), o prazo de 10 minutos e as tentativas. Enquanto ele existir, nenhum outro é criado para a conta, e o login sem código também não é aceito. Termina ao concluir, cancelar, errar cinco códigos, redefinir ou trocar a senha, ou vencer. Entre dois envios à mesma conta, esperar ao menos 60 segundos.
- **`POST /api/login/code`** (`challenge`, `code`): confere o código e o status da conta e responde como o login de hoje.
  - Toda recusa responde 422 com a mesma mensagem no campo `code` e o indicador `challenge_ended`. Nunca 401.
  - `challenge_ended: false`: código errado, e ainda há tentativas.
  - `challenge_ended: true`: o login aberto não vale mais, sem dizer a causa. Cobre o quinto erro, que o encerra, vencido, cancelado, já usado ou desconhecido, senha alterada e conta desativada.
- **`DELETE /api/login/code`** (`challenge`): cancela o login aberto. Responde 204 também para `challenge` desconhecido. O erro de senha continua contado, e a próxima entrada pede o código enquanto a exigência durar.
- **Mudar a senha**, por redefinição (TASK-757), em Configurações (TASK-756) ou pelo administrador, encerra o login aberto e começa a contagem do zero. A senha nova entra direto, sem esperar os 60 segundos. Isso decorre da versão da senha: esses fluxos não precisam limpar o Cache nem usar o bloqueio do login.
- **Mudança de senha durante o login:** o login guarda a versão da senha conferida. Ao emitir o token, com ou sem código, abrir uma transação, travar a linha do usuário (`lockForUpdate`, como a redefinição e a troca já fazem), conferir que a conta está ativa e que a versão da senha ainda é a mesma, e só então criar o token.
  - Se a mudança vier antes, o login é recusado. Se vier depois, a redefinição e a troca em Configurações revogam o token recém-criado. A troca pelo administrador hoje não revoga sessões, e este recorte não muda isso.
  - Obter o bloqueio do Cache antes da transação, nunca dentro dela.
- **Mudar o e-mail da conta** encerra o login aberto: ele pertence também ao endereço que recebeu o código, conferido de novo na emissão do token. O novo endereço recebe o próprio código, sem esperar os 60 segundos. Os erros de senha continuam contados. Voltar ao endereço anterior não reativa o código: cada troca grava um valor novo em `users.email_version`.
- **Operação mais lenta que o bloqueio:** ele vence em 30 segundos, para uma queda não prender a conta. Por isso, nada depende dele para estar correto. Cada gravação é uma operação atômica do Cache e não desfaz outra mais nova:
  - o login aberto é um bloqueio do Cache cujo dono é o próprio desafio, e só esse desafio consegue liberá-lo. Usar, cancelar ou esgotar um desafio antigo não afeta o seguinte;
  - o prazo do código é conferido de novo na transação que cria o token;
  - tentativas e erros de senha são contados por incremento. Cada duração da exigência tem a própria chave, e uma gravação atrasada não encurta a maior.
- **Sem concorrência:** conferir a senha e contar o erro, criar o login aberto, conferir o código e cancelar usam o mesmo `Cache::lock` por conta, do início da leitura até gravar ou apagar o registro e criar o token. Inclui o enfileiramento do e-mail e a limpeza se ele falhar. Para e-mail desconhecido, o bloqueio funciona igual. Quem não obtém o bloqueio em poucos segundos recebe 429, sem efeito.
- **Limite por IP** com o `throttle` do Laravel e contador próprio na rota do código.
- **E-mail** em português, pela conexão `transactional`, com conteúdo criptografado: código, prazo e orientação de trocar a senha se a pessoa não tentou entrar. Gravar o registro antes de enfileirar. Se o enfileiramento falhar, apagar o registro, registrar a falha sem o código e responder 503.
- FormRequest, Service e `UserResource`. Mensagens da API em inglês.

### Web

- Depois do 202, a tela de login mostra o campo do código (`inputmode="numeric"`, `autocomplete="one-time-code"`), avisa que o e-mail pode demorar e oferece **Voltar**, que cancela o login aberto e retorna à senha. Se o cancelamento falhar (429 ou rede), a etapa continua, com aviso, e a pessoa pode tentar de novo.
- Todo 422 da etapa da senha mostra "Usuário e/ou senha inválidos.", sem dica sobre a causa. Hoje a mensagem da API (`The provided credentials are incorrect.`) não está em `shared/errors.ts`, e a tela mostra o erro genérico: mapear, inclusive com a ativação desligada. **Esqueci minha senha** continua disponível.
- Código recusado com `challenge_ended: false`: manter a etapa e permitir outra tentativa. Com `true`, ou quando o prazo acabar na tela: voltar à senha com "Este código não vale mais. Entre de novo com a senha." e oferecer **Esqueci minha senha**. O `challenge` fica em `sessionStorage`, com o prazo, para recarregar a página sem perder a etapa do código. Apagar ao concluir, cancelar, encerrar ou vencer. A senha e o código nunca são guardados.
- Depois do código, seguir o mesmo caminho do login de hoje, inclusive o `redirect`.
- Textos em pt-BR e en e mensagens novas em `shared/errors.ts`.

### Documentação

- `docs/email.md`: variável e aviso de que a ativação em produção espera a 758b.
- Cache, no mesmo documento: precisa ser compartilhado entre os processos da API. Valem `database` (padrão, InnoDB) e `redis`; não usar `array` nem `file`.
- Redis, quando a instalação tiver um: `CACHE_STORE=redis` e as variáveis `REDIS_*`, com TLS se for externo. Uma instância de 25 MB basta para os contadores e logins abertos. Conferir se ela aceita mais de um banco (o Cache usa `REDIS_CACHE_DB=1` por padrão; usar `0` se não aceitar), o limite de conexões e se a política de descarte não apaga chaves antes do prazo. Credenciais só no `.env`.

## Critérios de aceite e testes

- [x] Desligada, nenhuma resposta do login muda e nenhum código é enviado.
- [x] Senha certa sem erro anterior entra direto. Depois de um erro, a senha certa recebe 202 sem token, e só o código conclui o login.
- [x] O código é exigido por 15 minutos, 45 minutos e 3 horas após o 1º, o 2º e o 3º erro. Um erro depois do fim da exigência, dentro de 24 horas, sobe de nível. O login completo zera o total.
- [x] O 202 não autentica: não devolve token nem cookie de sessão, mesmo com origem confiável, e `/api/me` responde 401 até o código ser aceito.
- [x] Senha errada nunca envia e-mail. Conta ativa, inativa e e-mail desconhecido recebem a mesma resposta antes e depois do primeiro erro, inclusive com um login por código aberto.
- [x] Com o login aberto em uma tela, a segunda recebe, com a senha certa, resposta idêntica à da senha errada, nenhum e-mail sai e a primeira conclui normalmente.
- [x] Cancelar, vencer, errar cinco códigos e redefinir a senha liberam um novo login, respeitados os 60 segundos entre envios quando o código é exigido. Cancelar não dispensa o código. Depois da redefinição, a senha nova entra direto, mesmo com um envio recente.
- [x] Dois pedidos simultâneos deixam um só login aberto e um só e-mail. Dois envios simultâneos do código certo geram um só token.
- [x] Entre tentativas simultâneas de senha, uma errada e uma certa não permitem mais de uma chance sem o código.
- [x] Código errado, vencido, reutilizado ou de conta desativada responde 422 com a mesma mensagem e não gera token. `challenge_ended` é `false` do primeiro ao quarto erro e `true` no quinto e nos demais casos. A Web mantém a etapa no primeiro caso e volta à senha no segundo.
- [x] Redefinição, troca em Configurações e troca pelo administrador, feitas logo depois da conferência da senha (antes de guardar a versão) ou até a emissão do token, impedem o login com e sem código. Conferir também com requisições simultâneas no MariaDB: depois da redefinição, nenhum token de login iniciado com a senha antiga continua válido.
- [x] Um erro de senha ou um envio de código que comece antes da mudança de senha e grave depois dela não afeta a senha nova: o primeiro login com ela recebe 200 e token, sem código.
- [x] No MariaDB, grafias do e-mail que encontram a mesma conta somam no mesmo contador e respeitam o mesmo login aberto.
- [x] Trocar o e-mail da conta, antes ou durante a confirmação, invalida o código enviado ao endereço anterior.
- [x] Trocar o e-mail e voltar ao anterior dentro do prazo não reativa o código.
- [x] Com o bloqueio vencido no meio da operação, continua havendo um só login aberto, um só e-mail, um só uso e no máximo cinco tentativas, e nenhum erro de senha se perde, inclusive entre a leitura e a gravação da contagem.
- [x] Um desafio vencido durante a conferência não gera token nem encerra o que tomou o lugar dele.
- [x] Falha ao cancelar mantém a etapa do código e permite tentar de novo.
- [x] O código não aparece no job, no Cache nem no log. Falha no enfileiramento responde 503 e não deixa registro.
- [x] Recarregar a página na etapa do código permite concluir o login.
- [x] Pest cobre a API. Vitest cobre as duas etapas, erros, volta, `redirect` e paridade de idiomas.
- [x] Verificação no navegador com duas telas, API, worker e SMTP de teste, e dos casos simultâneos com o Cache no MariaDB e no Redis.

## Resultado

- **`expires_in` no 202:** a Web precisa do prazo para guardar a etapa e voltar à senha na hora certa.
- **Tempo mínimo da recusa:** toda recusa da etapa da senha leva ao menos 0,5 segundo. Sem isso, a senha certa recusada por um login aberto responderia mais rápido que a errada. Medido com bcrypt 12: 0,51 a 0,52 s para senha errada, senha certa recusada e e-mail desconhecido.
- **Simultâneos:** 8 rodadas com o Cache no MariaDB e 8 no Redis, com até nove requisições ao mesmo tempo. Um login aberto e um e-mail, um token por código, no máximo cinco tentativas, nenhum erro de senha perdido e nenhum token da senha antiga depois da redefinição.
- **Sem o bloqueio**, retirado em uma cópia: as mesmas garantias, nas mesmas rodadas, com MariaDB e com Redis.
- **Migration:** `users.email_version`, coluna opcional.
- **Tentativa com a senha antiga depois da redefinição** conta como erro da senha nova, que passa a pedir o código.

**Fora do escopo:** o que está na 758b, na 758c e na 758d, e encerrar sessões na troca de senha pelo administrador.
