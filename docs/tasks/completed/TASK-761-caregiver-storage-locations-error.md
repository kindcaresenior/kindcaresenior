# TASK-761 — Cuidador vê erro de permissão nas telas de medicamentos

**Status:** Concluída (na `develop`, `62f0c73`).\
**Branch:** `fix/TASK-761-caregiver-storage-locations-error`\
**Depende de:** nada pendente. Encontrada ao gerar as capturas da [TASK-755b](TASK-755b-guide-screenshots.md).\
**Referências:** `web/src/modules/medications/store.ts` (`loadStockAndCatalog`), `web/src/modules/medications/views/`, `api/app/Policies/StorageLocationPolicy.php`.

## Problema

O cuidador abre a agenda de medicamentos e vê o aviso vermelho "Você não tem permissão para realizar esta ação", sem ter feito nada. As doses aparecem normalmente abaixo do aviso.

**Causa:** `loadStockAndCatalog` busca os medicamentos e também os locais de armazenamento (`GET /storage-locations`). A API só libera os locais para `admin` e `nurse`, então responde 403 ao cuidador, e o erro vai para a tela.

Agenda, Visão Geral e Farmácia chamam essa função e aceitam o cuidador. O erro foi visto na agenda. Das telas que chamam a função, só **Entrada de estoque** usa os locais, e ela é de `admin` e `nurse`.

## Escopo

- `loadStockAndCatalog` carrega só os medicamentos.
- A tela Entrada de estoque passa a carregar também os locais, com `loadStorageLocations`, que já existe.
- A permissão da API não muda.
- Os locais são lidos ao abrir a tela e continuam na memória depois de salvar; não são pedidos de novo.

## Critérios de aceite e testes

- [x] Como cuidador, Agenda, Visão Geral e Farmácia abrem sem aviso de erro e sem chamar `/storage-locations`.
- [x] Entrada de estoque continua listando os locais, inclusive depois de salvar, e mostra erro se eles não carregarem.
- [x] Uma falha real ao carregar os medicamentos continua aparecendo.
- [x] A captura da agenda volta a ser feita com a conta de cuidador (`web/scripts/guide-screenshots.mjs`).
- [x] Vitest, lint e build passam.
