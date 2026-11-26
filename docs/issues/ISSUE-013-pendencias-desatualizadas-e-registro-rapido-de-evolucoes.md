# ISSUE-013 — Pendências desatualizadas e falhas no registro rápido de evoluções

- **Status:** Implementada localmente (2026-11-24)
- **Tipo:** bugs de frontend e risco de duplicidade
- **Encontrada em:** 2026-11-24, em revisão estática de `/evolucoes`
- **Relacionada:** [TASK-719 — Evolução Diária dos Residentes](../tasks/completed/TASK-719-daily-nursing-evolution.md)

## Achados

### 1. O painel mantém pendências desatualizadas durante o plantão

**Prioridade sugerida:** média.

Abra o painel antes da meia-noite no fuso configurado no sistema e deixe a tela aberta. Depois da virada, o cabeçalho, os contadores e os cards continuam mostrando o dia anterior até a próxima consulta. Durante o mesmo dia, uma evolução registrada por outro profissional também só aparece na próxima consulta. A tela consulta a API ao entrar na rota, depois de salvar e ao tentar novamente após uma falha. [DailyEvolutionView.vue](../../web/src/modules/nursing-notes/views/DailyEvolutionView.vue#L112) · [NursingNoteDailyOverviewService.php](../../api/app/Services/NursingNoteDailyOverviewService.php#L24)

### 2. Uma falha ao atualizar o painel após salvar pode induzir a duplicidade

**Prioridade sugerida:** média.

Com um residente pendente, salve uma evolução e simule sucesso no `POST` seguido de falha no `GET /api/nursing-notes/daily-overview`. A tela confirma a gravação e oferece **Tentar novamente**, mas o card retém o status **Pendente** e o botão **Registrar evolução**. Usar esse botão pode criar uma segunda nota para o mesmo registro. [DailyEvolutionView.vue](../../web/src/modules/nursing-notes/views/DailyEvolutionView.vue#L112) · [useDailyOverview.ts](../../web/src/modules/nursing-notes/composables/useDailyOverview.ts#L20)

### 3. Alterações feitas durante o envio podem ser perdidas

**Prioridade sugerida:** média.

Com o `POST` em andamento, edite a descrição ou outro campo. O formulário aceita a alteração depois de ter montado o payload. Se a requisição for bem-sucedida, o formulário fecha e as edições feitas durante a espera ficam fora da evolução salva. [QuickEvolutionSheet.vue](../../web/src/modules/nursing-notes/components/daily/QuickEvolutionSheet.vue#L85) · [DailyEvolutionView.vue](../../web/src/modules/nursing-notes/views/DailyEvolutionView.vue#L88)

### 4. O foco pode se perder após salvar com o filtro Pendentes

**Prioridade sugerida:** baixa.

Com **Pendentes** selecionado, abra o formulário pelo teclado e registre uma evolução. A tela devolve o foco ao botão original ao fechar o formulário. Quando a consulta termina, o residente passa a **Concluído**, o card sai do filtro e o botão focado é removido. [DailyEvolutionView.vue](../../web/src/modules/nursing-notes/views/DailyEvolutionView.vue#L35) · [L73](../../web/src/modules/nursing-notes/views/DailyEvolutionView.vue#L73)

### 5. Tipografia dos campos e falta de placeholders nos sinais vitais

**Prioridade sugerida:** baixa.

Abra **Registrar evolução** em uma tela estreita e confira os campos vazios e preenchidos. Os números dos sinais vitais usam `text-lg` com peso seminegrito, inclusive nos dois campos de pressão arterial que dividem uma célula. Categoria, turno e descrição usam `body-sm` (14 px). Os sete inputs de sinais vitais ficam vazios sem indicação do formato esperado. A descrição já tem um placeholder traduzido. [VitalSignsFields.vue](../../web/src/modules/vital-signs/components/VitalSignsFields.vue#L93) · [QuickEvolutionSheet.vue](../../web/src/modules/nursing-notes/components/daily/QuickEvolutionSheet.vue#L215) · [style.css](../../web/src/style.css#L117)

## Critérios de aceite

- [x] Com a tela aberta na virada do dia, cabeçalho, contadores e cards são atualizados de acordo com o fuso do sistema, sem exigir que o profissional saia da rota.
- [x] Durante o mesmo dia, o profissional consegue atualizar o painel para refletir registros feitos por outra sessão, com a busca e o filtro preservados.
- [x] Com sucesso no `POST` e falha no `GET` seguinte, a interface confirma a gravação, informa a falha da atualização e evita oferecer **Registrar evolução** com base no status antigo daquele residente. **Tentar novamente** repete somente a consulta do painel.
- [x] Enquanto o `POST` estiver em andamento, os controles do formulário impedem edições. Em caso de falha, os campos voltam a ficar disponíveis com os valores enviados preservados.
- [x] Após salvar com **Pendentes** selecionado, o foco permanece em um controle visível e permite continuar pelo teclado, inclusive quando o último card pendente sai da lista.
- [x] Testes de regressão cobrem a virada do dia, a atualização após registro de outra sessão, a falha do `GET` após sucesso do `POST`, a edição durante o envio e a restauração do foco. A sequência de teclado é conferida no navegador.
- [x] Em 360 px e no desktop, a tipografia dos campos usa os tokens do projeto e deixa legíveis os valores digitados, os textos dos seletores e a descrição. Os dois valores da pressão arterial cabem por inteiro em seus campos.
- [x] Os sete inputs de sinais vitais exibem placeholders que orientam o formato em pt-BR e en, incluindo a temperatura decimal. Os rótulos e as unidades seguem visíveis. Ao abrir o formulário, os inputs continuam vazios e os exemplos ficam fora do payload.

## Evidência da revisão

Passaram 302 testes de frontend e 74 testes de API em SQLite na revisão inicial. Após a correção, passaram 59 testes focados de frontend, 13 testes do painel na API em SQLite e a verificação de tipos do frontend. Em Chromium, com respostas HTTP simuladas e larguras de 360 e 1280 px, foram verificados a tipografia, o espaço para os valores da pressão arterial, os placeholders e a sequência de teclado após salvar o último card pendente.
