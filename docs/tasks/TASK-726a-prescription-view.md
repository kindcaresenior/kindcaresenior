# TASK-726a — Prescrição Dietética: visualização e histórico do residente

**Status:** Planejada\
**Branch:** `feature/TASK-726a-prescription-view`\
**Referências:** [TASK-725c](completed/TASK-725c-prescription-page.md) (página de criação), `ClinicalNutritionView.vue`, `PrescriptionCreateView.vue`, `web/src/modules/nutrition/api.ts`, `NutritionalPrescriptionController`, `NutritionalPrescriptionPolicy` e `ResidentPolicy` (API).

## Objetivo

Hoje a prescrição dietética é criada e some da tela: a Visão Clínica mostra só a dieta e o espessamento da ativa. Esta tarefa cria uma página de leitura com a prescrição completa e o histórico do residente. Só frontend: a API já tem o que é preciso.

## O que a API já oferece

- `GET /api/nutritional-prescriptions/{id}`: a prescrição com `resident`, `dietitian` e `meals[].items[]`. Registra `RecordAccessed` com o id (auditoria de leitura). Recebe só o id: **não confere de qual residente é** (ver "Par residente–prescrição").
- `GET /api/nutritional-prescriptions?resident_id=&is_active=&page=&per_page=`: as prescrições do residente, da mais recente para a mais antiga (`latest()`), já com refeições e itens. Paginado: o cliente devolve `items`, `currentPage` e `lastPage`.
- `getNutritionalPrescription()` já existe em `api.ts` e não é usada.

## Rota e acesso

- `/nutrition/clinical/residents/:residentId/prescriptions/:prescriptionId(\\d+)?`, `name: "nutrition-prescription-view"`, `roles: ["admin", "nutritionist"]`.
- **Por que só esses dois papéis:** é a interseção dos endpoints e das rotas desta página. A `NutritionalPrescriptionPolicy` deixa `nurse`, `caregiver` e `kitchen` lerem, mas:
  - `getResident()` (cabeçalho) passa pela `ResidentPolicy::view`, que não inclui `kitchen` (403);
  - o link de volta leva à Visão Clínica (`nutrition-prescription-new`), que é só de `admin` e `nutritionist`.
  Abrir a leitura para enfermagem, cuidador e cozinha fica para a tarefa que criar o ponto de entrada deles (por exemplo, a ficha do residente), definindo a fonte do cabeçalho e o destino de volta de cada papel.
- A rota `nutrition-prescription-create` (`.../prescriptions/new`) continua igual. A expressão `(\\d+)` evita que `new` seja lido como id; conferir a ordem das rotas e cobrir com teste.
- Sem `:prescriptionId`, a página mostra a prescrição ativa; se não houver ativa, a mais recente; se não houver nenhuma, o estado vazio.
- Na Visão Clínica, cada linha ganha a ação "Ver prescrição", ao lado de "Prescrever", sempre visível (também para quem não tem ativa, para chegar ao histórico).

## Página

- **Cabeçalho:** nome do residente, quarto e idade (`ageFromBirthDate`), link "Voltar para a Visão Clínica".
- **Prescrição selecionada:**
  - situação: "Ativa" ou "Encerrada", com o período de vigência (`valid_from` a `valid_until`, ou "em vigor");
  - quem prescreveu (`dietitian.name`) e quando (`created_at`). Tipar em `api.ts` a relação `dietitian` já fornecida pelo resource.
  - metas (kcal e ml, ou "—"), tipo de dieta, via de administração e espessamento, com os rótulos de enum que já existem em `nutrition.clinical.*`;
  - observações (`notes`), quando houver;
  - refeições na ordem do horário, cada uma com tipo, horário, orientações ao cuidador e itens (descrição, instruções de preparo, marca de substituição).
- **Ação de escrita:** o botão "Prescrever" (página da TASK-725c).
- Página só de leitura: nada de `onBeforeRouteLeave`.
- Nenhum texto literal; chaves novas em pt-BR e en.

## Carregamento

