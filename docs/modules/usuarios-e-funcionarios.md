# Usuários e Funcionários — regras de cadastro, vínculo e papéis

> Fonte de verdade das regras de negócio entre **usuário** (login no app) e
> **funcionário** (ficha da pessoa na instituição). Leia antes de mexer em
> `api/app/Services/UserService.php`, `api/app/Services/EmployeeService.php`,
> nas policies, requests e resources de usuário e funcionário, ou nas telas
> `web/src/modules/users/` e `web/src/modules/funcionarios/`.
>
> Regras decididas com o responsável do produto em 2026-11-29 e 2026-11-30.
> Cada regra diz se **já vale no código** ou se está **planejada**, e em qual
> task. Uma regra planejada ainda **não** existe no código: não presuma que existe.

---

## 1. Os dois cadastros

| | Usuário (`users`) | Funcionário (`employees`) |
|---|---|---|
| O que é | Login no app: e-mail, senha, **papel**, unidade, status | Ficha da pessoa na instituição: nome, e-mail, CPF, nascimento, **cargo**, ala, unidade, status |
| Tela | `/usuarios` (só admin) | `/funcionarios` (lista e cadastro só admin; a enfermeira abre o detalhe, só leitura) |
| Exclusão | Lógica (`SoftDeletes`); o e-mail continua ocupado | Lógica (`SoftDeletes`); o e-mail continua reservado pelo índice único de `employees.email` |

- **Vínculo:** `employees.user_id`, opcional. Um funcionário tem no máximo um usuário, e um usuário tem no máximo um funcionário (`User::employee()`).
- **Cargo e papel são independentes.** O cargo (`EmployeePosition`: Cuidador, Enfermeiro, Médico, Nutricionista...) é informação de RH. O papel (`UserRole`) é o que a pessoa pode fazer no app. Nada liga um ao outro automaticamente.
- **Código do cargo** (`employee_positions.code`, enum `EmployeePositionCode`: `nurse`, `caregiver`, `doctor`, `physiotherapist`, `nutritionist`, `psychologist`) classifica a área do cargo, independente do nome. É opcional e não é único; sem código, o cargo fica sem classificação. A cor do selo do cargo vem dele (`nurse` verde, `caregiver` amarelo, os demais cinza), nunca do nome (TASK-750).
- **O papel não diz se a pessoa é funcionária.** Médico e nutricionista podem ser da equipe (com funcionário) ou **externos** (só usuário). Familiar nunca é funcionário.

## 2. Regras de vínculo

| # | Regra | Situação |
|---|---|---|
| 1 | Pode existir usuário **sem** funcionário (ex.: médico externo, familiar, admin). | Vale hoje |
| 2 | Pode existir funcionário **sem** usuário (ex.: quem não usa o app). | Vale hoje |
| 3 | **Só a tela de funcionário vincula.** A tela de usuários nunca liga usuário a funcionário. | Vale hoje (não há vínculo pela tela de usuários) |
| 4 | Funcionário ativo com "Criar acesso" e e-mail livre: a API exige senha para criar um usuário novo já vinculado, exceto com o convite por e-mail (TASK-781c). | Criação vale hoje. A TASK-739 limita o acesso a fichas ativas e a TASK-742 exige senha apenas depois de identificar que precisa criar conta. |
| 5 | Funcionário sem usuário salvo com o e-mail de um candidato elegível da mesma unidade da ficha: ao clicar em Salvar, o app mostra o modal **"Deseja vincular ao usuário <nome> (<papel>)?"** com Continuar e Cancelar, mesmo com senha vazia. Continuar vincula. Cancelar volta ao formulário preenchido. | Implementada — TASK-742 |
| 6 | Ao vincular, **o papel passa a ser o do cadastro do funcionário, nunca o do usuário**, mesmo que o usuário seja admin. Se for o mesmo, nada muda. A senha não muda. | Implementada — TASK-742 |
| 7 | Só admin recebe o resumo do candidato e confirma o vínculo. Ao tentar vincular o próprio usuário, recebe erro no campo e-mail. | Implementada — TASK-742 |
| 8 | A tela de usuários **recusa o e-mail de outro funcionário não excluído**: "Já existe um funcionário com este e-mail." A própria ficha vinculada é aceita. Quando o e-mail também será gravado na ficha vinculada, outras fichas excluídas continuam reservando o endereço pelo índice único. | Cadastro implementado — TASK-742. Sincronização implementada — TASK-740. |

