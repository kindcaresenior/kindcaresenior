# TASK-769 — Transferir residente para outra unidade

**Status:** Adiada. Retomar quando a transferência interna for uma necessidade do piloto. As decisões abaixo continuam em aberto. Em 07/12/2026, a transferência manual atendia todos os recursos e não havia necessidade no piloto.\
**Branch:** `feature/TASK-769a-resident-transfer-api`, `feature/TASK-769b-resident-transfer-reports`, `feature/TASK-769c-resident-transfer-web`\
**Depende de:** [TASK-765](completed/TASK-765-facility-delete-protection.md), que define como a unidade fecha e qual trava recusa destinos fechados.

## Por que está adiada

Hoje uma unidade com residentes vinculados continua operando, mas não pode fechar enquanto esses vínculos estiverem ativos (TASK-765). Para fechar, cada residente precisa ter a saída registrada.

Duplicar a ficha na outra unidade dividiria o histórico em duas e não é uma alternativa. Quando a transferência entrar no escopo, ela mantém a mesma ficha. API, consultas e Web são liberadas juntas (decisão 6).

**Ordem para retomar:**

1. Primeiro, quem assume a próxima dose e como o destino confirma que tem o medicamento (decisão 7).
2. Depois, quais dados a origem consulta após a mudança (decisão 2).
3. Em seguida, doses já checadas e na fronteira (3), dieta no mesmo dia (4) e Ocupação (5).
4. Por fim, reconfirmar a atribuição do histórico (1).

## Objetivo

Permitir que um residente mude de unidade com a mesma ficha, sem que os relatórios percam em qual casa ele estava em cada data. Caso real: uma casa vai fechar, e os residentes vão para outra.

Hoje nenhuma tela troca a unidade de um residente. Cadastrá-lo de novo na outra casa começa uma ficha vazia, sem alergias nem histórico.

## Proposta de 04/12/2026 e decisões mantidas

- A transferência troca o `facility_id` e preserva a ficha do residente.
- A proposta de 04/12 registra a mudança em `resident_moves` e usa o instante da transferência para atribuição histórica em relatórios, buscas e agenda. A escolha sobre a atribuição do histórico foi reaberta.
- Só o administrador transfere.
- As prescrições são encerradas, e a casa nova cadastra outras com os medicamentos dela.

## Decisões pendentes antes da implementação

1. **Atribuição do histórico.** **A (recomendada):** manter os registros atribuídos à unidade onde ocorreram, conforme a proposta de 04/12. Exige `resident_moves` e a 769b. Preserva o histórico da origem para o piloto da TASK-768. **B:** atribuir os registros de quem foi transferido à nova unidade. Simplifica as consultas, mas a origem perde esses registros no relatório, reduzindo a utilidade da TASK-768. A tabela e os critérios temporais deste documento descrevem a opção A.
2. **Agenda da unidade de origem.** Definir quais dados mínimos do residente acompanham uma dose histórica em cada resposta da API. A origem pode consultar suas doses antigas. A ficha atual completa fica protegida, inclusive na resposta de checagem, que hoje pode serializar o residente carregado inteiro.
3. **Doses na fronteira da transferência.** Definir o tratamento da dose prevista no instante exato, de doses futuras pendentes e das futuras já administradas por antecipação. O horário programado e o da administração podem cair em lados diferentes da mudança. Definir como autorização, relatórios e estoque tratarão esses casos. A checagem já trava a dose em `MedicationAdministrationService`. Testar checagem e transferência simultâneas, com uma única baixa no estoque correto.
4. **Vigência da dieta.** Definir o instante em que termina na origem e começa no destino quando a mudança ocorre no meio do dia. `valid_from` é armazenado em uma coluna de data e hora, e a API recebe só `Y-m-d`. O aceite precisa cobrir a cozinha nas duas unidades no dia da mudança.
5. **Ocupação.** Separar o estado atual da lista no fim do período e das admissões e altas históricas. Definir a unidade dessas datas de calendário quando coincidem com a data local da transferência e como representar a transferência nos indicadores.
6. **Liberação conjunta.** Escolher entre integrar os três recortes em um único merge ou liberar em etapas com a operação bloqueada na API até a entrega da 769c e da 769b. A transferência só fica disponível quando API, consultas e Web funcionarem juntas.
7. **Continuidade da medicação em uma transferência individual.** O saldo compartilhado permanece na origem, que pode continuar atendendo os demais residentes. Hoje o estoque pertence à instituição e o sistema não separa um saldo próprio do residente. Definir como a equipe do destino confirma a disponibilidade do medicamento e assume a próxima dose quando as prescrições da origem forem encerradas. Se houver medicamento próprio da pessoa ou envio de parte do estoque entre unidades, definir em escopo próprio como registrar essa entrega e o recebimento. A transferência da ficha não movimenta saldo.

## Tabela `resident_moves` na opção A

