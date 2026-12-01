# TASK-740 — Lista de funcionários completa e ajustes nos cadastros

**Status:** Implementada — aguardando review.\
**Branch:** `fix/TASK-740-employee-list-server-side`\
**Depende de:** [TASK-738](completed/TASK-738-assign-nutritionist-role.md) mergeada na `develop`.\
**Ordem de execução:** TASK-739 → TASK-742 → TASK-738 → TASK-740, uma de cada vez, cada uma partindo da `develop` com a anterior já mergeada. Todas mexem no `EmployeeService` ou no `UserService`. A TASK-741 é independente.\
**Relacionadas:** [TASK-738](completed/TASK-738-assign-nutritionist-role.md), [TASK-739](completed/TASK-739-revoke-access-on-deactivation.md). Saíram do mesmo levantamento das telas de usuário e funcionário (2026-11-29).\
**Regras do módulo:** [`docs/modules/usuarios-e-funcionarios.md`](../modules/usuarios-e-funcionarios.md). Ao concluir, atualize a coluna "Situação" de lá.\
**Referências:** `api/app/Http/Requests/IndexEmployeeRequest.php`, `api/app/Services/EmployeeService.php` (`list`), `api/app/Services/UserService.php` (`update`), `web/src/modules/funcionarios/api.ts`, `web/src/modules/funcionarios/store.ts`, `web/src/modules/funcionarios/views/EmployeeListView.vue`, `web/src/modules/users/views/UserFormView.vue`, `web/src/modules/users/messages.ts`, `web/src/test/literal-scan.test.ts`.

## Contexto

### Lista de funcionários mostra no máximo 20

A API pagina a lista de 20 em 20 (`EmployeeService::list`), mas a tela só pede a primeira página (`store.loadAll()` sem passar de `page=1`). A busca, os filtros de status e de cargo e a paginação da tela são feitos no navegador, só sobre esses 20.

Efeitos:
- a partir do 21º funcionário, ninguém mais aparece;
- buscar um funcionário que está fora dos 20 não encontra nada.

A ordem também está errada: `latest('name')` ordena por nome de **Z a A**.

### Cadastro de usuário não atualiza o funcionário

Editar nome ou e-mail pelo cadastro de **funcionário** atualiza o usuário ligado (`EmployeeService::update`). Pelo cadastro de **usuário**, o caminho contrário não acontece: o funcionário fica com o nome e o e-mail antigos.

### Varredura de textos fixos com falha

O título "Perfil de Acesso & Papel" (`UserFormView.vue`) estava escrito direto no template, e a varredura de textos (`literal-scan.test.ts`) não detectou. O título em si é trocado na TASK-738; aqui fica a correção da varredura, para que casos parecidos não passem de novo.

## Decisões

1. **Textos fixos já existentes (2026-11-30).** A varredura nova dos templates encontrou 36 textos:
   - 10 são marcas, siglas ou unidades (KindCareSenior, SeniorNutri, SOS, "ml"). Entram numa lista de exceções, cada uma com a justificativa.
   - 22 estavam em `EmployeeFormView.vue` e `UserFormView.vue`, que são do tema desta task. Foram trocados pelas chaves que **já existiam** nos catálogos.
   - 4 estão nas telas de medicamentos. Ficam como débito em `KNOWN_TEMPLATE_LITERALS` e saem na [TASK-743](TASK-743-medications-template-literals.md). A varredura falha com qualquer texto novo e também quando um texto do débito some do template sem sair da lista.
2. **Página de 20 na tela.** A tela passa a mostrar a página da API (20 por página); antes ela fatiava em páginas de 8 no navegador.
3. **Filtro de cargo com todos os cargos do catálogo**, inclusive os inativos, porque uma ficha pode ter um cargo que foi desativado depois.

## Escopo

### 1. Lista de funcionários (API)

