# TASK-725a — Nova Prescrição Dietética: correções visuais no wizard atual

**Status:** Concluída\
**Branch:** `feature/TASK-725a-prescription-wizard-fixes`\
**Referências:** [wizard atual](../../../web/src/modules/nutrition/components/PrescriptionWizardModal.vue), [testes do wizard](../../../web/src/modules/nutrition/__tests__/PrescriptionWizardModal.test.ts), [tokens e utilitários de estilo](../../../web/src/style.css).

## Objetivo

Corrigir a legibilidade da ação “Remover” e o espaçamento dos cartões de refeição e item no modal atual. A [TASK-725b](../TASK-725b-prescription-wizard-steps.md) reaproveitará as etapas corrigidas.

## Problemas

1. **Botões “Remover” com pouco contraste.** O `btn-tertiary` fornece o fundo `secondary` e o wizard aplica `text-error` sobre esse fundo nos botões de refeição (etapa 3) e de item (etapa 4).
2. **Espaçamento apertado na etapa 4.** O cartão do item usa `space-y-2` (8 px) entre descrição, “Instruções de preparo” e o checkbox “Substituição do cardápio geral”. O botão “Remover” vem logo abaixo do checkbox, com os mesmos 8 px, e fica alinhado à esquerda, porque o `btn` é `inline-flex`. Na etapa 3, a grade tem `gap-3` e o cartão da refeição tem `space-y-3` (12 px). Esse é o espaçamento de referência.

## Como reproduzir

1. Em ambiente local, entre como nutricionista ou administrador, acesse `/nutrition/clinical` e abra “Nova prescrição” para um residente de teste.
2. Avance da etapa 1 com a data inicial padrão, selecione um tipo de dieta na etapa 2 e avance novamente.
3. Na etapa 3, adicione uma refeição, escolha o tipo e preencha o horário. Confira o botão “Remover”, os campos e as orientações para o cuidador.
4. Na etapa 4, adicione um item à refeição. Confira a descrição, as instruções de preparo, o checkbox e o botão “Remover”. As capturas podem ser feitas com o rascunho aberto, sem salvar a prescrição.

## Escopo

- Em `PrescriptionWizardModal.vue`, aplicar o mesmo tratamento visual aos dois botões “Remover”. Usar uma ação de texto ou contorno no tom de erro, com fundo transparente e contraste legível também no hover. Manter o utilitário `btn` como base e trocar só o fundo e a cor, com tokens existentes como `text-error` e `hover:bg-error-container`. O `btn` já garante `min-height: 48px`, padding e foco visível (`focus-visible`), então não é preciso `focus-ring`. Não substituir o `btn` por classes soltas, porque isso perde a altura mínima e o foco.
- Na etapa 4, passar o cartão do item para `space-y-3`, igual ao cartão da refeição, entre descrição, instruções e checkbox. Posicionar “Remover” à direita do cartão, com espaço próprio abaixo do checkbox em ambas as larguras.
- Na etapa 3, manter tipo, horário e ação alinhados na grade do desktop, com as orientações abaixo. No celular, conferir o espaçamento na pilha entre tipo, horário, ação e orientações. Validar o resultado considerando os `gap` e `space-y` existentes antes de alterar margens.
- Preservar `type="button"`, os handlers `removeMeal` e `removeItem`, as chaves de tradução e os seletores `data-test` atuais. Conferir por busca os outros usos de `btn-tertiary`. A mudança de estilo desta tarefa é local ao wizard.

## Testes (Vitest)

- Manter os testes existentes de `PrescriptionWizardModal`.
- Na etapa 3, adicionar duas refeições distinguíveis, clicar no botão “Remover” de uma delas e conferir que apenas a refeição escolhida desaparece e a outra mantém seus dados.
- Na etapa 4, adicionar dois itens com descrições distintas à mesma refeição, clicar no botão “Remover” de um deles e conferir que apenas o item escolhido desaparece e o outro mantém seus dados. Identificar o registro remanescente pelo valor do campo, pois os índices dos seletores mudam após a remoção.
- Verificar nos dois botões que a combinação `btn-tertiary` com `text-error` foi eliminada. Contraste, altura e posicionamento são verificados no navegador.

## Critérios de aceite

- [x] Capturas no desktop (1440×900) e no celular (360×800) mostram o cartão com uma refeição adicionada na etapa 3 e o cartão com um item adicionado na etapa 4. Registrar o caminho das capturas na entrega. Os mesmos tamanhos são usados na TASK-725c e entre os da TASK-725d, para comparar as capturas.
- [x] Os dois botões estão legíveis em repouso e no hover, têm foco visível ao navegar com Tab e mantêm a altura mínima de 48 px do `btn`, conferida no navegador.
- [x] A etapa 3 mantém os campos e a ação alinhados no desktop e espaçados no celular. Na etapa 4, o cartão do item usa `space-y-3` e o botão fica à direita, separado do checkbox, nas duas larguras.
- [x] Os testes de remoção e os testes existentes passam. Executar `npm run test`, `npm run lint` e `npm run build` em `web/` e registrar os resultados. Se alguma verificação ficar pendente, informar qual e o motivo.

## Fora do escopo

- Extrair etapas e estado do modal (TASK-725b), criar rota ou página (TASK-725c) e reorganizar o indicador de etapas ou a barra de ações (TASK-725d).
- Alterar navegação, validação, envio da prescrição, regras de negócio ou API.
- Alterar estilos globais ou outros usos de `btn-tertiary`.
