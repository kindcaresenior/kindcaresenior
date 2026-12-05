# TASK-748 — Sugestões de alergia: lista fixa no front × catálogo da API

**Status:** Concluída (mergeada na `develop`, `db94c19`).\
**Branch:** `fix/TASK-748-allergy-suggestions`\
**Depende de:** nada.\
**Origem:** relatório da [TASK-744](TASK-744-hardcoded-text-audit.md), seção 3.1, e exceção da varredura de script ([TASK-746](TASK-746-script-text-scan-rules.md)).\
**Referências:** `web/src/modules/residentes/views/sections/AllergiesSection.vue` (`catalog`), `web/src/modules/allergies/store.ts`, `web/src/modules/allergies/api.ts`, `api/app/Policies/AllergyPolicy.php`, `api/app/Http/Controllers/Api/AllergyController.php` (`store`), `api/app/Http/Requests/StoreAllergyRequest.php`, `api/database/seeders/AllergySeeder.php`, `api/database/migrations/2026_08_25_000001_create_allergies_table.php`, `web/src/test/literal-scan.test.ts` (`SCRIPT_TEXT_EXCEPTIONS`).

## Contexto

O modal "Nova alergia" (detalhe do residente → aba Alergias) sugere nomes num `<datalist>` alimentado por uma lista fixa em `AllergiesSection.vue`:

> Dipirona, Penicilina, Amendoim, Leite, Glúten, Pólen, Látex, Frutos do mar

A varredura de textos fixos da TASK-746 marca essa lista como exceção, aguardando esta decisão.

### O que já existe na API

O relatório da TASK-744 tratava a lista como "dado gravado, sem catálogo". A conferência no código mostrou que **já existe um catálogo global**:
- **Tabela `allergies`:** `name` **único** e `category`, compartilhada por todas as unidades. Ela se liga ao residente pela tabela `allergy_resident`, com gravidade e data.
- **`POST /residents/{id}/allergies`** aceita `allergy_id` (item do catálogo) **ou** `name`. Com `name`, faz `Allergy::firstOrCreate(['name' => …])`: um nome novo vira um item novo do catálogo.
- **O seed (`AllergySeeder`) cria 12 itens:** Dipirona, Penicilina, Amendoim, Látex, Frutos do mar, Aspirina, Glúten, Lactose, **Polen**, Picada de inseto, Iodo e Sulfa.
- **Não há rota que liste o catálogo.** O `GET /allergies` existente devolve os nomes por residente, para a tela do cuidador (TASK-727b).

### Problemas

1. **A lista do front diverge do catálogo:** "Pólen" (front) × "Polen" (seed); "Leite" (front) × "Lactose" (seed); Aspirina, Iodo, Sulfa e Picada de inseto não aparecem como sugestão.
2. **Nome exibido diferente do escolhido:** na configuração padrão do MariaDB (`utf8mb4_unicode_ci`), a comparação ignora acentos e maiúsculas. Assim, ao escolher "Pólen", `firstOrCreate` encontra "Polen" e associa esse item ao residente; o prontuário mostra "Polen". Já "Leite" cria um item novo, pois não há nome equivalente no catálogo do seed.
3. **Lista no código:** uma alergia nova no catálogo não aparece como sugestão sem mudar o front.

## Opções

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter a lista fixa** | Nada muda; a exceção da varredura vira permanente | Nenhum trabalho | Mantém a divergência entre a sugestão e o nome exibido |
| **B. Sugestões vindas do catálogo da API (recomendada)** | Nova rota `GET /allergy-catalog`, que lista `id`, `name` e `category` do catálogo. O modal carrega as sugestões dela. Ao escolher uma sugestão, envia `allergy_id`; com texto digitado que não está no catálogo, envia `name`, como hoje | Uma fonte só; acaba a divergência; o que o seed e os usuários cadastram vira sugestão; a lista sai do código e a exceção da varredura é removida | Uma rota nova na API com policy; os nomes continuam no idioma em que foram cadastrados e ficam disponíveis entre unidades |
| **C. Catálogo traduzido por código** | O catálogo ganha um `code` estável (`dipyrone`, `penicillin`…), e o front mostra `t()` do código | Exibição no idioma da tela | Migração e backfill; rótulos para cada alergia nova; o `name` digitado livremente continua sem tradução. É grande para o ganho atual |