Antes da TASK-742, o caso abaixo gerava duplicidade e erro 500. Foi reproduzido em 2026-11-29:
1. criar o funcionário `nutri311@example.com` sem acesso: 201;
2. criar um usuário com o mesmo e-mail: 201, e ficam dois cadastros sem ligação;
3. dar acesso ao funcionário: **500** (`users_email_unique`).

## 3. Quem cadastra e quais papéis cada tela oferece

| Tela | Quem usa | Papéis oferecidos | Situação |
|---|---|---|---|
| Usuários | Só admin | Todos: `admin`, `head_nurse`, `nurse`, `caregiver`, `nutritionist`, `kitchen`, `doctor`, `familiar` | Implementada — TASK-738 |
| Funcionários (acesso) | Só admin | `nurse`, `head_nurse`, `caregiver`, `nutritionist`, `kitchen`, `doctor`. **Nunca** `admin` nem `familiar`. | Implementada — TASK-738 |

- **Só o admin cria e edita funcionários**, pela tela e pela API. A enfermeira pode **ver** os funcionários da própria unidade.
- A lista de papéis do funcionário **não** é `UserRole::staffValues()`, que exclui `doctor` (escala de funcionários). Usar uma lista própria (TASK-738).
- `head_nurse` sempre recebe também `nurse` (`UserRole::rolesToAssign()`). O papel principal se lê com `User::orderedRoleNames()->first()`.
- As duas telas escolhem o papel com o **mesmo componente** (cards com nome e descrição) e o mesmo título — TASK-738.

## 4. O que um cadastro atualiza no outro

| Ação | Efeito no outro cadastro | Situação |
|---|---|---|
| Editar nome ou e-mail do funcionário | O usuário vinculado acompanha. E-mail de outro usuário, inclusive excluído, dá 422 no campo e-mail e preserva os dois cadastros. | Implementada — TASK-742. |
| Trocar a unidade do funcionário | O usuário vinculado acompanha | Vale hoje |
| Trocar a unidade do usuário | O funcionário acompanha e perde a ala | Vale hoje |
| Editar nome ou e-mail do usuário | O funcionário acompanha | Implementada — TASK-740 |
| Desligar "acesso" no funcionário | O usuário fica inativo e perde as sessões | Implementada — TASK-739 |
| Desativar ou excluir o funcionário | O usuário vinculado fica inativo e perde as sessões. A desativação prevalece se o formulário também enviar `access_enabled: true`. Reativar só a ficha mantém o usuário inativo. | Implementada — TASK-739 |
| Desativar o usuário | A sessão ativa é encerrada (tokens apagados; middleware responde 401) | Implementada — TASK-739 |
| Trocar a senha pela tela de usuários ou de funcionários | A pessoa perde todas as sessões e o link de redefinição pendente. Na própria conta, o administrador mantém a sessão que fez a troca | Implementada — TASK-760 |
| Desativar usuário vinculado pela tela de usuários | O usuário perde as sessões; a ficha de funcionário mantém seu status e seus dados | Implementada — TASK-739 |
| Criar usuário ou redefinir a senha de outra pessoa (tela de usuários, "Criar acesso" do funcionário, primeiro admin) | A senha é provisória: obriga a troca no primeiro acesso e vence em 72 horas | Implementada — TASK-781a |
| Trocar a própria senha em Configurações ou pelo link de recuperação | A pendência de troca some e `password_changed_at` é gravado | Implementada — TASK-781a |
| Aceitar os Termos de Uso publicados como versão final | Grava um registro imutável com revisão, idioma, hash do texto, data e hora, IP e navegador; a pendência some | Implementada — TASK-781b |
| Criar conta por convite por e-mail (tela de usuários ou "Criar acesso" do funcionário, com `INVITATIONS_ENABLED` e e-mail que não seja `log`) | Usuário sem senha conhecida e sem troca obrigatória; a pessoa cria a senha pelo link `/criar-senha`, válido por 48 horas e de uso único | Implementada — TASK-781c |
| Gravar qualquer senha (administrador, "Criar acesso"/"Redefinir senha" do funcionário, troca da própria senha, link de recuperação), trocar o e-mail, desativar ou excluir o usuário | O convite pendente é revogado na mesma transação; o link deixa de valer | Implementada — TASK-781c |
| Desativar, excluir ou tirar o papel do último administrador ativo | Recusado | Planejada — TASK-783 |

