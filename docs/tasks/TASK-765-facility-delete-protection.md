# TASK-765 — Fechar uma instituição sem vínculos ativos

**Status:** Em revisão. Decisões 1 a 4 confirmadas em 05/12. Aguarda a autorização para iniciar a implementação.\
**Branch:** `fix/TASK-765-facility-delete-protection`\
**Prioridade:** alta.

A primeira entrega desta task não depende da transferência de residentes ([TASK-769](TASK-769-resident-transfer.md)), de logística de medicamentos nem de reescrever relatórios. Ela só impede que uma unidade em uso seja fechada e garante que uma unidade fechada saia da operação sem perder o histórico.

## Problema

Em **Instituição**, o administrador pode excluir uma unidade que tem residentes, funcionários e usuários. A janela pede só uma confirmação e não diz o que existe na unidade. No `main`, `FacilityService::delete()` chama `$facility->delete()` sem nenhuma verificação.

Na instalação da Hostinger, com o código do `main`, o responsável confirmou uma exclusão que deixou `status = active` e `deleted_at` preenchido. Os vínculos continuaram operando: a equipe continuou com acesso e as doses continuaram sendo geradas. Antes do deploy nessa instalação, decidir com o responsável entre recriar o banco ou regularizar os vínculos da unidade. O banco local tem uma instituição e nenhuma excluída.

## Situação atual na branch (modelo anterior)

A branch implementa o modelo anterior, com inativação reversível e exclusão lógica:

- `FacilityService::delete()` recusa com 409 (`FACILITY_IN_USE`) quando há vínculo ativo, sob trava da linha da instituição. Sem vínculo ativo, exclui direto, com `SoftDeletes`.
- A edição permite `active` ↔ `inactive` e impede desativar uma unidade em uso.
- A lista calcula `in_use` e aceita o filtro `status=in_use`. A Web tem selo, filtro e um diálogo para a recusa.
- Usuários e funcionários passam por `FacilityService::lockForAssignment()`. A criação e a reativação de residente e a criação de ala ainda ficam fora dessa trava.
- Os FormRequests de usuário, funcionário e ala recusam uma instituição excluída (`withoutTrashed`).

Estas partes servem para qualquer modelo: a contagem de vínculos ativos, o 409 e a trava. O que depende das decisões abaixo é a inativação reversível, a exclusão lógica e os textos que falam em "desativar" e "Ative-a" (erros, guia `team.messages.ts` e `docs/modules/usuarios-e-funcionarios.md`).

## Vínculo ativo

Usuário (inclusive administrador) ou funcionário ativo, ou residente ativo, em licença, hospitalizado ou em pré-admissão. Alas, locais de armazenamento, medicamentos e cadastros inativos não contam. **“Em uso” é calculado** pelos vínculos ativos e não é gravado.

Uma unidade com residentes ativos continua operando, mas não pode ser fechada enquanto eles estiverem vinculados. Até a TASK-769 existir, um residente deixa de ser vínculo ativo só quando a saída é registrada. Cadastrá-lo de novo em outra unidade dividiria o histórico em duas fichas e não é uma alternativa.

## Decisões confirmadas (05/12/2026)

### 1. Fechar com `closed_at`, sem exclusão lógica

A instituição ganha `closed_at`, uma data e hora opcional, e perde o `SoftDeletes`. O cadastro e o ID continuam acessíveis pelas relações (`$resident->facility`, `$user->facility`), então o histórico mostra o nome da unidade sem `withTrashed`.

- Fechar é irreversível: nenhuma rota reabre a unidade, e a edição é recusada depois do fechamento.
- Retomar a operação exige uma instituição nova, com outro ID. O histórico continua no cadastro original.
- Os fluxos operacionais conferem de forma explícita se a unidade está aberta. **Não usar um escopo global**, que recriaria o problema das relações da exclusão lógica. Usar um escopo explícito (por exemplo `operational()`) na lista, ao abrir e editar, no resumo da rede, nas opções de ala, na validação de destino (`Rule::exists`) e na trava.

### 2. Fechar em uma etapa, com tela de conferência

Não há estado "Em encerramento" gravado. **Fechar instituição** abre uma tela de conferência, calculada na hora:

- **Vínculos ativos bloqueiam o fechamento.**
- **Avisos, que não bloqueiam:** escala semanal e plantões futuros (`staff_shifts`, `on_call_shifts`, `staff_schedule_cycles`), saldo de estoque, alas e locais de armazenamento. No MVP, nada é movido nem apagado automaticamente: esses registros ficam com a unidade fechada.
- **Ao confirmar, a API confere tudo de novo sob a trava da instituição**, porque a situação pode mudar com a tela aberta. Ela recusa com 409 (`FACILITY_IN_USE`) se houver um vínculo ativo.

### 3. Remover `facilities.status`