**Sobre o idioma:** o nome da alergia é **dado clínico** gravado no prontuário. Pela regra do projeto (`AGENTS.md`), valores vindos da API não são traduzidos. A opção B respeita isso: mostra o nome como foi cadastrado.

**Privacidade:** o catálogo é global. Um nome digitado livremente por uma unidade poderá aparecer como sugestão em todas as outras, sem identificar o residente. Avaliar essa exposição antes de aprovar a opção B, pois o texto livre pode conter informação sensível.

## Decisão

**Opção B escolhida.** As sugestões vêm do catálogo global da API.

## Escopo (se a decisão for B)

### API

- `GET /allergy-catalog`: lista o catálogo em ordem alfabética (`id`, `name`, `category`). Criar e autorizar uma ability `viewCatalog(User)` em `AllergyPolicy`, sem residente, usando `WRITE_ROLES` (`admin` e `nurse`). A ability `create` existente exige um residente e não serve diretamente para esta rota.
  - O catálogo é global, sem `facility_id`: não há isolamento por unidade a testar. Registre isso no teste.
  - **Auditoria:** a rota lista o catálogo, não o prontuário, então não dispara `RecordAccessed`. Confirme com o revisor.
- Teste Pest: lista em ordem, papéis permitidos (200) e não permitidos (403).

### Web

- `AllergiesSection.vue`:
  - remover `catalog`;
  - carregar as sugestões de `GET /allergy-catalog` ao abrir o modal;
  - comparar o nome digitado com os itens do catálogo sem distinguir acentos ou maiúsculas; havendo uma única correspondência, enviar `allergy_id`, e, sem correspondência ou em caso de ambiguidade, enviar `name`. Essa normalização cobre esses casos, sem presumir equivalência completa com a collation do MariaDB.
- `web/src/modules/allergies/api.ts` e `store.ts`: ajustar `AllergyPayload` e o fluxo de `store.add` para aceitar `allergy_id` ou `name`, além de adicionar a consulta ao catálogo.
- Falha ao carregar o catálogo: o campo continua aceitando texto livre, sem sugestões, e sem erro bloqueante.
- `literal-scan.test.ts`: remover a exceção de `AllergiesSection.vue`.

### Dados

- Não há migração. Com a collation padrão do MariaDB, o índice único de `allergies.name` impede nomes que diferem apenas por acento ou maiúsculas, como "Pólen" e "Polen".
- A suíte Pest usa SQLite em memória, cuja comparação diferencia acentos. Testes que dependam dessa comparação podem ter resultado diferente do MariaDB; não use apenas o SQLite como prova desse comportamento em produção.

## Testes

- **Pest:** a rota nova (ordem, permissões); cadastrar alergia com `allergy_id` de uma sugestão não cria item novo no catálogo.
- **Vitest:**
  - o modal mostra as sugestões vindas da API;
  - escolher uma sugestão envia `allergy_id`;
  - digitar um nome correspondente com diferenças de acento ou maiúsculas envia `allergy_id`; correspondências ambíguas enviam `name`;
  - digitar um nome novo envia `name`;
  - falha no catálogo mantém o campo livre.
- **Varredura:** a varredura de script passa sem a exceção de alergias.

## Critérios de aceite

- [x] As sugestões de alergia vêm do catálogo da API, e não há lista fixa no front.
- [x] Escolher uma sugestão não cria item duplicado no catálogo.
- [x] A exceção de `AllergiesSection.vue` saiu da varredura.

## Fora do escopo

- Tela para administrar o catálogo de alergias.
- Unificar nomes equivalentes já cadastrados (por exemplo, "Leite" × "Lactose").
- Tradução dos nomes de alergia (opção C).