### Senha da própria conta

Depois do primeiro acesso, a pessoa troca a própria senha em **Configurações** (`PUT /api/me/password`), informando a senha atual. A nova senha segue a política abaixo e precisa ser diferente da atual. A sessão que fez a troca continua ativa e as demais são encerradas. São aceitas até 6 tentativas por minuto. A ficha de funcionário não muda. Implementada — TASK-756.

**Implementada — TASK-781a:** a regra de senha passa a ser de 8 a 64 caracteres (até 72 bytes), sem exigir tipos de caractere, recusando senhas de uma lista de senhas comuns. Toda senha definida por outra pessoa é provisória, vence em 72 horas e precisa ser trocada na tela `/primeiro-acesso`, sem pedir a senha atual e sem aceitar a provisória como nova. **Implementada — TASK-781b:** na mesma tela, a pessoa aceita os Termos de Uso quando houver uma revisão final que ainda não aceitou.

### Convite por e-mail

**Implementada — TASK-781c.** Com `INVITATIONS_ENABLED=true` e um e-mail real (com `MAIL_MAILER=log` ou sem `WEB_URL` o convite fica desligado), o administrador pode marcar "Enviar convite por e-mail" ao criar um usuário na tela de usuários ou ao criar o acesso na ficha do funcionário. Na ficha, o convite só vale para um acesso novo de funcionário ativo; qualquer outro caso é recusado, e vincular um usuário existente não envia nada. A conta nasce com uma senha aleatória que ninguém conhece e sem troca pendente; a pessoa recebe um link `/criar-senha#token=…` que vale por 48 horas e uma única vez, cria a senha com a mesma política da 781a e entra normalmente. Se houver Termos finais ainda não aceitos, o primeiro acesso continua pedindo o aceite. O estado efetivo chega ao frontend em `/me` (`features.invitations`); com o convite desligado, a caixa aparece desabilitada e a API recusa `send_invitation`.

- O banco guarda só o SHA-256 do token (`user_invitations`); o e-mail vai pela fila `transactional`, criptografado, com até 3 tentativas (2 e 10 minutos de intervalo). Falha definitiva grava `send_failed_at` e aparece na lista.
- Lista e edição de usuários mostram o estado (na fila, enviado, falha no envio, vencido, cancelado). Para contas ativas que ainda aguardam a primeira senha, a tela oferece "Enviar convite por e-mail" ou "Reenviar convite", conforme o histórico (`POST /api/users/{user}/invitation`). Um convite aberto pode ser cancelado (`DELETE`). Só o admin usa as duas, em qualquer unidade, como na edição. Na edição, o envio fica bloqueado enquanto houver e-mail ou status alterado e não salvo. A lista filtra os convites pendentes de aceite (na fila, enviado, falha no envio ou vencido).
- Reenviar revoga o convite anterior. Um token de recuperação de senha nunca vale como convite, e o contrário também. Qualquer falha na aceitação tem a mesma resposta genérica; a aceitação não abre sessão.
- O reenvio e o cancelamento ficam na tela de usuários, não na ficha do funcionário.
- Fora do escopo: convite em massa, link copiável.

Quem esqueceu a senha pode solicitar um link na tela de login. A resposta é genérica e o link é enviado apenas para contas ativas. Ele vale por 60 minutos e só funciona uma vez. Redefinir a senha encerra todas as sessões da conta. Trocar a senha em Configurações invalida qualquer link pendente. Mudar o e-mail da conta invalida o link enviado ao endereço anterior, mesmo que ela volte a ele.

Quando o administrador troca a senha de alguém, pela tela de usuários ou pela de funcionários, todas as sessões da pessoa são encerradas e o link de redefinição pendente deixa de valer. Se a senha for a dele mesmo, a sessão que fez a troca continua e as outras terminam. Salvar sem senha, ou vincular um usuário existente a uma ficha, não encerra sessões. Implementada — TASK-760.

