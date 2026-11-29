# TASK-731b — Web: modal de exclusão de armário com realocação dos medicamentos

**Status:** Concluída (mergeada na `develop`, `c68ff1f`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-731b-storage-locations-web`\
**Depende de:** [TASK-731a](TASK-731a-storage-locations-api.md) mergeada na `develop`.\
**Referências:** `web/src/modules/medications/views/StorageLocationListView.vue`, `web/src/modules/medications/api.ts`, `web/src/modules/medications/store.ts`, `web/src/modules/medications/messages.ts`.

## Contexto

Em **Locais de Armazenamento**, o botão **Excluir** remove o armário mesmo com medicamentos vinculados. Com a TASK-731a, a API passa a informar a contagem de medicamentos de cada armário, a recusar a exclusão (409) enquanto houver vínculo e a permitir realocar os medicamentos para outro armário.

## Escopo

### Lista

- Mostrar em cada armário quantos medicamentos estão vinculados (`linked_medications_count`).
- O Armário Geral aparece como qualquer outro armário.
- **Ícone de ação "Mover medicamentos"** em cada armário com medicamentos vinculados: abre o mesmo fluxo de realocação do modal de exclusão (escolher o armário de destino, só ativos, e quais medicamentos mover), sem excluir nada no fim.

### Sempre um armário ativo

- No último armário ativo da instituição, os controles de **desativar** e **excluir** ficam indisponíveis, com a explicação "É preciso ter pelo menos um armário ativo. Cadastre ou ative outro armário antes de desativar ou excluir este."
- Se a API responder **409 `STORAGE_LOCATION_LAST_ACTIVE`** (por exemplo, outro armário foi desativado em outra aba), mostrar a mesma mensagem e manter o armário como está.

### Desativação

- Desligar "ativo" de um armário com medicamentos não é permitido: o controle mostra o motivo ("Este armário tem medicamentos vinculados. Mova-os para outro armário antes de desativá-lo.") com o atalho para "Mover medicamentos". Se a API responder 409 `STORAGE_LOCATION_HAS_MEDICATIONS`, mostrar a mesma mensagem e manter o armário ativo.

### Modal de exclusão

- **Excluir** abre um modal com o nome do armário, usando o padrão de diálogo do projeto (título acessível, foco inicial, navegação por teclado, `Esc` fecha e o foco volta ao botão). O modal usa o `AppModal` compartilhado, que ganhou a opção `trapFocus` (o `Tab` não sai do diálogo) e passou a escutar o teclado também quando é montado já aberto, o que vale para os outros modais do projeto.
- **Sem medicamentos vinculados:** pede confirmação; o `DELETE` só é chamado depois de confirmar; durante o envio o botão fica bloqueado (sem duplo clique); com sucesso, fecha o modal e atualiza a lista.
- **Com medicamentos vinculados:** mostra a mensagem "Este armário tem medicamentos vinculados. Para excluí-lo, eles precisam ser realocados para outro armário.", a contagem e a lista dos medicamentos vinculados (nome, saldo e unidade; os descontinuados e de saldo zero também aparecem). Como `GET /api/medications` não filtra por armário, a lista é montada percorrendo todas as páginas e filtrando no navegador (ver Fora do escopo).
  - **Realocar:** escolher o armário de destino (só armários ativos, sem o próprio) e marcar quais medicamentos mover (todos marcados por padrão). Confirmar chama `POST /api/storage-locations/{id}/reassign`. Ao terminar, a lista do modal e a contagem são atualizadas; quando não sobrar nenhum, o modal passa para o estado de confirmação da exclusão.
  - Sem outro armário ativo para receber: explicar e oferecer o link para cadastrar um novo local.
- Se o `DELETE` responder **409 `STORAGE_LOCATION_HAS_MEDICATIONS`** (alguém vinculou um medicamento depois que o modal abriu), recarregar a lista do modal e voltar ao estado "com medicamentos vinculados", sem excluir.
- Erros 422 e 403 da realocação aparecem traduzidos no modal.
- Textos nos catálogos pt-BR e en.

## Testes (Vitest)

- Ícone "Mover medicamentos": aparece só em armário com vínculos, move os escolhidos e atualiza as contagens da origem e do destino.
- Desativação de armário com vínculos: bloqueada com a mensagem e o atalho; 409 da API tratado igual; armário vazio desativa normalmente.
- Último armário ativo: desativar e excluir indisponíveis com a explicação; 409 `STORAGE_LOCATION_LAST_ACTIVE` tratado com a mesma mensagem; com um segundo armário ativo, os controles voltam.
- Armário vazio: confirmação, cancelamento, `DELETE` só depois de confirmar, sem duplo envio, lista atualizada.
- Armário com vínculos: mensagem, contagem e lista; realocar todos e realocar só alguns; destino sem o próprio armário e sem inativos; depois de mover todos, o modal oferece a exclusão.
- Sem destino disponível: mensagem e link.
- 409 no `DELETE`: o modal volta ao estado com vínculos e o armário continua na lista.
- Erros 422/403 da realocação traduzidos.
- Teclado: foco inicial, `Esc` e retorno do foco.
- Paridade de chaves pt-BR/en.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Não é possível excluir nem desativar pela tela um armário com medicamentos sem antes realocá-los.
- [ ] Cada armário com medicamentos tem a ação "Mover medicamentos".
- [ ] A tela não permite ficar sem armário ativo.
- [ ] A realocação move os medicamentos escolhidos para outro armário ativo, sem mudar o saldo.
- [ ] Um armário vazio continua sendo excluído com confirmação.
- [ ] Deploy na Hostinger com `deploy/web/deploy.sh`, depois do deploy da TASK-731a.

## Fora do escopo

- Transferência parcial de quantidade e saldo por armário ou lote.
- Filtro `storage_location_id` em `GET /api/medications`. Sem ele, a lista do modal faz uma requisição por página do catálogo (20 medicamentos cada) ao abrir e depois de cada realocação ou erro. Um medicamento cadastrado durante essa busca pode deslocar outro para uma página já lida e deixá-lo de fora; nesse caso a exclusão é recusada pela API (409) e o modal recarrega a lista. Fica para uma task de API se o catálogo crescer.
- Armário na edição do medicamento.
