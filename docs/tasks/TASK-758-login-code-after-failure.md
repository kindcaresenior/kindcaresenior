# TASK-758 — Código por e-mail no login depois de uma senha errada

**Status:** Dividida em três recortes — aguardando decisões.\
**Depende de:** [TASK-757](completed/TASK-757-forgot-password.md) (fila `transactional`, SMTP com TLS e requisitos por instalação).

| Recorte | Entrega | Pode ativar em produção? |
|---|---|---|
| [758a — Fluxo básico](TASK-758a-login-code-basic.md) | Senha certa depois de erro pede o código. Um só login por código aberto por conta, sem operação concorrente. | Não, só em teste |
| [758b — Limites e abuso](TASK-758b-login-code-hardening.md) | Reenvio, limite diário, suspensão e invalidação ao trocar a senha | Sim, após validar o e-mail da instalação |
| [758c — Sessões](TASK-758c-session-security.md) | Validade das sessões e regra de um ou vários dispositivos | Independente do código |

Cada recorte é um PR. A e b seguem essa ordem. A c não depende das outras e pode vir antes.

## Contexto

Hoje a senha é a única barreira do login, com limite de 6 tentativas por minuto por IP. Quem usa vários IPs pode continuar tentando senhas da mesma conta.

Nada muda para quem acerta a senha de primeira. Depois de erro, a conta passa a exigir também um código enviado por e-mail, e descobrir a senha por tentativa deixa de bastar para entrar.

## Regra definida: um login por código de cada vez

- Cada conta tem **no máximo um** login por código aberto, em qualquer tela ou dispositivo.
- O código só vale na tela que o pediu.
- Pedir, conferir e reenviar o código da mesma conta nunca acontecem ao mesmo tempo: as operações usam o mesmo bloqueio por conta.

## Decisões pendentes

1. **O que o código faz**
   - **A (recomendada): senha certa + código.** O e-mail só sai com a senha certa. Ninguém enche a caixa de outra pessoa, o login não revela quais contas existem e um código inesperado avisa que alguém sabe a senha.
   - **B: código no lugar da senha.** Repete a TASK-757, permite disparar e-mails para terceiros e reduz o login ao acesso à caixa de e-mail.
2. **Quantos erros ativam o código**
   - **A: um.** É o mais rígido. Um erro de digitação já leva ao código.
   - **B (recomendada): três.** Tolera erros no celular e na troca de turno, e dá só duas tentativas a mais a quem tenta adivinhar.
3. **Ativação**
   - **A (recomendada): desligada por padrão**, ativada por instalação depois de validar o e-mail.
   - **B: sempre ligada.** Sem e-mail funcionando, quem errasse a senha ficaria sem acesso.
4. **Segunda tela tentando entrar com um código já aberto**
   - **A (recomendada): vale a última.** A tela anterior deixa de funcionar e avisa. Quem fechou o navegador ou trocou de aparelho não fica preso.
   - **B: vale a primeira.** A segunda espera o prazo acabar. Quem souber a senha poderia manter o dono da conta do lado de fora.

As decisões da 758c estão no próprio arquivo. Os recortes descrevem 1A, 3A e 4A. O número de erros aparece como **N**.

## Riscos a aceitar

- **Depende do e-mail da pessoa.** Quem foi cadastrado com e-mail fictício ou sem acesso não consegue o código. Conferir os cadastros antes de ativar.
- **Terceiros podem forçar o código.** Quem souber o e-mail pode errar a senha de propósito. A pessoa não fica bloqueada, mas precisa do código.
- **Espera pelo e-mail.** Com um worker agendado a cada poucos minutos, o login espera esse tempo. Recomendar um worker permanente.

**Fora do escopo dos três recortes:** SMS e WhatsApp, aplicativo autenticador, código em todo login, login sem senha e lembrar dispositivos confiáveis.