| `closed_at` | Vínculos ativos | Como aparece |
|---|---|---|
| vazio | não | **Ativa** |
| vazio | sim | **Em uso** |
| preenchido | — | **Fechada**, só onde houver acesso ao histórico (TASK-768) |

No MVP, o banco pode ser recriado, então não há conversão de `inactive` legado. Somem o "Inativa" da tela e do filtro e os textos "desativar" e "Ative-a".

### 4. Edição e CNPJ

- **Enquanto a unidade está aberta**, todos os dados do cadastro podem ser editados, inclusive o CNPJ: é possível corrigir um erro de digitação ou preencher um CNPJ vazio. Mudar de endereço, nome ou contatos é editar a mesma unidade, sem fechá-la.
- **Depois de fechada, nada muda.** O cadastro fica só para leitura, inclusive o CNPJ.
- **O CNPJ não é reciclado.** A unidade fechada mantém o CNPJ dela, e o índice único continua valendo. Um cadastro novo com esse CNPJ é recusado.

## Escopo

- **API, fechar:** `POST /api/facilities/{facility}/close`, só para administrador. Trava a linha, confere os vínculos ativos e grava `closed_at`. O `DELETE` de instituição deixa de existir.
- **API, depois do fechamento:** recusar abrir e editar a unidade e recusá-la como destino. Na mesma trava, recusar novos vínculos e reativações: cadastrar, mover ou reativar usuário e funcionário, cadastrar ou reativar residente e criar ou vincular ala.
- **API, lista:** a unidade fechada sai da lista operacional e do resumo da rede. Continuam `in_use` e o filtro "Em uso".
- **API, conferência:** um endpoint com os vínculos ativos, que bloqueiam, e os avisos da decisão 2, para a tela de conferência.
- **Web:** a ação **Fechar instituição**, que abre a tela de conferência. Ela explica que o fechamento é definitivo, que o histórico fica preservado e que uma nova operação exige outro cadastro. Mostra os avisos. Se houver vínculo ativo, mostra o que impede e não permite confirmar. Se a API recusar na confirmação, a tela mostra o motivo. O selo e o filtro passam a ter só **Ativa** e **Em uso**. A unidade fechada não tem ação de editar.
- **Textos e docs:** erros em pt-BR e en, a dica de "Cadastrar e editar instituições" (`team.messages.ts`) e a regra em `docs/modules/usuarios-e-funcionarios.md`.

**Impacto esperado nos testes:**

- **API:** `api/tests/Feature/FacilityTest.php` (os casos de exclusão e de `inactive`), um caso de `api/tests/Feature/StorageLocationRulesTest.php` que cria instituição excluída e a fábrica de instituições.
- **Web:** o módulo `web/src/modules/facilities` (`api.ts`, `store.ts`, a lista, o formulário e três testes).
- **Concorrência:** um teste de concorrência real cabe em `api/tests/RealTransactions`.

**Fora do escopo:** transferir residentes (TASK-769), mover estoque entre unidades, mover ou apagar escalas e plantões, consultar o histórico (TASK-768) e liberar o CNPJ de uma unidade fechada para outro cadastro.

## Critérios de aceite

- [ ] Cada tipo de vínculo ativo impede o fechamento, com 409 (`FACILITY_IN_USE`). Vínculos históricos, alas, locais de armazenamento e medicamentos não impedem.
- [ ] Só o administrador fecha. A tela mostra os vínculos que impedem e os avisos antes da confirmação. A API confere de novo sob trava ao confirmar.
- [ ] Avisos (escalas, plantões futuros, estoque, alas, locais) não impedem o fechamento, e nada é movido ou apagado.
- [ ] Não existe mais `facilities.status`. A unidade aparece como Ativa ou Em uso, conforme os vínculos ativos.
- [ ] Unidade aberta: todos os dados, inclusive o CNPJ, podem ser editados. Unidade fechada: a edição é recusada.
- [ ] Um cadastro novo com o CNPJ de uma unidade fechada é recusado.
- [ ] O fechamento é definitivo: nenhuma chamada à API reabre ou edita a unidade.
- [ ] O cadastro, o ID e os registros vinculados permanecem no banco e continuam acessíveis pelas relações. A unidade sai da lista operacional e do resumo da rede.
- [ ] A unidade fechada é recusada como destino e em reativações: usuário, funcionário, residente e ala.
- [ ] Em MariaDB, cadastro, movimentação ou reativação simultâneos ao fechamento preservam a regra: ou o vínculo é gravado e o fechamento é recusado, ou o fechamento acontece e o vínculo é recusado. Registrar se a conferência foi automatizada ou manual.
- [ ] Selos, filtros e confirmações em pt-BR e en, conferidos em computador e celular.
- [ ] O guia descreve o fechamento.
- [ ] Pest, Pint, Vitest, lint e build passam.
