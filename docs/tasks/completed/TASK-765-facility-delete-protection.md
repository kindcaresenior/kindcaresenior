# TASK-765 — Fechar uma instituição sem vínculos ativos

**Status:** Concluída (na `develop`, `b81a938`). Concorrência conferida em MariaDB pela [TASK-772](../TASK-772-mariadb-concurrency-check.md).\
**Branch:** `fix/TASK-765-facility-delete-protection`\
**Prioridade:** alta.

A primeira entrega desta task não depende da transferência de residentes ([TASK-769](../TASK-769-resident-transfer.md)), de logística de medicamentos nem de reescrever relatórios. Ela só impede que uma unidade em uso seja fechada e garante que uma unidade fechada saia da operação sem perder o histórico.

## Problema

Em **Instituição**, o administrador pode excluir uma unidade que tem residentes, funcionários e usuários. A janela pede só uma confirmação e não diz o que existe na unidade. No `main`, `FacilityService::delete()` chama `$facility->delete()` sem nenhuma verificação.

Na instalação da Hostinger, com o código do `main`, o responsável confirmou uma exclusão que deixou `status = active` e `deleted_at` preenchido. Os vínculos continuaram operando: a equipe continuou com acesso e as doses continuaram sendo geradas. Antes do deploy nessa instalação, decidir com o responsável entre recriar o banco ou regularizar os vínculos da unidade. O banco local tem uma instituição e nenhuma excluída.

## Implementação

- **Banco:** a migration `2026_12_05_000001_close_facilities_with_closed_at` cria `closed_at`, copia o `deleted_at` de unidades já excluídas para `closed_at` e remove `status` e `deleted_at`. A migration de dados do "Armário Geral" passou a funcionar com os dois esquemas, porque os testes a executam de novo.
- **API:**
  - `GET /api/facilities/{facility}/closing-review` devolve `active_links` e `warnings`.
  - `POST /api/facilities/{facility}/close` fecha sob trava e recusa com 409 (`FACILITY_IN_USE`). Não existe mais `DELETE`.
  - A unidade fechada responde 404 ao abrir, editar, conferir ou fechar, e sai da lista e do resumo da rede. O resumo devolve `in_use` no lugar de `active`.
  - `FacilityService::lockForAssignment()` recusa unidade fechada para usuário, funcionário, residente (cadastro e reativação) e ala (`WingService`).
- **Web:**
  - A ação **Fechar instituição** abre a tela de conferência (`FacilityCloseDialog`). Se a API recusar na confirmação, a conferência é recarregada.
  - O selo e o filtro mostram só **Ativa** e **Em uso**, e o formulário perdeu o campo de status.
  - Os textos em pt-BR e en, o guia e `docs/modules/usuarios-e-funcionarios.md` foram atualizados.
- **Conferência no navegador (05/12):** a 1280 e a 360 px, em pt-BR, com o banco local migrado:
  - a unidade com vínculos ativos mostra o que impede e não deixa confirmar;
  - uma unidade de teste só com avisos ("Unidade de teste TASK-765") foi fechada, e a API passou a responder 404 para ela;
  - a unidade fica fechada no banco local.

## Ajustes do review (05/12/2026)

Os quatro pontos foram confirmados no código. **Decisões do responsável (05/12):** A1, B1 e C (as doses pendentes ficam). O banco da Hostinger é de teste e será apagado e recriado no deploy. Todos os ajustes foram aplicados e estão listados no fim de cada ponto.

### 1. P1 · O agendador gera doses para a unidade fechada

`MedicationScheduleGenerator::generateForDate()` escolhe as prescrições pelo status da prescrição, pelo medicamento e pela vigência. Ele não consulta a unidade nem o status do residente.

O responsável pelo review reproduziu o caso: uma unidade fechada com um residente de alta e uma prescrição ainda ativa recebeu três doses novas no dia seguinte.

**A causa é anterior à 765:** uma unidade aberta também gera doses para residente que saiu (alta, transferência externa ou óbito) enquanto a prescrição continuar ativa. Na unidade fechada, isso fica pior, porque ninguém vê nem administra essas doses.

**Decisão A — alcance da correção:**

| Opção | Consequência |
|---|---|
| **A1 (recomendada)** Na 765, não gerar doses para unidade fechada (`closed_at` preenchido). Abrir uma task própria para o status do residente. | Resolve o fechamento sem decisão clínica. Prescrições e doses históricas ficam como estão. |
| **A2** Na 765, também não gerar doses para residente que saiu (alta, transferido, óbito). | Cobre a causa, mas muda o comportamento das unidades abertas. Precisa de testes da agenda e da Adesão. Licença e hospitalização continuam fora, porque são decisão clínica. |

Em qualquer opção, as doses pendentes já geradas não são apagadas: nada é movido nem apagado no fechamento (decisão 2).

**Aplicado (A1):**
- `generateForDate()` ignora as prescrições de residentes de unidade fechada.
- A checagem fica só na geração diária, não em `appliesOn()`. Uma sincronização que achasse a prescrição sem efeito apagaria as doses pendentes, e o fechamento não move nem apaga nada.
- Há teste em `MedicationScheduleGeneratorTest`.
- A situação do residente que saiu foi para a [TASK-770](TASK-770-doses-after-resident-exit.md).

### 2. P2 · O formulário de funcionário oferece alas de unidade fechada