Uma linha por mudança. Quem nunca mudou não tem linha, então não há conversão de dados.

| Campo | O que guarda |
|---|---|
| `resident_id` | Quem mudou |
| `facility_id` | Casa de onde saiu, lida do residente antes da troca |
| `move_to_facility_id` | Casa para onde foi |
| `moved_at` | Data e hora da mudança, gravadas pelo servidor em UTC |

A casa atual continua sendo `residents.facility_id` e não é repetida aqui.

## Em qual casa o residente estava na opção A

Uma regra só, usada por todos os relatórios:

1. Procurar a primeira mudança do residente com `moved_at` **depois** da hora do registro.
2. Se existir, a casa é a `facility_id` dessa mudança (de onde ele saiu).
3. Se não existir, é a casa atual do residente.

**Exemplo:** Maria muda da casa A para a B em 01/02 às 14h, e da B para a C em 01/06 às 10h.

| Registro | Casa |
|---|---|
| 31/01 às 20h | A |
| 01/02 às 8h | A |
| 01/02 às 14h (a hora exata da mudança) | B |
| 01/02 às 20h | B |
| 01/07 | C |

Um relatório de 15/01 a 15/02 se divide: a casa A mostra até a mudança, e a B, a partir dela. Nenhum registro se repete nem some.

## 769a — API: transferir

`POST /api/residents/{resident}/transfer` com `move_to_facility_id`. Tudo na mesma transação: se uma parte falhar, nada muda.

| Dado | O que acontece |
|---|---|
| **Residente** | Grava a linha em `resident_moves` e troca o `facility_id`. Limpa ala e quarto. O status não muda. |
| **Prontuário, evoluções, sinais vitais, peso, alergias** | Nada: já são ligados ao residente, e a casa nova passa a vê-los. |
| **Contatos de emergência do residente** | Trocam de casa junto. Os contatos gerais da casa ficam. |
| **Prescrições ativas e suspensas** | São encerradas. O tratamento das doses segue a decisão 3. |
| **Doses** | A atribuição e a elegibilidade para checagem na fronteira da mudança seguem a decisão 3. |
| **Dieta ativa** | É encerrada na casa antiga e copiada para a nova com o plano de refeições, conforme a vigência definida na decisão 4. |
| **Refeições e hidratação registradas** | Nada: já guardam a casa em que aconteceram. |

**Regras**

- Só administrador, e só para residente da própria unidade, como nas outras ações da ficha.
- O destino precisa existir, estar em operação e ser diferente da casa atual. Uma unidade **Ativa** ou **Em uso** pode receber transferências. A transferência usa a mesma trava da TASK-765 (`FacilityService::lockForAssignment`). Uma unidade **Fechada** (`closed_at` preenchido) fica indisponível como destino.
- Só residente ativo, em licença, hospitalizado ou em pré-admissão. Quem já saiu não é transferido.
- O status **Transferido** continua para quem vai para uma casa fora do sistema.
- Uma prescrição não pode voltar a ficar ativa se o medicamento for de outra casa. Hoje a API só confere a casa quando o medicamento é trocado.
- Auditoria com os eventos existentes (`RecordModified`) para o residente, as prescrições e a dieta.

## 769b — API: relatórios e consultas

Aplicar a regra acima onde a casa hoje é descoberta pelo residente:

| Onde | Data usada |
|---|---|
| Evoluções de Enfermagem | `recorded_at` |
| Adesão à Medicação | `scheduled_at` como referência, conforme a decisão 3 para as doses na fronteira. |
| Agenda de medicação, resumo do painel e permissão para registrar a dose | `scheduled_at` como referência, conforme a decisão 3. |
| Ocupação | Referências a validar na decisão 5: estado atual, lista no fim do período e data de cada admissão e alta. |

- **Agenda:** respeitar a autorização da unidade a que a dose for atribuída. Se a origem puder registrar uma dose anterior à mudança, a baixa é no estoque da origem. Usar a representação mínima do residente na listagem e na resposta de checagem.
- **Filtro por residente:** a casa antiga continua encontrando, nos relatórios, quem morou lá no período.
- **Quarto:** em Ocupação e Adesão, fica vazio para quem já está em outra casa, porque o quarto gravado é o atual.
- **Evolução do Residente e consultas de refeição e hidratação:** são de uma pessoa só. A casa atual vê os registros de todas as casas, então sai o filtro por unidade nesses dados.
- **Registros de refeições, hidratação e movimentações de estoque:** cada registro conserva a unidade gravada no momento da operação. A vigência da dieta copiada segue a decisão 4.
- Atualizar `docs/modules/reports.md` com a atribuição histórica aprovada. No `AGENTS.md`, documentar que `move_to_facility_id` seleciona o destino autorizado exclusivamente na operação de transferência. A instituição selecionada para a consulta histórica é parte do contrato da TASK-768.