- **Três fontes, cada uma com seu papel:**
  - `getResident(residentId)`: cabeçalho;
  - a selecionada: com `:prescriptionId`, `getNutritionalPrescription(id)`. Sem ele, `listNutritionalPrescriptions({ resident_id, is_active: true, per_page: 1 })` para achar a ativa; se vier vazia, a primeira da primeira página do histórico. Depois de achar o id, buscar o detalhe por `getNutritionalPrescription` (a chamada que audita o acesso);
  - o histórico: `listNutritionalPrescriptions({ resident_id, page, per_page: 20 })`.
  A selecionada **não** depende de estar na página carregada do histórico: a ativa ou uma antiga aberta por URL aparece mesmo que esteja na página 4.
- **Par residente–prescrição:** a API responde 200 para uma prescrição de outro residente da mesma unidade. Antes de exibir, comparar `prescription.resident_id` com o `:residentId` da rota. Se não bater, mostrar a mensagem de erro localizada "Esta prescrição não pertence a este residente", sem nenhum dado da prescrição, com o link para o histórico do residente da URL. Prescrição de outra unidade continua sendo o 403 da API, com a mensagem de erro dela.
- **Histórico paginado:** começa com a página 1 e tem "Carregar mais" enquanto `currentPage < lastPage`, acrescentando as próximas páginas sem repetir IDs. Bloquear novo clique durante a requisição. A selecionada fica marcada quando aparece na lista. Clicar em outra troca o `:prescriptionId` na URL.
- **Estados:** mostrar erro de carga do residente como erro da página. Depois de validar o residente, tratar carregamento e erro com nova tentativa separadamente para a selecionada e o histórico. Se uma página adicional falhar, manter os registros exibidos e retentar a mesma página. Mostrar estado vazio sem ID apenas após a busca da ativa e a primeira página do histórico retornarem vazias com sucesso.
- **Troca na URL:** trocar só o `:prescriptionId` limpa a selecionada anterior e recarrega o detalhe, mantendo o histórico e suas requisições do mesmo residente. Trocar o `:residentId` limpa cabeçalho, detalhe e histórico, volta à página 1 e invalida todas as respostas do residente anterior, inclusive as de "Carregar mais". Controlar a validade das requisições de detalhe separadamente da paginação.
- **Datas:** `valid_from` chega como meia-noite UTC. Usar só a parte da data (`slice(0, 10)` + `parseDate`), como na confirmação da TASK-725c, senão o Brasil vê o dia anterior. Formatar com `d()`.

## Testes (Vitest)

- Rota e papéis: `admin` e `nutritionist` entram; `nurse`, `caregiver`, `kitchen` e `familiar` não. `.../prescriptions/new` continua abrindo a criação.
- Visão Clínica: "Ver prescrição" leva à página do residente.
- Sem ID, mostra a ativa pela consulta `is_active: true`, a mais recente se não houver ativa, ou o estado vazio se ambas as consultas retornarem vazias. Nas duas seleções automáticas, verificar que chama `getNutritionalPrescription` para o ID resolvido.
- A selecionada mostra metas, dieta, refeições e itens; trocar no histórico atualiza a URL e o conteúdo.
- **Par residente–prescrição:** URL com o residente A e uma prescrição do residente B (mesma unidade, API responde 200) mostra o erro localizado e nenhum dado da prescrição.
- Erro 403 da API (outra unidade) mostra a mensagem da API; esse teste fica separado do anterior.
- **Histórico com mais de 50 registros** (por exemplo, 3 páginas de 20): "Carregar mais" acrescenta as páginas 2 e 3 e some na última; a ativa aparece selecionada mesmo estando fora da página 1; um erro ao carregar a página 2 mantém a página 1 na tela.
- Data de vigência: `2026-11-20T00:00:00.000000Z` aparece como 20/11/2026.
- Erro de carga com nova tentativa. Trocar só a prescrição mantém o histórico e descarta o detalhe antigo. Durante a troca A → B, uma resposta atrasada do detalhe ou de "Carregar mais" de A não aparece em B.

## Critérios de aceite

- [ ] A prescrição ativa e as encerradas podem ser vistas por inteiro, com refeições e itens, qualquer que seja o tamanho do histórico.
- [ ] A Visão Clínica leva à página de qualquer residente, com ou sem prescrição ativa.
- [ ] Uma prescrição só aparece na página do residente a quem pertence.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Criar nova versão a partir da prescrição (TASK-726b) e encerrar sem substituir (TASK-726c).
- Leitura por `nurse`, `caregiver` e `kitchen`, e pontos de entrada fora da Visão Clínica.
- Mudanças na API (inclusive validar o par residente–prescrição no backend).
