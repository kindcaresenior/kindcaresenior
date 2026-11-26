# TASK-725d — Nova Prescrição Dietética: indicador de etapas e layout no celular

**Status:** Planejada (depende da TASK-725c)\
**Branch:** `feature/TASK-725d-prescription-page-layout`\
**Referências:** [TASK-725c](TASK-725c-prescription-page.md).

## Objetivo

Ajustar a página nova para caber bem em qualquer largura.

## Escopo

- **Indicador de etapas numa linha só.** Hoje ele quebra e deixa "Itens & Adaptações" sozinho na segunda linha.
  - Desktop: as quatro etapas com número e rótulo, numa linha.
  - Celular: os quatro números numa linha e só o rótulo da etapa atual por extenso.
  - **Regra de navegação (a de hoje, sem mudança):** são clicáveis só as etapas de número menor ou igual à etapa atual (`index + 1 <= step`). Avançar acontece só pelo botão "Avançar", que valida a etapa. Voltar da etapa 4 para a 2 desativa a 3 de novo, e ela só é alcançada por "Avançar". "Concluída" no visual não significa "clicável": o ajuste é só de layout e não muda a validação.
- **"Etapa 4 de 4"** deixa de repetir o indicador na tela: fica só para leitor de tela (`sr-only`), anunciado ao trocar de etapa.
- **Cartões de refeição e de item no celular:** campos em uma coluna, horário e tipo de refeição lado a lado só quando couber, ações de remover e adicionar com 44 px de altura.
- Barra de ações (a `sticky` da TASK-725c, acima da navegação do app no celular): no celular, "Voltar" e "Avançar/Salvar" dividem a largura.

## Testes

- Vitest: o indicador marca a etapa atual com `aria-current="step"`; as etapas até a atual são clicáveis e as seguintes desativadas; voltar da 4 para a 2 desativa a 3.
- Screenshots em 360×800, 820×1180 e 1440×900, sem rolagem horizontal. 360×800 e 1440×900 são os tamanhos das TASK-725a e 725c, para comparar antes e depois.

## Critérios de aceite

- [ ] Indicador numa linha em todas as larguras.
- [ ] Nenhuma rolagem horizontal; nada coberto pela barra de ações.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Novas etapas ou campos.
- Mudanças na API.