## 769c — Web

- Ação **Transferir para outra unidade** na ficha do residente, só para o administrador.
- A janela lista apenas unidades em operação diferentes da atual e mostra antes de confirmar:
  - as prescrições que serão encerradas, com medicamento, dose e horários;
  - o aviso: "**O residente ficará sem doses programadas** até a equipe da nova unidade cadastrar as prescrições.";
  - que esta unidade deixará de abrir a ficha.
- Depois de confirmar, voltar para a lista de residentes com a mensagem de sucesso.
- Na ficha, a casa nova vê as prescrições encerradas, para refazê-las. Se o residente veio de outra casa e não tem prescrição ativa, mostrar um aviso na aba de medicamentos.
- Textos em pt-BR e en, e um tópico no guia de uso.

## Fora do escopo

- Transferir vários residentes de uma vez. O fechamento da unidade pertence à TASK-765.
- Escolher medicamentos equivalentes ou recriar prescrições automaticamente.
- Mover alas, locais de armazenamento, medicamentos ou estoque entre unidades. A transferência limpa ala e quarto da ficha.
- **Estoque entre unidades é uma decisão separada.** Transferir uma pessoa mantém o saldo compartilhado na unidade de origem. O estoque atual pertence à unidade e não distingue medicamentos próprios de um residente. Se houver demanda real por envio físico, tratar em task própria, com saída na origem, recebimento no destino e rastreabilidade entre os dois registros.
- Histórico de mudança da equipe: nenhum relatório depende dele.
- Desfazer. Para voltar, transfere-se de novo; as prescrições não são reabertas.
- Documento genérico no lugar do CPF. A transferência usa a mesma ficha e não depende dele.

## Critérios de aceite

**769a**

- [ ] A transferência grava a casa antiga e a nova, e troca a unidade. Uma falha no meio não deixa nada alterado.
- [ ] Alergias, prontuário e evoluções aparecem para a casa nova. A casa antiga recebe 403 na ficha.
- [ ] Prescrições ativas e suspensas ficam encerradas, a geração diária não cria novas doses dessas prescrições e as doses existentes seguem a decisão 3.
- [ ] Uma prescrição da casa antiga não pode ser reativada na nova.
- [ ] A dieta ativa e os contatos do residente aparecem na casa nova. A vigência da dieta em uma transferência no meio do dia segue a decisão 4 e é verificada nas duas cozinhas.
- [ ] Destino inexistente, fechado ou igual ao atual é recusado, assim como residente que já saiu ou de outra unidade, e quem não é administrador.
- [ ] Quando sai o último vínculo ativo, a origem volta a aparecer como **Ativa** e o administrador pode fechá-la conforme a TASK-765.
- [ ] Testes de permissão e de auditoria. Em MariaDB, verificar a transferência concorrente com o fechamento do destino.

**769b**

- [ ] Na opção A, um registro um segundo antes da mudança fica na casa antiga. Na hora exata e depois, na nova. Para doses, aplicar as regras específicas da decisão 3.
- [ ] Com duas mudanças, inclusive de volta para a primeira casa, cada período fica na casa certa.
- [ ] Somando as casas, nenhum registro se repete nem some, na tela e no CSV.
- [ ] Para quem nunca mudou, todos os relatórios dão o mesmo resultado de hoje.
- [ ] A agenda da origem mostra apenas as doses autorizadas e os campos mínimos do residente. Testar os casos de fronteira da decisão 3 e checagem simultânea à transferência, com baixa única no estoque correto.
- [ ] Ocupação aplica a decisão 5 a estado atual, admissões e altas, incluindo o dia da transferência.

**769c**

- [ ] A janela lista as prescrições que serão encerradas e o aviso das doses.
- [ ] A transferência individual segue a regra de continuidade definida na decisão 7, inclusive quando o destino ainda não tem o medicamento. O saldo compartilhado e a agenda dos demais residentes da origem permanecem com a unidade.
- [ ] Só o administrador vê a ação. Recusas da API aparecem traduzidas.
- [ ] Conferida no navegador a 360 e 1280 px, com a nova casa cadastrando uma prescrição depois.

**Todas**

- [ ] O endpoint de transferência e a ação Web são liberados só quando 769a, 769b e 769c funcionarem juntas.
- [ ] Na opção A, provar o fluxo integrado com a TASK-768 após concluir os recortes da 769. Ajustar o filtro de residentes da 768, que no piloto usa o vínculo atual, para a atribuição por período. Transferir um residente, fechar a origem quando sair o último vínculo ativo e, com a permissão aprovada, encontrar o residente no filtro histórico e consultar e exportar as evoluções atribuídas à origem. A auditoria identifica essa instituição. Uma pessoa sem permissão recebe recusa. Se a opção B for adotada, revisar o aceite da integração nas duas tarefas.
- [ ] Pest, Pint, Vitest, lint e build passam.
