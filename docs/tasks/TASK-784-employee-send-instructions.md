# TASK-784 — "Enviar e-mail com instruções de primeiro acesso" não envia nada

**Status:** Em revisão — opção B escolhida em 10/12/2026, implementada no PR da TASK-781c.
**Relacionadas:** [TASK-781c](TASK-781c-email-invitation.md) (convite por e-mail; o convite pela ficha do funcionário ficou fora do escopo).
**Referências:** `web/src/modules/funcionarios/views/EmployeeFormView.vue`, `web/src/modules/funcionarios/messages.ts`, `api/app/Http/Requests/{StoreEmployeeRequest,UpdateEmployeeRequest}.php`, `api/app/Services/{EmployeeService,UserInvitationService}.php`.

## Problema

Na ficha do funcionário, ao criar o acesso, há a caixa "Enviar e-mail com instruções de primeiro acesso". A tela envia `send_instructions`, a API valida o campo e **o ignora**: nenhum e-mail é gerado e ninguém é avisado. O administrador acredita que a pessoa recebeu as instruções.

O defeito é anterior à TASK-781c.

## Opções

| | Opção | Efeito |
|---|---|---|
| A | Remover a caixa e o campo `send_instructions` | Menor mudança. O convite continua só na tela de usuários. |
| **B (escolhida)** | A caixa passa a enviar o convite da 781c | A pessoa recebe o link e cria a própria senha. Marcada, esconde a senha provisória; com o convite desligado, aparece desabilitada com a explicação, como na tela de usuários. |
| C | Enviar um e-mail só com instruções (endereço do login, sem senha) | Mantém a senha provisória, entregue pelo administrador. Exige uma notificação nova. |

## Critérios de aceite (comuns)

- [x] Nenhuma opção da tela promete um envio que não acontece.
- [x] Guia de uso e `docs/modules/usuarios-e-funcionarios.md` atualizados.
- [x] Testes Pest e Vitest do comportamento escolhido, com RBAC. Criar e editar funcionário é só do admin, que é a raiz do sistema, então não há isolamento entre unidades a testar no envio.

**Fora do escopo:** convite em massa, convite para familiares, link copiável.
