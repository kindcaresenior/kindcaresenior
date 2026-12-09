# TASK-781a — Senha provisória, troca obrigatória e política de senha

**Status:** Planejada — revisada, pronta para iniciar.
**Branch:** `feature/TASK-781a-temporary-password`
**Visão geral:** [TASK-781](TASK-781-account-first-access.md) (decisões D1–D19).
**Referências:** `api/app/Services/UserService.php` (`create`, `update`, `changeOwnPassword`), `api/app/Services/EmployeeService.php` (validações em `create`, `update`, `requirePassword`; `linkUser`), `api/app/Services/PasswordRecoveryService.php` (`reset`), `api/app/Http/Requests/{StoreUserRequest,UpdateUserRequest,UpdateOwnPasswordRequest,ResetPasswordRequest}.php`, `api/app/Rules/PlaintextPassword.php`, `api/app/Http/Controllers/Auth/LoginController.php` e serviço de login, `api/app/Http/Middleware/EnsureActiveUser.php`, `api/routes/api.php`, seeders e `UserFactory`, `web/src/shared/stores/auth.ts`, `web/src/router/index.ts`, `web/src/App.vue`, `web/src/shared/http.ts`, telas de usuários, funcionários, Configurações e redefinição de senha.

## Contexto

Hoje quem cria a conta conhece a senha da pessoa para sempre, e a regra de senha é só "8 caracteres". Esta task torna provisória toda senha definida por outra pessoa e troca a regra por uma política baseada na NIST SP 800-63B-4, sem declarar conformidade.

## Escopo — Política de senha (D5, D6, D9)

1. **Regra compartilhada** (`App\Rules\PasswordPolicy` ou nome equivalente) usada em todo ponto que grava senha: `StoreUserRequest`, `UpdateUserRequest`, `UpdateOwnPasswordRequest`, `ResetPasswordRequest` e as três validações do `EmployeeService`. Mantém `PlaintextPassword` onde já existe.
2. **Requisitos:** mínimo **8** e máximo 64 caracteres (`mb_strlen`), no máximo 72 bytes (`strlen`, limite do bcrypt); qualquer caractere é aceito; sem exigência de maiúscula, número ou símbolo; recusa senha da lista de senhas comuns.
3. **Lista de senhas comuns:**
   - Fonte: SecLists, `Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt` (licença MIT). O arquivo entra no repositório com a licença e um `README` que registra a URL e o commit de origem.
   - Preparação (feita uma vez, com o script versionado ao lado): normalizar para minúsculas, remover espaços nas pontas, descartar entradas abaixo do mínimo (a regra de tamanho já as recusa) e remover duplicadas. Resultado em `api/resources/security/common-passwords.txt`, fora da pasta pública, nunca servido pela web nem enviado ao frontend.
   - Consulta: a regra carrega a lista (`.txt`) uma vez por processo, como chaves de um array (`isset` em tempo constante), e compara a senha normalizada do mesmo jeito.
   - Para atualizar: baixar de novo, rodar o script, conferir a diferença.
4. **Mensagens:** cada motivo de recusa (curta, longa demais, mais de 72 bytes, comum) tem mensagem própria, traduzida no frontend, com orientação ("use uma frase fácil de lembrar"). A de 72 bytes explica que letras acentuadas ocupam mais espaço.
5. **Testes existentes:** testes e fixtures que gravam senhas presentes na lista de senhas comuns (por exemplo `password123`) passam a usar outras senhas.

## Escopo — Senha provisória (D2, D12, D15)

1. **Migration nova** em `users`: `password_must_change` (boolean, default `false`), `password_changed_at` (timestamp, nulo) e `temporary_password_expires_at` (timestamp, nulo).
2. **Liga** (`password_must_change = true` e `temporary_password_expires_at = now() + prazo`), sempre no Service: `UserService::create`; `UserService::update` com senha nova para **outra** pessoa (já encerra as sessões — TASK-760); "Criar acesso" e troca de senha pela ficha do funcionário; `ProductionSeeder` e `UserSeeder`. Prazo em `config/auth.php`: **72 horas**.
3. **Desliga** (`false`, `temporary_password_expires_at = null`, `password_changed_at = now()`): `changeOwnPassword`, `PasswordRecoveryService::reset` e o administrador alterando a própria senha.
4. **Não mexe:** vincular usuário existente a uma ficha (regra 6 do documento do módulo), editar sem senha.
5. **Troca no primeiro acesso:** com `password_must_change = true`, `PUT /me/password` dispensa `current_password`. Dentro da transação, com a linha do usuário bloqueada (`lockForUpdate`, como em `changeOwnPassword`), a API confere: o token da sessão ainda existe (a redefinição pelo administrador apaga os tokens), a pendência continua e a provisória não venceu. Depois recusa (422) nova senha igual à provisória (`Hash::check`). Sem a pendência, o endpoint segue como hoje (TASK-756).
6. **Senha provisória vencida:**
   - **No login:** confere a senha e, se ela for provisória e estiver vencida, recusa sem abrir sessão, com o código `temporary_password_expired`. Vale nos dois pontos que abrem sessão: `LoginController` e `LoginCodeService` (login com código por e-mail).
   - **Com a tela de primeiro acesso aberta:** a troca é recusada, os tokens da conta são apagados e a resposta traz o mesmo código; o middleware faz o mesmo em qualquer chamada dessa sessão.
   - A mensagem orienta a pedir nova senha ao administrador. A recuperação por e-mail continua funcionando e resolve a situação.