- `IndexEmployeeRequest` aceita, além de `facility_id`:
  - `search`: nome, e-mail ou CPF, parcial;
  - `status`;
  - `position_id`;
  - `page`.
- `EmployeeService::list` aplica os filtros e ordena por nome de **A a Z**, mantendo 20 por página e o isolamento por instituição.

### 2. Lista de funcionários (web)

- A busca e os filtros vão para a API como parâmetros. A paginação da tela usa `total`, `last_page` e `current_page` da resposta.
- Busca com debounce. Mudar busca, filtro ou instituição volta para a página 1.
- **Resposta fora de ordem:** só a requisição mais recente pode atualizar a lista. O `store.loadAll` já descarta respostas antigas por contador (`loadRequest`); busca, filtros e página passam todos por ele, e nenhuma chamada a `listEmployees` pode contornar esse controle.
- O filtro de cargo usa `position_id` e carrega o catálogo de cargos pelo módulo de funcionários. As opções são independentes dos funcionários da página atual.
- Contagem ("x a y de z") a partir do `total` da API.

### 3. Usuário → funcionário

- `UserService::update`: quando `name` ou `email` mudam e o usuário tem funcionário ligado, o funcionário recebe o mesmo valor, na mesma transação.
- Quando o novo e-mail também será gravado na ficha vinculada, validar a unicidade na tabela `employees`, ignorando somente essa ficha. Outras fichas, inclusive excluídas, continuam reservando o e-mail pelo índice único. Em conflito, retornar 422 em `email` e preservar usuário e funcionário, inclusive se o nome também foi alterado no mesmo envio.
- Para usuário sem ficha vinculada, continua valendo a regra da TASK-742, que considera apenas funcionários não excluídos. A atualização desse usuário não grava na tabela `employees`.

### 4. Varredura de textos fixos

- O scanner atual ignora linhas com `class=` e procura apenas strings entre aspas. Detectar texto visível em nós do template Vue, inclusive depois de uma tag inline como `<span class="...">...</span>` na mesma linha. Cobrir o trecho real com `&amp;` e um equivalente localizado com `t()` que deve passar.

## Testes

### Pest (API)

- Com 25 funcionários: a página 2 traz os 5 restantes, e a ordem é de A a Z.
- `search` por nome, e-mail e CPF; `status`; `position_id`; filtros combinados.
- Isolamento: os filtros nunca trazem funcionários de outra instituição.
- Editar nome e e-mail do usuário atualiza o funcionário ligado. E-mail já usado por outra ficha, ativa ou excluída: 422 em `email`, sem persistir nenhuma alteração do envio em usuário ou funcionário. Sem ficha vinculada, a edição para um e-mail usado apenas por ficha excluída continua permitida.

### Vitest (web)

- A tela envia `search`, `status`, `position_id` e `page` para a API e mostra o total da resposta.
- Mudar a busca ou um filtro volta para a página 1.
- Duas buscas seguidas em que a primeira responde **depois** da segunda: a lista mostra o resultado da segunda.
- A varredura de textos acusa o título antigo no trecho exato (`<span class="material-symbols-outlined">admin_panel_settings</span> Perfil de Acesso &amp; Papel`) e aceita o mesmo trecho com o título vindo de `t()`.

### Comandos

- API: `docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.
- Web: `npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] Uma instituição com mais de 20 funcionários vê e encontra todos na lista.
- [ ] A lista vem em ordem alfabética.
- [ ] Mudar nome ou e-mail pelo cadastro de usuário atualiza o funcionário.
- [ ] Ao sincronizar usuário e funcionário, e-mail já reservado por outra ficha dá 422 em `email`, inclusive se a outra ficha tiver sido excluída.
- [ ] A varredura de textos detecta o padrão do título antigo.

## Fora do escopo

- Paginação da lista de usuários. Hoje ela traz todos de uma vez, o que basta para o tamanho atual.
- Papéis nos cadastros (TASK-738) e acesso de quem sai (TASK-739).
