# TASK-781 — Primeiro acesso: senha própria, Termos de Uso e convite (visão geral)

**Status:** Em andamento — 781a e 781b concluídas; 781c implementada, em revisão.
**Tasks:** [TASK-781a](completed/TASK-781a-temporary-password.md) → [TASK-781b](completed/TASK-781b-terms-acceptance.md) e [TASK-781c](TASK-781c-email-invitation.md). Relacionadas: [TASK-782](TASK-782-two-factor-requirement.md) (exigir segundo fator) e [TASK-783](TASK-783-last-admin-guard.md) (último administrador).
**Referências:** [`docs/modules/usuarios-e-funcionarios.md`](../modules/usuarios-e-funcionarios.md) (fonte da verdade de usuário e funcionário), NIST SP 800-63B-4 (referência para senhas e níveis AAL; o produto não declara conformidade), `api/app/Services/{UserService,EmployeeService,PasswordRecoveryService}.php`, `api/app/Http/Middleware/EnsureActiveUser.php`, `api/routes/api.php`, `api/database/seeders/{ProductionSeeder,UserSeeder}.php`, `web/src/router/index.ts`, `web/src/App.vue`, `web/src/shared/http.ts`, `web/src/shared/stores/auth.ts`, `web/src/modules/legal/`.

## Problema

- O administrador cria o usuário digitando uma senha (`StoreUserRequest`, `min:8`); a pessoa nunca é obrigada a trocá-la. O mesmo vale para "Criar acesso" na ficha do funcionário e para o primeiro administrador, criado pelo seeder com `ADMIN_PASSWORD`.
- A regra de senha é só `min:8`, repetida em vários lugares (`StoreUserRequest`, `UpdateUserRequest`, `UpdateOwnPasswordRequest`, `ResetPasswordRequest` e três validações no `EmployeeService`: `create`, `update` e `requirePassword`).
- Ninguém registra o aceite dos Termos de Uso.

## Decisões (09/12/2026)

| # | Tema | Decisão |
|---|---|---|
| D1 | Como a pessoa passa a ter a própria senha | Senha provisória digitada pelo administrador é o padrão e funciona sempre. Convite por e-mail é opcional, ligado pela flag da instalação `INVITATIONS_ENABLED` (TASK-781c). |
| D2 | Senha definida por outra pessoa | Toda senha definida pelo administrador (criação, redefinição, "Criar acesso" do funcionário) ou pelo instalador (seeder do primeiro admin) é **provisória**: obriga a troca no primeiro acesso e **vence** (D15). Exceção: o administrador alterando a própria senha. Trocar a própria senha (Configurações ou link de recuperação) libera. |
| D3 | Usuários existentes | Não há dados em produção: sem backfill nem regra para contas antigas. |
| D4 | Aceite dos Termos | Por revisão, numa tabela própria e imutável, com usuário, revisão, idioma, hash SHA-256 do texto exibido, data e hora, IP e `User-Agent` (TASK-781b). O IP é dado de apoio, não prova de identidade. Só se pede aceite de Termos **publicados como versão final**, nunca de rascunho. O registro é mantido enquanto o cadastro existir, inclusive desativado ou excluído logicamente; `cascadeOnDelete` só age numa exclusão física. |
| D5 | Política de senha (baseada na NIST SP 800-63B-4) | Mínimo **8** caracteres, regra própria do produto (a NIST pede 15 para senha como fator único; o produto não declara conformidade); máximo **64** caracteres e **72 bytes**. **Sem regras de composição**: letras, números, espaços e símbolos são todos aceitos. Senhas da lista de senhas comuns são recusadas (D6). Sem troca periódica. A recusa diz o motivo e orienta a usar uma frase. Limitação documentada: o bcrypt só considera 72 bytes e um acento ocupa 2, então algumas frases de 64 caracteres com muitos acentos são recusadas, com mensagem própria. Migrar o hash para Argon2id fica como evolução. |
| D6 | Lista de senhas comuns | SecLists, `100k-most-used-passwords-NCSC.txt` (licença MIT), guardada no repositório da API, filtrada e consultada no backend (detalhes na TASK-781a). |
| D7 | Redundâncias | Sem histórico de senhas. Sem endpoint novo para trocar a própria senha: usar `PUT /api/me/password` (TASK-756). |
| D8 | Divisão | Três tasks, uma por PR: 781a primeiro; 781b e 781c dependem só dela. |
| D9 | Regra de senha no código | Uma regra compartilhada (por exemplo `App\Rules\PasswordPolicy`, com `PlaintextPassword` onde já existe), usada em todos os pontos que gravam senha. A regra vale na gravação, não no login. |
| D10 | Prioridade entre pendências | Com as duas pendências, o middleware responde `password_change_required` primeiro; a tela conclui na ordem senha → Termos. |
| D12 | Troca no primeiro acesso | Com a senha provisória pendente, `PUT /me/password` não pede a senha atual. Com a linha do usuário bloqueada, a API confere que o token da sessão ainda existe, que a pendência continua e que a provisória não venceu; só então grava. A **API** recusa nova senha igual à provisória (`Hash::check`) com 422, mostrado no campo; o frontend não guarda a provisória. Depois da troca, a provisória deixa de valer. |
| D13 | 403 de pendência no frontend | Mesmo padrão do 401 (`expireSession`): o interceptor marca o estado na auth store e o `App.vue` reage, sem o `http.ts` importar o router. |
| D11 | Tela sem o menu do sistema | `/primeiro-acesso` é autenticada e usa uma marcação própria, `meta.hideShell`; o `App.vue` esconde o shell por ela. Enquanto houver pendência, a pessoa só acessa esse fluxo. |
| D15 | Validade da senha provisória | **72 horas** (`users.temporary_password_expires_at`). Vencida, o login (com senha ou com código por e-mail) é recusado com orientação para pedir nova senha ao administrador. Se vencer com a tela de primeiro acesso aberta, a API recusa a troca, encerra a sessão e mostra a mesma orientação. |
| D16 | Token do convite | Tabela `user_invitations`; token aleatório seguro; só o SHA-256 no banco; 48 horas; uso único; revogação imediata; consumo atômico com a conta bloqueada; toda gravação de senha revoga o convite pendente; envio pela fila criptografado; convites desligados com `MAIL_MAILER=log`; token depois do `#` na URL e página com `Referrer-Policy: no-referrer`; o token nunca vai para log (TASK-781c). |
| D17 | Revisão dos Termos | O texto continua no frontend, **acompanhado da identificação da sua revisão**. Um endpoint **público** da API informa qual revisão está publicada e se ela é final. Se a revisão do texto exibido diverge da publicada, o aceite é bloqueado e a tela pede para recarregar. O aceite envia a revisão e o hash do texto exibido, e a API confere com a versão vigente (TASK-781b). |
| D18 | Último administrador | Task própria: [TASK-783](TASK-783-last-admin-guard.md). |
| D19 | Segundo fator (AAL2) | Task própria: [TASK-782](TASK-782-two-factor-requirement.md), com uma opção nas configurações do sistema para exigir o segundo fator. |