7. **`/api/me`** devolve `pending_actions` (aqui só `password_change`). A lista de usuários não expõe a flag.
8. **Middleware** (`EnsureNoPendingAccountActions` ou equivalente), depois do `EnsureActiveUser`: com pendência, 403 `{ message, code: "password_change_required" }`. Liberados: `GET /me`, `POST /logout`, `PUT /me/password`.
9. **Factory e seeders de dados de exemplo:** `UserFactory` sem pendência, com estado `mustChangePassword()`; seeders de demonstração, capturas do guia e e2e criam contas sem pendência.

## Escopo — Web

1. A auth store guarda `pending_actions` (do `/me` e do login); `AuthUser` ganha o campo.
2. Rota `/primeiro-acesso` (`name: "first-access"`), com `meta: { requiresAuth: true, hideShell: true }`; o `App.vue` passa a esconder o shell também por `hideShell` (D11). Atualizar a seção de rotas do `AGENTS.md`. Seção "Criar sua senha": nova senha e confirmação, com os requisitos visíveis e validados na tela. A tela não guarda a senha provisória digitada no login (manter senha em memória do navegador é um risco), então a comparação "nova igual à provisória" acontece na API e o erro 422 aparece no campo da nova senha. Ao concluir, recarrega o `/me` e segue para `redirect` ou `/dashboard`. Botão "Sair".
3. Guard: com pendência, rotas autenticadas vão para `first-access`; sem pendência, `first-access` vai para `/dashboard`.
4. Interceptor: 403 `password_change_required` marca o estado na auth store e o `App.vue` navega (mesmo padrão do 401, D13).
5. Login e tela de primeiro acesso: mensagem para `temporary_password_expired`; na tela, a sessão local é limpa e a pessoa volta ao login com o aviso.
6. Formulários de usuário, funcionário, Configurações e redefinição de senha mostram os requisitos novos (8 a 64 caracteres, sem exigência de tipos) e traduzem os erros. Catálogos pt-BR e en.

## Critérios de aceite

- [ ] Usuário criado pela tela de usuários, por "Criar acesso" ou pelo seeder do primeiro admin entra e cai em `/primeiro-acesso`; outras chamadas autenticadas respondem 403 `password_change_required`.
- [ ] A troca no primeiro acesso não pede a senha atual, recusa a provisória como nova senha e, depois de concluída, a provisória não entra mais.
- [ ] Senha provisória vencida não entra, nem pelo login com código por e-mail; vencida com a tela aberta, a troca é recusada e a sessão termina; a mensagem orienta; a recuperação por e-mail resolve.
- [ ] Se o administrador redefine a senha enquanto a pessoa está na tela de primeiro acesso, a troca dela é recusada (o token já não existe) e prevalece a senha do administrador.
- [ ] Redefinição pelo administrador liga a pendência e o prazo; o administrador alterando a própria senha não liga; o link de recuperação desliga.
- [ ] Vincular usuário existente a funcionário não muda nada da senha.
- [ ] Todos os pontos que gravam senha usam a mesma regra: aceitam senha de 8 a 64 caracteres sem tipos obrigatórios, recusam 7 e 65 caracteres, mais de 72 bytes e senha da lista.
- [ ] Testes Pest: regra (tamanho, bytes, lista, normalização), middleware, cada ponto que liga e desliga, vencimento no login com senha e com código, troca concorrente com redefinição pelo administrador, login e RBAC. Testes Vitest: guard, interceptor, tela, mensagens.
- [ ] `docs/modules/usuarios-e-funcionarios.md` passa de "Planejada" para "Implementada".

**Fora do escopo:** aceite dos Termos (781b), convite (781c), segundo fator (782), senha provisória gerada pelo sistema, histórico e expiração periódica.
