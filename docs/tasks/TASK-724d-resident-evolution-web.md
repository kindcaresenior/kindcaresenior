# TASK-724d — Relatório de Evolução do Residente (frontend): tela, filtros, identificação e cards

**Status:** Planejada (depende da TASK-724a)  
**Branch:** `feature/TASK-724d-resident-evolution-web`  
**Referências:** [TASK-724a](completed/TASK-724a-resident-evolution-overview-api.md), [TASK-722b](completed/TASK-722b-nursing-evolution-report-web.md) (filtro de período, padrões da tela).\
**Template:** [desktop](assets/TASK-724-relatorio-evolucao-residente-desktop.html) e [mobile](assets/TASK-724-relatorio-evolucao-residente-mobile.html), blocos de topo, filtros, 1 e 2. Os templates são referência visual; os dados são só os da API.

## Objetivo

Criar a tela do relatório com a escolha do residente, o período, a identificação e os cards do período. Os gráficos, a medicação e as evoluções entram nas tasks seguintes, na mesma tela.

## Rota e acesso

- Rota `/reports/resident-evolution`, `name: "resident-evolution-report"`, `roles: ["admin", "head_nurse", "nurse", "caregiver"]`.
- O residente fica na query (`?resident_id=3`), para o link poder ser compartilhado e aberto a partir da ficha.
- Novo card no hub de Relatórios e a constante do relatório em `modules/reports/constants.ts`.

## Tela

- **Topo:** título "Evolução do residente", subtítulo "Sinais vitais, peso, alimentação, medicação e evoluções do residente no período." O botão "Exportar CSV" entra na TASK-724g.
- **Seletor de residente** com busca, reutilizando `listResidents`. Sem residente escolhido, mostrar só o seletor e o texto "Escolha um residente para ver a evolução."
- **Período:** `ReportPeriodFilter` em modo `plain`, com as datas recolhidas no celular e os atalhos dependendo do fuso recebido (como na TASK-722b).
- **Identificação:**
  - iniciais ou foto, nome, situação de cuidado com o rótulo traduzido, idade com a data de nascimento, quarto e ala;
  - diagnósticos em chips;
  - alergias em chips com a gravidade; só as graves no tom de alerta;
  - contato de emergência, com o telefone como link `tel:`.
  - Campo ausente não ocupa espaço.
- **Cards do período** (carrossel horizontal no celular):
  - Evoluções: total e "média de 2,1 por dia";
  - Pressão arterial média: com o pico e a data;
  - Glicemia média: com mínimo e máximo;
  - SpO2 média: com a mínima;
  - Peso: atual, IMC, data, "estimado" quando for o caso, e a variação "−1,2 kg (−2,0%) em 30 dias".
  - Card sem dado: "Sem aferições no período" ou "Nenhum peso registrado".
- Consultas concorrentes descartadas por versão; resultado anterior oculto enquanto outro residente ou período carrega (mesmas regras da TASK-722b).
- Link "Ver evolução" na ficha do residente abrindo esta tela com o `resident_id`.

## Regras do projeto

- Nenhum texto literal. Chaves em pt-BR e en.
- `d()`/`n()` com o fuso do relatório.
- Rótulos de enum vindos do catálogo (situação de cuidado, gravidade).

## Testes (Vitest)

- Estado sem residente, carregamento, erro com nova tentativa e troca de residente descartando a resposta anterior.
- Identificação com e sem campos opcionais; alergia grave destacada.
- Cards com e sem dados; variação do peso; "estimado".
- Rota, papéis e card do hub.

## Critérios de aceite

- [ ] A tela abre pelo hub e pela ficha, com o residente na URL.
- [ ] Identificação e cards seguem o template com os dados da API.
- [ ] Desktop e celular conferidos em screenshot.
- [ ] `npm run test`, `npm run lint` e `npm run build` passam.

## Fora do escopo

- Gráficos (TASK-724e), medicação e evoluções (TASK-724f), CSV (TASK-724g).
- Escalas, grau de dependência, prontuário, especialidade, protocolos, assinatura e PDF.
