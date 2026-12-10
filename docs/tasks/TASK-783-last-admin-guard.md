# TASK-783 — Impedir que a instalação fique sem administrador ativo

**Status:** Planejada — aguardando revisão.
**Branch:** `feature/TASK-783-last-admin-guard`
**Visão geral:** [TASK-781](completed/TASK-781-account-first-access.md) (D18).
**Referências:** `api/app/Policies/UserPolicy.php` (`update` e `delete` liberam qualquer administrador, sem outra condição), `api/app/Services/UserService.php` (`update` com `status` e papel, `delete`), `api/app/Services/EmployeeService.php` (`deactivateUser`, `delete`, `attachCandidate` com `syncRoles`), [`docs/modules/usuarios-e-funcionarios.md`](../modules/usuarios-e-funcionarios.md).

## Problema

Nada impede que o último administrador ativo se desative, se exclua ou perca o papel. Se isso acontecer, ninguém consegue gerenciar usuários, e só o banco ou o seeder resolve.

## Regra

**Administrador ativo** é um usuário não excluído, com `status = active` e o papel `admin`. Uma operação que deixaria a instalação com **zero** administradores ativos é recusada com 422 e uma mensagem própria (`last_active_admin`).

## Pontos que precisam da checagem (todos no backend)

1. Tela de usuários: desativar, excluir ou trocar o papel de um administrador (`UserService::update` e `delete`).
2. Tela de funcionários: desativar ou excluir a ficha de um funcionário vinculado a um administrador (`EmployeeService::deactivateUser` e `delete`).
3. Vínculo pela ficha: o papel passa a ser o do funcionário (regra 6), o que pode tirar o `admin` de alguém (`attachCandidate`).

A checagem é uma consulta simples (`count` de administradores ativos, excluindo o alvo) dentro da transação da operação. Sem trava de concorrência (MVP).

## Escopo — Web

A mensagem `last_active_admin` aparece traduzida nas telas de usuários e de funcionários. Sem mudança de layout.

## Critérios de aceite

- [ ] Com um só administrador ativo, desativá-lo, excluí-lo ou trocar o papel dele (pela tela de usuários, pela ficha ou pelo vínculo) responde 422 `last_active_admin` e nada muda.
- [ ] Com dois administradores ativos, as mesmas operações funcionam em um deles.
- [ ] Administrador inativo ou excluído não conta.
- [ ] Testes Pest para cada ponto; testes Vitest das mensagens; paridade de idiomas.
- [ ] `docs/modules/usuarios-e-funcionarios.md` atualizado.

## Para a revisão

1. A regra é por instalação ou por unidade (uma unidade pode ficar sem administrador próprio)? A proposta é por instalação, porque o administrador gerencia todas as unidades.

**Fora do escopo:** papel Owner, transferência de propriedade, várias organizações.