## Desenho comum

- **Pendências da conta.** O `/api/me` informa `pending_actions` (lista; vazia quando nada falta). A 781a cria a lista com `password_change`; a 781b acrescenta `terms_acceptance`.
- **Bloqueio na API.** Middleware no grupo autenticado, logo depois do `EnsureActiveUser`: com pendência, responde 403 `{ message, code }`. Liberados: `GET /me`, `POST /logout`, `PUT /me/password` e, na 781b, `POST /terms/accept`.
- **Concorrência nas credenciais.** Toda gravação de senha e toda aceitação de convite acontecem com a linha do usuário bloqueada (`lockForUpdate`), como já faz `changeOwnPassword`.
- **Tela única.** Rota autenticada `/primeiro-acesso` (`name: "first-access"`), sem shell, só com as seções pendentes e o botão "Sair". O guard manda para ela qualquer rota autenticada enquanto houver pendência, guardando o destino em `?redirect=`; sem pendência, ela leva ao `/dashboard`.
- `/termos` e `/privacidade` continuam abertas com sessão.

## Fora do escopo (evoluções registradas)

- Senha provisória gerada pelo sistema (só se surgir necessidade operacional concreta).
- Hash de senha com Argon2id, para aceitar frases longas com acentos sem o limite de 72 bytes do bcrypt.
- AAL3: autenticador criptográfico resistente a phishing (chaves de segurança, passkeys).
- Auditoria das ações de usuário (criar, mudar papel, redefinir senha, desativar, entrar), e-mail avisando troca de senha, exportação e exclusão de dados pessoais.
- Papéis Owner/Admin/Member e várias organizações por e-mail: só se o SaaS se confirmar. As tasks não devem criar acoplamentos que impeçam essa evolução (por exemplo, regras presas a "existe um único administrador global").
- Histórico de senhas, expiração periódica, consentimento separado para a Política de Privacidade, registro de recusa dos Termos.

## Ao concluir cada task

- Atualizar `docs/modules/usuarios-e-funcionarios.md` no mesmo PR, trocando "Planejada" por "Implementada".
- Atualizar o guia de uso quando a tela de usuários ou o login mudarem para quem usa.
- Testes de login e de RBAC, como pede o `CONTRIBUTING.md`.
