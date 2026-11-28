# TASK-731b — Web: modal de exclusão de armário com realocação dos medicamentos

**Status:** Planejada\
**Branch:** `feature/TASK-731b-storage-locations-web`\
**Depende de:** [TASK-731a](TASK-731a-storage-locations-api.md) mergeada na `develop`.\
**Referências:** `web/src/modules/medications/views/StorageLocationListView.vue`, `web/src/modules/medications/api.ts`, `web/src/modules/medications/store.ts`, `web/src/modules/medications/messages.ts`.

## Contexto

Em **Locais de Armazenamento**, o botão **Excluir** remove o armário mesmo com medicamentos vinculados. Com a TASK-731a, a API passa a informar a contagem de medicamentos de cada armário, a recusar a exclusão (409) enquanto houver vínculo e a permitir realocar os medicamentos para outro armário.

## Escopo

### Lista

- Mostrar em cada armário quantos medicamentos estão vinculados (`linked_medications_count`).
- O Armário Geral aparece como qualquer outro armário.

### Modal de exclusão

- **Excluir** abre um modal com o nome do armário, usando o padrão de diálogo do projeto (título acessível, foco inicial, navegação por teclado, `Esc` fecha e o foco volta ao botão).
- **Sem medicamentos vinculados:** pede confirmação; o `DELETE` só é chamado depois de confirmar; durante o envio o botão fica bloqueado (sem duplo clique); com sucesso, fecha o modal e atualiza a lista.
- **Com medicamentos vinculados:** mostra a mensagem "Este armário tem medicamentos vinculados. Para excluí-lo, eles precisam ser realocados para outro armário.", a contagem e a lista dos medicamentos vinculados (nome, saldo e unidade; os descontinuados e de saldo zero também aparecem).
  - **Realocar:** escolher o armário de destino (só armários ativos, sem o próprio) e marcar quais medicamentos mover (todos marcados por padrão). Confirmar chama `POST /api/storage-locations/{id}/reassign`. Ao terminar, a lista do modal e a contagem são atualizadas; quando não sobrar nenhum, o modal passa para o estado de confirmação da exclusão.
  - Sem outro armário ativo para receber: explicar e oferecer o link para cadastrar um novo local.
- Se o `DELETE` responder **409 `STORAGE_LOCATION_HAS_MEDICATIONS`** (alguém vinculou um medicamento depois que o modal abriu), recarregar a lista do modal e voltar ao estado "com medicamentos vinculados", sem excluir.
- Erros 422 e 403 da realocação aparecem traduzidos no modal.
- Textos nos catálogos pt-BR e en.

## Testes (Vitest)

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

- [ ] Não é possível excluir pela tela um armário com medicamentos sem antes realocá-los.
- [ ] A realocação move os medicamentos escolhidos para outro armário ativo, sem mudar o saldo.
- [ ] Um armário vazio continua sendo excluído com confirmação.
- [ ] Deploy na Hostinger com `deploy/web/deploy.sh`, depois do deploy da TASK-731a.

## Fora do escopo

- Transferência parcial de quantidade e saldo por armário ou lote.
- Armário na edição do medicamento.
