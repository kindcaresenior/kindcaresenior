
## Contexto do projeto

Está a trabalhar no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS v4 + Pinia + vue-i18n, em `web/`
* **Padrão de código**: ESLint / Prettier, com textos visíveis geridos via `vue-i18n` (chaves em inglês, catálogos `pt-BR` e `en`)

Pressupostos já resolvidos (não refaça, não questione): O backend do módulo de escalas está totalmente implementado (TASK-701 com o CRUD, rota de salvamento em lote `PUT /api/users/{user}/weekly-schedule`, e TASK-702 com o serviço de cobertura e cópia de escalas, e TASK-704 com o ciclo de 1 ou 2 semanas para a escala 12x36).

Esta é a **tarefa de Frontend da Grade Semanal de Escala de Funcionários**. O objetivo é transformar o protótipo visual aprovado no Google Stitch numa interface Vue 3 limpa, responsiva e de baixíssima carga cognitiva, permitindo configurar os turnos de trabalho e intervalos (Dom–Sáb) de forma intuitiva.

## Tarefa: TASK-703 — Frontend: Grade Horária Semanal (`StaffWeeklyScheduleView.vue`)

### Atualização (TASK-704): escala 12x36 e ciclo de 2 semanas

A grade Dom–Sáb sozinha não representa a escala 12x36 (o funcionário trabalha dia sim, dia não, então os dias se invertem a cada semana). O backend agora suporta **ciclo de 1 ou 2 semanas** (ver `TASK-704-staff-schedule-cycle.md`). A tela deve:

* **Dois modos de ciclo:** seletor "Ciclo da escala" com **1 semana** (5x2, 6x1) e **2 semanas** (12x36). No modo de 2 semanas, mostrar duas abas, **Semana A** (`week_index` 0) e **Semana B** (`week_index` 1), cada uma com a grade Dom–Sáb, e um campo de **data de início da Semana A** (`anchor_date`, qualquer data da semana).
* **Blocos por dia em ordem cronológica**, cada um com tipo (trabalho, pausa, plantão), entrada e saída. Cada funcionário tem as **suas faixas por dia**: por exemplo, 07:00–10:00 trabalho, 10:00–10:30 pausa, 10:30–12:00 trabalho, 12:00–13:00 almoço, 13:00–16:30 trabalho, 16:30–16:45 pausa e 16:45–19:00 trabalho. O template do Stitch (linhas por tipo de turno) é só uma referência visual, não precisa ser seguido à risca.
* **Horas:** trabalhadas = tempo de trabalho menos a parte que coincide com pausa; pausas somadas à parte. O exemplo acima dá 10h15 trabalhadas, 1h45 de pausas e 12h de presença. Turno que cruza a meia-noite conta no dia em que começa.
* **Salvar** envia grade e ciclo na mesma chamada: `PUT /api/users/{user}/weekly-schedule` com `cycle_weeks`, `anchor_date` e `blocks[].week_index`. Carregar com `GET /api/staff-shifts?user_id={id}` (todos os blocos, inclusive pausados) e `GET /api/users/{user}/schedule-cycle`. **Preservar** no envio os blocos que a tela não edita (pausados e `on_call`), porque o `PUT` apaga o que faltar no payload.
* **Copiar escala** para outro profissional usa `POST /api/staff/copy-schedule` (leva o ciclo junto; `anchor_date` opcional dá a alternância oposta). Exigir que não haja alterações não salvas antes de copiar.
* **Não exibir** selos de conformidade jurídica fixos (como "Conforme CLT 8h/dia"): a 12x36 é legítima por acordo coletivo e seria marcada como irregular.

### Atualização: entrada pelo menu "Escalas" e rota por usuário

A tarefa original só previa a grade de um funcionário, sem página de entrada, e a rota usava o id do **funcionário**. Isso deixava de fora quem não tem cadastro de funcionário (o admin, por exemplo) e o item "Escalas" do menu sem destino. Ficou assim:

