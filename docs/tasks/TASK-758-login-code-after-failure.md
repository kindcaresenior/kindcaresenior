# TASK-758 — Código por e-mail no login depois de uma senha errada

**Status:** Dividida em quatro recortes, pronta para novo review. Há uma decisão em aberto, que não bloqueia nenhum deles.\
**Depende de:** [TASK-757](completed/TASK-757-forgot-password.md) (fila `transactional`, SMTP com TLS e requisitos por instalação).

| Recorte | Entrega | Pode ativar em produção? |
|---|---|---|
| [758a — Fluxo básico](completed/TASK-758a-login-code-basic.md) | Senha certa depois de erro pede o código. Um só login por código aberto por conta, sem operação concorrente. | Não, só em teste |
| [758b — Limites e abuso](TASK-758b-login-code-hardening.md) | Reenvio, limite diário e suspensão | Sim, após validar o e-mail da instalação |
| [758c — Validade da sessão](completed/TASK-758c-session-security.md) | API só por token. Sessão vence com 12 horas sem uso ou 7 dias | Sim, independe do código |
| [758d — Gerenciar sessões](completed/TASK-758d-session-management.md) | Ver as sessões em Configurações e encerrar as escolhidas | Sim, após a 758c |

Cada recorte é um PR. Ordem recomendada: c, d e a (concluídas), b. A c e a d não dependem do código. A a depende da c, que fecha o acesso por cookie.

## Contexto

Hoje a senha é a única barreira do login, com limite de 6 tentativas por minuto por IP. Quem usa vários IPs pode continuar tentando senhas da mesma conta.

Nada muda para quem acerta a senha de primeira. Depois de erro, a conta passa a exigir também um código enviado por e-mail, e descobrir a senha por tentativa deixa de bastar para entrar.

## Decisões

1. **A senha continua.** Quem acerta de primeira entra direto, sem código.
2. **O código vale a partir do primeiro erro.** Depois de uma senha errada, a tentativa seguinte exige o código, **mesmo com a senha certa**. A exigência dura 15 minutos após o primeiro erro, 45 minutos após o segundo e 3 horas do terceiro em diante, sempre contados do último erro. O total de erros fica guardado por 24 horas desde o último e zera com o login completo ou a mudança da senha. O e-mail só sai com a senha certa: ninguém enche a caixa de outra pessoa, o login não revela quais contas existem e um código inesperado avisa que alguém sabe a senha.
3. **Desligado por padrão**, ativado por instalação depois de validar o e-mail.
4. **Vale a primeira tela.** Cada conta tem no máximo um login por código aberto. Enquanto ele estiver aberto, outra tela ou dispositivo não consegue abrir outro, mesmo com a senha certa, e recebe a mesma mensagem da senha errada. Ele termina quando a pessoa conclui, cancela, erra cinco códigos, muda a senha ou o prazo de 10 minutos acaba.
5. **Sessão:** vence com 12 horas sem uso e, no máximo, 7 dias após o login.
6. **Dispositivos:** vários podem ficar conectados. Entrar em um nunca desconecta outro. A pessoa vê as próprias sessões em Configurações e escolhe quais encerrar.
7. **Uma só mensagem de erro na etapa da senha:** "Usuário e/ou senha inválidos.", com 422. Ela não revela se a conta existe, se a senha está certa ou se há um login em andamento. As exceções não são erro de credencial: 429 por excesso de tentativas e 503 se o código não puder ser enviado.
8. **A API autentica somente por token, o do Sanctum.** A Web já funciona assim. JWT foi avaliado e descartado: o Sanctum também permite prazo, e o JWT exigiria consultar o banco do mesmo jeito para vencer por falta de uso, sair na hora e listar dispositivos. A 758c fechou o acesso por cookie de sessão, que continuava valendo depois que o token era apagado.

Pedir, conferir, cancelar e reenviar o código da mesma conta nunca acontecem ao mesmo tempo: as operações usam o mesmo bloqueio por conta.

## Decisão em aberto

**Troca de senha pelo administrador.** Hoje ela não encerra as sessões da pessoa, ao contrário da redefinição pelo link. Se a troca foi por suspeita de acesso indevido, quem já entrou continua conectado. Recomendação: encerrar todas as sessões da pessoa, em task própria. Nenhum recorte da 758 muda isso.

## Riscos a aceitar

- **Depende do e-mail da pessoa.** Quem foi cadastrado com e-mail fictício ou sem acesso não consegue o código. Conferir os cadastros antes de ativar.
- **Terceiros podem forçar o código.** Quem souber o e-mail pode errar a senha de propósito. A pessoa não fica bloqueada, mas precisa do código.
- **A primeira tela prende as outras.** Quem souber a senha pode abrir o login por código e segurar o dono da conta por até 10 minutos, repetidamente. A saída é redefinir a senha, o que encerra o login aberto e tira a senha de quem a descobriu. Quem só fechar a aba também espera o prazo. Nesse tempo, o dono vê "Usuário e/ou senha inválidos" mesmo com a senha certa.
- **Voltar e tentar logo em seguida.** Quem cancela o código e repete a senha certa em menos de 60 segundos do último envio também vê "Usuário e/ou senha inválidos".
- **Suspensão por códigos errados.** Quem souber a senha pode errar dez códigos e impedir a entrada do dono com essa senha por até 24 horas. A saída é redefinir a senha, o que também tira o acesso de quem a descobriu.
- **Token no `localStorage`.** Um script malicioso na página consegue lê-lo. O prazo da 758c limita o dano, mas não o impede.
- **Espera pelo e-mail.** O prazo de 10 minutos corre desde o envio para a fila. Para ativar em produção, o código precisa chegar em até 1 minuto, com worker permanente ou agendado. Se a instalação não conseguir, o código fica desligado.

**Fora do escopo dos quatro recortes:** trocar o token no `localStorage` por cookie HttpOnly (exige Web e API no mesmo domínio principal em todas as instalações; task própria, se decidido), JWT, SMS e WhatsApp, aplicativo autenticador, código em todo login, login sem senha e lembrar dispositivos confiáveis.
