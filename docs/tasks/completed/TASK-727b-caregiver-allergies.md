# TASK-727b — Cuidador: alergias sempre visíveis ou sinalizadas como indisponíveis

**Status:** Concluída\
**Branch:** `feature/TASK-727b-caregiver-allergies`\
**Referências:** `web/src/modules/nutrition/caregiverStore.ts`, `CaregiverResidentCard.vue`, `CaregiverMobileView.vue`, `AllergyController::index`, `AllergyPolicy`, `AllergyResource`, `api/routes/api.php` (rotas de alergias em `residents/{resident}`).

## Objetivo

A tela do cuidador (`/nutrition/caregiver`) mostra as alergias como tags de segurança antes de servir a refeição. Hoje o cartão não distingue "sem alergias" de "não foi possível saber":

- `fetchAllergies` faz uma chamada por residente e só para os **100 primeiros** (`MAX_ALLERGY_FETCH`). Do 101º em diante o cartão fica sem tag.
- `listAllergies(id).catch(() => [])` transforma qualquer erro em lista vazia.
- `AllergyPolicy` lê alergias para `admin`, `nurse` e `caregiver`, mas a rota do cuidador também abre para `nutritionist`. Para a nutricionista, **toda** consulta responde 403 e todos os cartões aparecem como "sem alergias".
- A lista de residentes e a de prescrições ativas param em 20 páginas cada (`MAX_RESIDENT_PAGES`), com tetos independentes e sem aviso. Se só as prescrições forem cortadas, um cartão mostra "Sem prescrição ativa" por falta de dados.

Um cartão sem tag de alergia precisa significar "consultado e sem alergias", e "Sem prescrição ativa" precisa significar "confirmado sem prescrição". Nunca "não consultado".

## API

### Consulta em lote

- `GET /api/allergies?resident_ids[]=1&resident_ids[]=2…`, com até 100 IDs por chamada (`required|array|max:100`, cada um `integer|distinct`). Entrada malformada responde 422.
- **Resposta:** `{ data: { "<resident_id>": [{ id, name }…] } }`. Cada residente consultado com sucesso aparece com a sua lista, **vazia se não tiver alergias**.
- **Campos:** só `id` e `name` de cada alergia (resource próprio, por exemplo `AllergyNameResource`). O cartão do cuidador mostra só o nome. Gravidade, categoria, observações e data de identificação continuam só na rota da ficha do residente.
- **IDs inexistentes, excluídos (soft delete) ou de outra unidade:** ficam **fora** da resposta, sem erro e sem nenhum dado. Assim, um residente excluído entre a carga da lista e a consulta de alergias não derruba o lote inteiro, e a resposta não revela se o ID existe em outra unidade.
- **Autorização:** método novo `AllergyPolicy::viewNames(User)`, para `admin`, `nurse`, `caregiver` e `nutritionist`, usado **só** por esta rota. 403 antes de 422 (`authorize()` do FormRequest, como na TASK-726c).
- **Auditoria:** um `RecordAccessed` (`Allergy`, ação `view`) **por residente devolvido**, igual ao `index` atual. Nenhum evento novo.
- Controller fino: FormRequest → Service → Resource.

### O que não muda

- `AllergyPolicy::READ_ROLES`, `view`, `create` e `delete` continuam como estão. A rota da ficha (`GET /api/residents/{resident}/allergies`, com gravidade, observações e data) continua **negada** à nutricionista (403).

## Frontend

### Alergias

- `CaregiverCard.allergies` passa a `Allergy[] | null`. `[]` só quando a resposta 200 trouxe a chave do residente com lista vazia. `null` em todos os outros casos: lote com erro, ID ausente da resposta, ou ainda não consultado.
- O store consulta todos os residentes carregados, em lotes de 100, sem teto. Um lote com erro marca só os seus residentes como `null`; os outros lotes seguem.
- **Cartão com `null`:** tag de alerta "Alergias indisponíveis" no lugar das tags de alergia.
- **Aviso no topo da lista** enquanto algum cartão estiver com `null`, com "Tentar novamente". O aviso só some quando todos os cartões tiverem uma resposta válida.
- **Recuperação:**
  - lote com falha transitória (sem resposta, 5xx, 429): "Tentar novamente" refaz só os lotes que falharam;
  - ID ausente de uma resposta 200, ou lote recusado com 4xx: a lista pode estar desatualizada (residente excluído ou transferido). "Tentar novamente" recarrega a tela inteira (residentes, prescrições e alergias), em vez de repetir a mesma consulta.
