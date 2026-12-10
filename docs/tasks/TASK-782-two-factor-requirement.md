# TASK-782 — Exigir segundo fator de autenticação (AAL2)

**Status:** Rascunho — opções em aberto, para revisão.
**Branch:** `feature/TASK-782-two-factor-requirement`
**Visão geral:** [TASK-781](completed/TASK-781-account-first-access.md) (D19).
**Referências:** NIST SP 800-63B-4 (AAL2), `api/app/Services/SystemSettingsService.php` e `/api/settings`, login com código por e-mail ([TASK-758a](completed/TASK-758a-login-code-basic.md) e [TASK-758b](completed/TASK-758b-login-code-hardening.md)), `api/config/auth.php` (`login_code_enabled`), tela de Configurações.

## Contexto

A TASK-781a adota uma política de senha própria, baseada na NIST (mínimo de 8 caracteres). O nível AAL2 pede dois fatores distintos. Hoje o login só pede um código por e-mail depois de erros de senha (TASK-758), o que não é um segundo fator.

## Objetivo

Uma opção nas configurações do sistema, controlada pelo administrador, que passa a exigir o segundo fator no login, para todos ou para papéis escolhidos.

## Pontos em aberto

1. **Qual fator.** Aplicativo autenticador (TOTP), código por e-mail, ou os dois. A NIST não aceita e-mail como autenticador fora de banda para AAL2, então um código por e-mail não atingiria o nível; TOTP atinge.
2. **Quem é obrigado.** Todos, só administradores, ou uma lista de papéis.
3. **Cadastro do fator.** Tela de configuração do TOTP (QR code) no primeiro acesso depois de ligar a opção, reaproveitando a tela `/primeiro-acesso` da 781a como nova pendência.
4. **Recuperação.** Códigos de recuperação de uso único, e o administrador zerando o fator de outra pessoa.
5. **Dependências.** Biblioteca de TOTP (justificar no PR, como pede o `CONTRIBUTING.md`).
6. **Mínimo da senha.** A 781a adotou 8. A NIST aceita 8 quando a senha faz parte de um MFA; com o segundo fator obrigatório, o sistema fica dentro dessa recomendação.

**Fora do escopo:** AAL3 (chaves de segurança, passkeys), registrada como evolução na TASK-781.