`GET /api/wings?facility_id=…` (`IndexWingRequest`) aceita qualquer instituição existente. O formulário de funcionário (`EmployeeFormView.vue`, via `web/src/modules/wings/api.ts`) carrega as alas da unidade do funcionário. Ao abrir um funcionário inativo de uma unidade fechada, a tela oferece alas que a gravação depois recusa.

**Aplicado:**
- `IndexWingRequest` aceita só unidades abertas e responde 422 para uma unidade fechada. Há teste em `WingAssignmentTest`.
- A tela não precisou mudar: o seletor de unidade do formulário só lista unidades abertas, e a lista de alas não é preenchida quando a API recusa.

### 3. P2 · O resultado do fechamento pode atingir o diálogo de outra instituição

Em `FacilityListView.vue`, `confirmClose()` espera a resposta da API e depois fecha o diálogo aberto ou repassa o erro para ele, sem conferir qual instituição está aberta naquele momento.

Exemplo: o administrador confirma o fechamento de A, dispensa o diálogo e abre B antes da resposta. O sucesso de A fecha o diálogo de B, e uma falha de A aparece no diálogo de B.

**Aplicado:**
- `confirmClose()` só altera o diálogo se ele ainda mostrar a mesma instituição.
- Com o diálogo dispensado, uma falha aparece em um aviso flutuante (toast), e o sucesso também.
- Há teste com a resposta atrasada em `FacilityListView.test.ts`.

### 4. Deploy · usuários ativos de uma unidade excluída antes da 765

A migration copia `deleted_at` para `closed_at` e não mexe nos vínculos. Na Hostinger, a unidade excluída ainda tem vínculos ativos. Depois do deploy, ela fica fechada, mas os usuários ativos dela continuam entrando, porque `EnsureActiveUser` só confere o status da conta.

**Decisão B — o que fazer antes ou durante o deploy:**

| Opção | Consequência |
|---|---|
| **B1 (recomendada)** Regularizar à mão antes do deploy, ou recriar o banco (MVP). A migration recusa rodar se uma unidade excluída tiver vínculo ativo, com uma mensagem que lista as unidades. | O deploy não deixa uma unidade fechada em uso. Exige agir antes de publicar. |
| **B2** Só regularizar à mão, sem a checagem na migration | Mais simples, mas depende de lembrar. |
| **B3** Bloquear no `EnsureActiveUser` o acesso de quem pertence a uma unidade fechada | Protege em qualquer caso, com uma consulta a mais por requisição. Pelo ciclo, isso só acontece com dados anteriores à 765. |

**Aplicado (B1):**
- A migration recusa rodar enquanto houver unidade excluída com vínculo ativo e lista quais são.
- Há teste em `tests/RealTransactions/CloseFacilitiesMigrationTest.php`.
- Na Hostinger, o banco será recriado.

**Decisão C — doses do legado:** se a unidade da Hostinger tiver prescrições ativas, a opção A1 já impede novas doses depois do deploy. As doses pendentes existentes continuam lá. Confirmar se elas podem ficar, ou se a regularização deve suspender essas prescrições.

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

- [x] Cada tipo de vínculo ativo impede o fechamento, com 409 (`FACILITY_IN_USE`). Vínculos históricos, alas, locais de armazenamento e medicamentos não impedem.
- [x] Só o administrador fecha. A tela mostra os vínculos que impedem e os avisos antes da confirmação. A API confere de novo sob trava ao confirmar.
- [x] Avisos (escalas, plantões futuros, estoque, alas, locais) não impedem o fechamento, e nada é movido ou apagado.
- [x] Não existe mais `facilities.status`. A unidade aparece como Ativa ou Em uso, conforme os vínculos ativos.
- [x] Unidade aberta: todos os dados, inclusive o CNPJ, podem ser editados. Unidade fechada: a edição é recusada.
- [x] Um cadastro novo com o CNPJ de uma unidade fechada é recusado.
- [x] O fechamento é definitivo: nenhuma chamada à API reabre ou edita a unidade.
- [x] O cadastro, o ID e os registros vinculados permanecem no banco e continuam acessíveis pelas relações. A unidade sai da lista operacional e do resumo da rede.
- [x] A unidade fechada é recusada como destino e em reativações: usuário, funcionário, residente e ala.
- [x] Em MariaDB, cadastro, movimentação ou reativação simultâneos ao fechamento preservam a regra: ou o vínculo é gravado e o fechamento é recusado, ou o fechamento acontece e o vínculo é recusado. Conferência automatizada pelo harness `api/tests/Concurrency/run.php` e executada manualmente, sem CI, em 07/12/2026 ([TASK-772](../TASK-772-mariadb-concurrency-check.md#resultado)), em MariaDB 12.3.4 com `READ-COMMITTED`. Cadastro, reativação e movimentação de residente, funcionário e usuário, mais criação e vínculo de ala, nas duas ordens: todas as rodadas passaram, com espera pela trava observada. A ala fica vinculada à unidade fechada quando foi gravada antes do fechamento.
- [x] Selos, filtros e confirmações em pt-BR e en, conferidos em computador e celular. A tela foi conferida em pt-BR; o inglês, pelos testes de troca de idioma e de paridade das chaves.
- [x] O guia descreve o fechamento.
- [x] Pest, Pint, Vitest, lint e build passam.