- Remover do store a consulta por residente (`listAllergies`) se nada mais da tela usar. A ficha do residente continua com a rota atual.

### Listas incompletas

- O store guarda separadamente se a lista de **residentes** e a de **prescrições ativas** pararam no teto com páginas pendentes.
- **Residentes cortados:** aviso "A lista mostra apenas os primeiros N residentes."
- **Prescrições cortadas:** aviso "Não foi possível carregar todas as prescrições ativas." Nos cartões sem prescrição, "Prescrição não confirmada" no lugar de "Sem prescrição ativa". "Sem prescrição ativa" só aparece quando a lista de prescrições veio completa.
- Não aumentar os tetos nesta tarefa.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Testes

### Pest

- Lote com residentes da unidade: alergias agrupadas, só `id` e `name` em cada uma, residente sem alergia como lista vazia.
- ID de outra unidade, inexistente ou excluído no lote: 200, fora da resposta, e os outros IDs respondidos normalmente. Nenhum dado do residente de outra unidade aparece.
- Papéis na rota nova: `admin`, `nurse`, `caregiver` e `nutritionist` leem; `kitchen` e `familiar` recebem 403, mesmo com entrada inválida.
- **Alcance da nutricionista:** `GET /api/residents/{resident}/allergies` continua 403 para ela, e ela não cria nem remove alergias (403).
- Mais de 100 IDs, IDs repetidos ou não inteiros: 422.
- `Event::fake()` + `assertDispatched(RecordAccessed::class)` uma vez por residente devolvido, com o `residentId` correto; nenhum evento para os IDs fora da resposta nem para requisição rejeitada.

### Vitest

- **Chave ausente:** resposta 200 sem a chave de um residente consultado deixa o cartão dele com "Alergias indisponíveis" e mostra o aviso. Só `[]` explícito resulta em cartão sem tag e sem aviso.
- Lote com erro de rede: os cartões dele ficam indisponíveis, os dos outros lotes mostram as alergias; "Tentar novamente" refaz só esse lote e remove o aviso.
- Lote com chave ausente: "Tentar novamente" recarrega residentes, prescrições e alergias; o aviso continua até a nova resposta ser válida.
- Mais de 100 residentes: todos os lotes são consultados.
- Residentes cortados mostram o aviso de residentes. Só prescrições cortadas: aviso de prescrições e "Prescrição não confirmada" nos cartões sem prescrição, nunca "Sem prescrição ativa". Lista de prescrições completa: "Sem prescrição ativa" continua aparecendo.

### Comandos

`docker compose exec api php artisan test`, `docker compose exec api ./vendor/bin/pint --test`, e em `web/` `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [x] Nenhum cartão aparece "sem alergias" sem uma resposta válida com lista vazia para aquele residente.
- [x] Nenhum cartão aparece "Sem prescrição ativa" quando a lista de prescrições veio incompleta.
- [x] As alergias de todos os residentes carregados são consultadas, sem o limite de 100.
- [x] A nutricionista vê os nomes das alergias na tela do cuidador e nada além disso (a rota da ficha continua negada).
- [x] Policy, isolamento entre unidades e auditoria da consulta em lote cobertos por testes.
- [x] Testes, Pint, lint e build passam.

## Fora do escopo

- Gravidade ou observações da alergia no cartão do cuidador.
- Acesso da nutricionista à ficha de alergias do residente.
- Paginação ou busca no servidor para a lista do cuidador (os tetos ficam, só ganham aviso).
- Mudanças na ficha do residente ou no cadastro de alergias.
