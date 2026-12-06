# TASK-766 — Ajustes nas telas de Medicamentos

**Status:** Implementada, para review. Item 5: opção A (decisão de 05/12/2026).\
**Branch:** `fix/TASK-766-medication-screens-fixes`

Defeitos encontrados ao conferir o guia de uso ([TASK-755c](TASK-755c-guide-content.md)). São só do frontend: a API já está correta.

## Itens

### 1. Entrada de Estoque mostra sempre "unidades"

**Problema:** o campo "Quantidade Recebida" mostra "unidades" para qualquer medicamento (`StockEntryView.vue:331`), mesmo os controlados em comprimidos, frascos ou ml. Quem recebe 2 caixas pode registrar 2 em vez de 60 comprimidos.

**Correção:** mostrar a unidade do medicamento escolhido (`getStockUnitLabelKey(stock_unit)`), como a lista de busca já faz. Sem medicamento escolhido, não mostrar unidade.

### 2. Unidade de medida obrigatória sem aviso

**Problema:** em **Cadastrar Medicamento**, "Unidade de Medida / Dispensação" não tem a marca de obrigatória, mas sem ela a API recusa o cadastro (422). O campo vazio chega como nulo, e a regra exige texto. Isso vale para o campo **enviado vazio**, como o formulário faz. Se `stock_unit` for **omitido**, a API aceita e grava o valor `unidade` (`MedicationController::store`).

**Correção:** marcar o campo com `*`, exigir no formulário e mostrar o erro ao lado dele. Conferir a tela de edição, que usa o mesmo campo. A obrigatoriedade é só do formulário: a API continua aceitando o campo omitido.

### 3. Locais de Armazenamento fora do menu do celular

**Problema:** no computador, a tela está no menu **Medicamentos**. No celular, o único link aparece na Entrada de Estoque, quando não há nenhum local ativo.

**Correção:** incluir um link na **Visão Geral** de Medicamentos, ao lado dos que já levam à agenda e à farmácia. Mostrar só para quem abre a rota (`useRouteAccess().canAccess("storage-locations")`).

### 4. Lixeira de locais visível para a enfermagem

**Problema:** a enfermagem vê a lixeira em Locais de Armazenamento, mas a API só aceita a exclusão pelo administrador (403).

**Correção:** mostrar a lixeira só para o administrador, como a tela de Alas já faz ao desativar.

### 5. Botões de exportação sem ação

**Problema:** na **Visão Geral**, "Exportar Livro Anvisa (PDF)" e "Planilha de Rastreio (.XLSX)" não fazem nada ao clicar (`MedicationsHubView.vue:606-625`).

**Decisão (05/12/2026): A.**

| Opção | O que faz |
|---|---|
| **A (recomendada)** | Remover os dois botões até existir a função. |
| **B** | Criar os relatórios. Precisa de uma task própria, com o conteúdo e o formato exigidos definidos antes. |

## Guia

Atualizar em `help/guide/areas/medications.messages.ts`, nos dois idiomas:

- o caminho até Locais de Armazenamento no celular (item 3);
- a dica de "Excluir um local de armazenamento", que hoje diz que a lixeira também aparece para a enfermagem (item 4).

Refazer as capturas com `npm run guide:screenshots -- medications` e conferir quais mudaram.

## Implementação (05/12/2026)

1. **Entrada de Estoque:** a "Quantidade Recebida" mostra a unidade do medicamento escolhido, que muda com ele. Sem medicamento escolhido, não mostra unidade. A chave `quantityUnit` ("unidades") saiu.
2. **Unidade obrigatória:**
   - **Cadastro:** "Unidade de Medida / Dispensação" ganhou o `*` e, vazia, mostra "Escolha a unidade de medida." ao lado do campo, sem chamar a API. Um 422 da API em `stock_unit` também vai para o campo.
   - **Edição:** o mesmo vale para um medicamento sem unidade.
   - O campo usa `aria-required`, e não `required`, para mostrar a mensagem da tela no lugar da do navegador.
3. **Visão Geral:** botão "Locais de Armazenamento" abaixo de "Abrir Farmácia", só para quem abre a rota (`canAccess("storage-locations")`): administrador e enfermagem.
4. **Lixeira:** em Locais de Armazenamento, só o administrador vê a lixeira.
5. **Exportação:** os botões "Exportar Livro Anvisa (PDF)" e "Planilha de Rastreio (.XLSX)" e os textos deles saíram.

**Guia:** o caminho pelo celular até Locais de Armazenamento e a dica da lixeira foram atualizados, em pt-BR e en.

**Capturas:** refeitas com `npm run guide:screenshots -- medications`.
- Só a da entrada de estoque mudou (sem "unidades").
- A da agenda também saiu diferente, mas só porque foi tirada à noite, com mais doses atrasadas. Ela foi mantida como estava.

**Testes:** um teste novo em cada tela: Entrada de Estoque, cadastro, edição, Visão Geral (com as permissões reais das rotas) e Locais de Armazenamento. Os testes do cadastro passaram a escolher a unidade.

**Conferido no navegador** a 1280 e 360 px.

**Ajustes do review (05/12/2026):**
- **Edição com unidade fora da lista:** uma unidade gravada fora da lista, como `comprimidos` do seeder, aparece selecionada como "comprimidos (unidade cadastrada)" e é mantida ao salvar. Antes, o campo ficava em branco e salvava a unidade sem mostrá-la.
- **Leitor de tela:** a unidade da Entrada de Estoque está ligada ao campo de quantidade (`aria-describedby`), então é anunciada quando o campo recebe o foco.
- **Guia:** a dica em pt-BR agora diz "cria e corrige locais e move medicamentos entre eles", como no inglês.

**Segundo review (05/12/2026):**
- **Conflito 409:** depois de um conflito, a unidade que o usuário não mexeu passa a ser a gravada no servidor. Antes, se outro usuário trocasse `comprimidos` por `tablet`, o campo ficava em branco e o reenvio podia desfazer a troca. Uma unidade escolhida pelo usuário continua como ele deixou.
- **Depois de salvar:** o campo mostra a unidade devolvida pela API.
- **Reenvio:** uma unidade que o campo não mostra nunca é enviada. O salvamento pede "Escolha a unidade de medida.".
- Há testes para o conflito com troca de unidade, para a escolha do usuário mantida e para a unidade depois de salvar.

**Observação fora do escopo:** o `MedicationSeeder` grava `stock_unit` como `comprimidos`, que não está na lista de unidades. A tela mostra o valor cru ("comprimidos") em vez do rótulo.

## Critérios de aceite

- [x] A Entrada de Estoque mostra a unidade do medicamento escolhido e muda quando ele muda.
- [x] Cadastrar sem unidade mostra o erro no campo, sem chamar a API.
- [x] No celular, administrador e enfermagem chegam a Locais de Armazenamento pela Visão Geral. O cuidador não vê o link.
- [x] Só o administrador vê a lixeira. A enfermagem continua criando, editando e movendo.
- [x] Nenhum botão da Visão Geral fica sem ação.
- [x] O guia e as capturas correspondem às telas, em pt-BR e en.
- [x] Vitest, lint e build passam. Telas conferidas a 360 e 1280 px.
