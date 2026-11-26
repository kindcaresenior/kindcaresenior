# TASK-724e — Relatório de Evolução do Residente (frontend): gráficos

**Status:** Concluída\
**Branch:** `feature/TASK-724e-resident-evolution-charts-web`\
**Referências:** [TASK-724b](TASK-724b-resident-evolution-charts-api.md), [TASK-724d](TASK-724d-resident-evolution-web.md).\
**Template:** [desktop](../assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](../assets/TASK-724-relatorio-evolucao-residente-mobile.html), bloco 3. Grade 2×2 no desktop e empilhados no celular.

## Objetivo

Desenhar os quatro gráficos do relatório em **SVG próprio**, sem nova dependência.

## Gráficos

1. **Pressão arterial e FC:**
   - linhas da sistólica e da diastólica no teal do design;
   - FC em âmbar (`tertiary`), nunca no vermelho do SOS;
   - o pico marcado com o valor e a data.
   - Sem faixa de meta.
2. **Peso:**
   - linha com pontos;
   - pontos estimados com marcador vazado e a legenda "Balança / Estimado";
   - eixo Y ajustado aos valores, com margem, e não começando em zero.
3. **Hidratação diária:**
   - uma barra por dia;
   - linha horizontal da meta, identificada na legenda do card com o valor (um rótulo dentro do SVG cruzaria as barras);
   - abaixo, "Meta atingida em 22 de 30 dias";
   - sem meta, as barras sem a linha e o texto "Sem meta de hidratação na prescrição nutricional".
4. **Aceitação das refeições:**
   - barra por dia com a média;
   - dias com recusa destacados no tom de alerta;
   - dia sem registro sem barra;
   - abaixo, "4 recusas no período · almoço e jantar".

## Regras

- Componentes em `modules/reports/components/charts/`, com as escalas calculadas em funções puras testáveis (domínio → pixels, rótulos de data).
- Três situações diferentes, no SVG e na tabela acessível:
  - **série vazia** (nenhum dado no período): o gráfico não é desenhado; mensagem "Sem aferições no período", "Nenhum peso registrado no período" etc.;
  - **dia sem lançamento** (hidratação com `logs: 0`, refeição com `acceptance_percent: null`): sem barra, com um marcador discreto no eixo, e "sem registro" na tabela. Nunca desenhar barra zero;
  - **ponto isolado** (uma aferição ou uma pesagem): desenhar o ponto com o rótulo, sem linha, e com a escala centrada no valor.
- **Acessibilidade:**
  - cada SVG com `role="img"` e um `aria-label` que resume o gráfico (ex.: "Pressão arterial de 26/10 a 24/11, pico 145/95 em 14/10");
  - uma tabela `sr-only` com os valores.
- Datas no fuso do relatório. Cores só dos tokens do `@theme`.
- O `viewBox` acompanha a largura real do card (1 unidade = 1 px), para o texto dos eixos não encolher no celular.
- Dia sem lançamento nas barras: círculo vazado abaixo do eixo, nunca um retângulo que lembre uma barra baixa.
- Respeitar `prefers-reduced-motion` se houver animação.

## Testes (Vitest)

- Funções de escala e de rótulos.
- Cada gráfico com dados, série vazia, ponto isolado e pico; dia sem lançamento diferente de volume baixo, no SVG e na tabela `sr-only`; pontos estimados; meta ausente; dias com recusa.
- `aria-label` e tabela `sr-only`.

## Critérios de aceite

- [x] Os quatro gráficos seguem o template com os dados da API, no desktop e no celular.
- [x] Nenhuma dependência nova.
- [x] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Faixas de meta clínica, anotações de eventos e zoom.
