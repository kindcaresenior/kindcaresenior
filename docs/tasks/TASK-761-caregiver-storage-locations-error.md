# TASK-761 — Cuidador vê erro de permissão nas telas de medicamentos

**Status:** Planejada, para review.\
**Branch:** `fix/TASK-761-caregiver-storage-locations-error`\
**Depende de:** nada pendente. Encontrada ao gerar as capturas da [TASK-755b](TASK-755b-guide-screenshots.md).\
**Referências:** `web/src/modules/medications/store.ts` (`loadStockAndCatalog`), `web/src/modules/medications/views/`, `api/app/Policies/StorageLocationPolicy.php`.

## Problema

O cuidador abre a agenda de medicamentos e vê o aviso vermelho "Você não tem permissão para realizar esta ação", sem ter feito nada. As doses aparecem normalmente abaixo do aviso.

**Causa:** `loadStockAndCatalog` busca os medicamentos e também os locais de armazenamento (`GET /storage-locations`). A API só libera os locais para `admin` e `nurse`, então responde 403 ao cuidador, e o erro vai para a tela.

Agenda, Visão Geral e Farmácia chamam essa função e aceitam o cuidador. O erro foi visto na agenda; nas outras duas, falta reproduzir. Das telas que chamam a função, só **Entrada de estoque** usa os locais, e ela é de `admin` e `nurse`.

## Escopo

- `loadStockAndCatalog` carrega só os medicamentos.
- A tela Entrada de estoque passa a carregar também os locais, com `loadStorageLocations`, que já existe.
- A permissão da API não muda.

## Critérios de aceite e testes

- [ ] Como cuidador, Agenda, Visão Geral e Farmácia abrem sem aviso de erro e sem chamar `/storage-locations`.
- [ ] Entrada de estoque continua listando os locais, inclusive depois de salvar, e mostra erro se eles não carregarem.
- [ ] Uma falha real ao carregar os medicamentos continua aparecendo.
- [ ] A captura da agenda volta a ser feita com a conta de cuidador (`web/scripts/guide-screenshots.mjs`).
- [ ] Vitest, lint e build passam.