Quando o código por e-mail está ativo na instalação, acertar a senha após erros recentes pode exigir um código. Ele vence dez minutos após o primeiro pedido. A pessoa pode pedir até três reenvios, com pelo menos um minuto de intervalo. No último minuto do prazo, a tela não oferece mais o reenvio. Só vale o código mais recente e o prazo original continua. Cinco erros encerram o login aberto. Dez códigos errados em 24 horas, mesmo em logins diferentes, suspendem a entrada com aquela senha até completar 24 horas desde o primeiro código errado. Redefinir a senha libera a entrada imediatamente. Implementada — TASK-758a e TASK-758b.

### Validade da sessão

Cada login é uma sessão independente: entrar em um dispositivo não desconecta outro. A sessão vence com 12 horas sem uso ou 7 dias após o login, o que vier primeiro. Os prazos mudam por instalação (`AUTH_SESSION_IDLE_MINUTES` e `AUTH_SESSION_MAX_MINUTES`). Ao vencer, a tela de login avisa e, depois de entrar, a pessoa volta para onde estava, se o papel dela permitir. As abas do mesmo navegador compartilham a sessão: sair, vencer ou entrar com outra pessoa em uma aba vale para todas. Implementada — TASK-758c.

Em **Configurações**, o cartão **Sessões ativas** mostra a toda pessoa os dispositivos conectados à própria conta (navegador e sistema, data do login e último uso) e permite encerrar uma sessão ou todas as outras, com confirmação. A atual só termina em **Sair**. O dispositivo vem do `User-Agent` enviado no login, gravado em `personal_access_tokens.user_agent`; IP e localização não são guardados. Ninguém vê nem encerra sessões de outra pessoa. Implementada — TASK-758d.

## 5. Ideias para o futuro (sem task)

- Familiar acompanhar relatórios do residente dele.

## 6. Ao implementar algo nesta área

- Respeite a tabela da seção 2: vínculo só pela tela de funcionário, papel vindo do funcionário.
- Use as listas de papéis de cada cadastro. A do usuário é `AVAILABLE_ROLES` (`web/src/shared/composables/usePermission.ts`). O formulário e o modal de vínculo usam a mesma lista de funcionário, ampliada pela TASK-738.
- `facility_id` em escrita: o admin pode enviar para usuário e funcionário (exceção TASK-709 no `AGENTS.md`); os outros papéis usam sempre a própria unidade.
- Uma unidade fechada (`closed_at`) não é aceita como destino nem para reativar alguém. Uma unidade com usuário ou funcionário ativo está em uso e não pode ser fechada (TASK-765).
- Ao concluir uma task citada aqui, **atualize a coluna "Situação"** deste documento no mesmo PR.

## Tasks relacionadas

| Task | Assunto |
|---|---|
| [TASK-739](../tasks/completed/TASK-739-revoke-access-on-deactivation.md) | Usuário desativado perde a sessão; desativar ou excluir funcionário tira o acesso |
| [TASK-742](../tasks/completed/TASK-742-link-user-to-employee.md) | Vínculo pelo e-mail (modal), papel do funcionário, e-mail de funcionário recusado na tela de usuários |
| [TASK-738](../tasks/completed/TASK-738-assign-nutritionist-role.md) | Papéis nas duas telas, só admin cadastra funcionário, seletor de papel único |
| [TASK-740](../tasks/completed/TASK-740-employee-list-server-side.md) | Lista de funcionários pela API; usuário atualiza funcionário |
| [TASK-781](../tasks/completed/TASK-781-account-first-access.md) | Primeiro acesso: visão geral e decisões (concluída) |
| [TASK-781a](../tasks/completed/TASK-781a-temporary-password.md) | Senha provisória, troca obrigatória e política de senha (concluída) |
| [TASK-781b](../tasks/completed/TASK-781b-terms-acceptance.md) | Aceite dos Termos de Uso no primeiro acesso (concluída) |
| [TASK-781c](../tasks/completed/TASK-781c-email-invitation.md) | Convite por e-mail para criar a própria senha (concluída) |
| [TASK-784](../tasks/completed/TASK-784-employee-send-instructions.md) | Convite por e-mail pela ficha do funcionário (concluída) |
| [TASK-782](../tasks/TASK-782-two-factor-requirement.md) | Exigir segundo fator de autenticação (rascunho) |
| [TASK-783](../tasks/TASK-783-last-admin-guard.md) | Impedir que a instalação fique sem administrador ativo (planejada) |

Ordem de execução: TASK-739 → TASK-742 → TASK-738 → TASK-740.