* **Escala é de usuário.** Rota `/escalas/:userId` (`staff-schedule`), `admin` e `nurse`. O botão "Escala" da tela do funcionário só aparece quando ele tem usuário vinculado.
* **Lista de entrada** `/escalas` (`staff-schedule-list`), ligada ao item "Escalas" do menu (visível só para `admin` e `nurse`; fica destacado também dentro da grade).
* **Backend:** `GET /api/staff/members` (`admin` e `nurse`) lista os usuários ativos da instituição, menos familiares, com cargo e registro quando há cadastro de funcionário. É a fonte da lista, do cabeçalho da grade e dos destinatários da replicação — a lista de usuários (`GET /api/users`) é só do admin.
* Funcionários sem acesso ao sistema só entram depois que o acesso é habilitado no cadastro.

### Objetivo

Implementar a página de gestão de escala semanal do funcionário no frontend, exibindo a matriz de 7 dias (Dom a Sáb), blocos dinâmicos de trabalho e intervalos com códigos de cores (Teal para trabalho, Âmbar para intervalos), somador automático de carga horária e integração com a API de salvamento em lote.

### Escopo

1. **Serviço de Integração (`web/src/services/staffShiftService.ts` ou composable)**:
* Métodos para consumir:
* `GET /api/staff-shifts?user_id={id}` (busca os blocos ativos do funcionário).
* `PUT /api/users/{user}/weekly-schedule` (envia o payload em lote com a grade semanal completa).
* `POST /api/staff/copy-schedule` (executa a replicação de escala entre profissionais).




2. **Componentes da Escala (`web/src/components/staff/` ou `web/src/modules/staff/components/`)**:
* `StaffHeaderInfo.vue`: Cartão superior com dados do funcionário (Avatar, Nome, Cargo/Role, CRM/Registo se aplicável, e Badge de Carga Horária Total semanal calculada em tempo real).
* `WeeklyScheduleMatrix.vue`: A matriz principal de 7 colunas (Domingo a Sábado):
* Cabeçalho de cada dia com interruptor (*toggle*) para ativar/desativar o dia e subtotal de horas diárias.
* Linhas de blocos horários (`ShiftBlockRow`):
* **Turno de Trabalho** (Cor primária Teal / Verde-médico).
* **Intervalo / Almoço** (Cor Âmbar / Amarelo, destacando o desconto na carga horária).
* Campos de Entrada e Saída com alinhamento numérico (`tabular-nums`).




* `StaffActionsToolbar.vue`: Barra de ações com os botões "Salvar Escala", "Adicionar Faixa de Horário" e "Copiar dia/escala".


3. **View Principal (`web/src/views/staff/StaffWeeklyScheduleView.vue`)**:
* Montagem do layout unificado inspirado no Google Stitch.
* Tratamento de estados: **Loading** (Skeletons), **Error** (Banner de erro) e feedback visual de sucesso (Toast) ao gravar as alterações.


4. **Roteamento (`web/src/router/` ou módulo correspondente)**:
* Registar a rota da grade (ver a atualização acima: `/escalas/:userId`) associada a `StaffWeeklyScheduleView.vue`, protegida por guarda de autenticação e restrita a papéis com permissão (`admin`, `nurse`).


5. **Internacionalização (`vue-i18n`)**:
* Registar todas as strings de texto nos catálogos `pt-BR` e `en` (chaves em inglês, ex: `staff.schedule.title`, `staff.schedule.workShift`, `staff.schedule.breakTime`).
* Garantir a execução sem erros do teste de paridade de chaves (`npm run test`).



### Critérios de aceite

* [x] A grade carrega os dados reais da API e envia com sucesso a estrutura semanal consolidada para o backend via `PUT /api/users/{user}/weekly-schedule`.
* [x] Carga horária semanal é calculada dinamicamente à medida que o utilizador altera os horários de entrada e saída.
* [x] Design fiel ao protótipo do Stitch (alto contraste, separação visual clara entre trabalho e pausas, responsivo em desktop/tablet).
* [x] Textos 100% integrados no sistema de i18n (`vue-i18n`) sem literais hardcoded em português nos ficheiros `.vue`.

### O que NÃO fazer nesta tarefa

* Não crie o painel de ponto eletrônico ou relatórios de folha de pagamento complexos.
* Não altere as rotas de outros módulos existentes.

### Entrega

Abra o trabalho como um único PR com o título `TASK-703: Staff weekly schedule Vue view and components`.

branch: `feature/TASK-703-frontend-staff-weekly-schedule`