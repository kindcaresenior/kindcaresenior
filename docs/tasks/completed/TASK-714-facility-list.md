## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`

Respeite estritamente o `AGENTS.md`. Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** a TASK-712 precisa estar na base da branch (campos `unit_type`, `bed_capacity`, `legal_name`, `neighborhood` etc.).

**"Unidade" é o model `Facility`**, listada em `/instituicoes`. Esta tarefa adiciona `roles: ["admin"]` às rotas `/instituicoes*` no front (`web/src/router`), como exige o `AGENTS.md` — as rotas da API e a `FacilityPolicy` não mudam.

**Referência visual:** `tmp/pages/gestao-instituicoes.html` (Google Stitch, arquivo local fora do Git). Use-o para hierarquia, cards, filtros e tabela. Recrie como componentes Vue, sem copiar o HTML, trocando as cores fixas pelos tokens de `web/src/style.css`.

Do template, ignore:

* a barra superior, o breadcrumb e o rodapé ("v2.4.0-stable", "RDC 502/2021"): a navegação já vem do shell;
* o botão **Exportar**.

Se houver divergência, siga este documento.

**Código de referência:**

* API: `FacilityController`, `FacilityService::list()`, `FacilityResource`, `FacilityPolicy`, `api/tests/Feature/FacilityTest.php`
* Padrão de listagem com filtros: `IndexWingRequest`, `IndexEmployeeRequest`
* Web: `web/src/modules/facilities/` (`api.ts`, `store.ts`, `views/FacilityListView.vue`, `components/FacilitySelect.vue`, testes)
* Confirmação: `web/src/shared/components/AppConfirmDialog.vue` (exemplo de uso em `modules/wings/views/WingListView.vue`)
* Status que mantêm a ala: `ResidentStatus::keepsWing()` (só como referência; a ocupação tem regra própria, abaixo)

## Tarefa: TASK-714 — Nova listagem de unidades

### Objetivo

Refazer `/instituicoes` a partir do template, com resumo da rede, filtros, tabela mais completa e paginação. A tarefa também corrige dois bugs da tela atual.

### Bugs da tela atual

1. **Só as 15 primeiras unidades aparecem.** `GET /facilities` pagina, mas `fetchFacilities()` lê só `data` e ignora as outras páginas. A mesma função alimenta o `FacilitySelect` dos formulários de usuário e funcionário, que também perde as unidades a partir da 16ª.
2. **Excluir não pede confirmação nem trata erro.** Um clique já exclui a unidade (soft delete), e uma falha da API não aparece na tela.

### Regras de cálculo

* **Leito ocupado:** residente da unidade com status `active`, `leave` ou `hospitalized`. `pre_admission`, `discharged`, `transferred`, `deceased` e residentes com soft delete não ocupam leito.
  * Crie `ResidentStatus::occupiesBed(): array` com esses valores. Não altere `keepsWing()`.
* **Equipe alocada:** funcionários da unidade com status `active`.
* **Taxa de ocupação da unidade:** `occupied_beds / bed_capacity`, só quando `bed_capacity` está preenchido. Sem capacidade, a tela mostra "—" e não calcula a taxa.
* **Taxa de ocupação da rede:** soma dos ocupados ÷ soma das capacidades, considerando só as unidades **com** `bed_capacity`. Se nenhuma tiver capacidade, `null`.
* Não há limite: ocupação acima de 100% aparece como está, sem bloquear nada.

### 1. API

#### `GET /facilities` (listagem)

Crie `IndexFacilityRequest`, que autoriza com `viewAny`. Filtros, todos opcionais:

| Parâmetro | Regra |
|---|---|
| `search` | string até 100. Busca parcial em `name`, `legal_name`, `city` e no CNPJ. Para o CNPJ, compare sem pontuação: remova o que não for `A-Z0-9` do termo e compare com a coluna também sem pontuação, porque registros antigos ainda podem ter o CNPJ com máscara. Não há tamanho mínimo: qualquer trecho do termo normalizado pode casar com o CNPJ. |
| `state` | uma das 27 UFs (reuse a constante de UFs, ou crie a lista no backend) |
| `status` | `active` ou `inactive` |
| `page` | inteiro ≥ 1 |
| `per_page` | inteiro de 1 a 100, padrão 15 |

* Ordene por `name`.
* Cada item traz `occupied_beds` e `active_employees`, via `withCount` com as regras acima. Adicione-os ao `FacilityResource` com `whenCounted`, para não aparecerem em outras respostas.
* A resposta continua paginada (`data`, `meta`, `links`), como hoje.
* Não mude a regra de acesso: `viewAny` continua como está.

#### `GET /facilities/summary` (resumo da rede)

Só `admin` (use `can('create', Facility::class)`, como em `wing-options`). Não recebe filtros: o resumo é sempre da rede inteira.

```json
{
  "data": {
    "total": 3,
    "active": 3,
    "headquarters": 1,
    "branches": 2,
    "bed_capacity": 180,
    "occupied_beds": 166,
    "occupancy_rate": 0.922,
    "active_employees": 64
  }
}
```

* `bed_capacity`: soma das capacidades preenchidas.
* `occupied_beds`: total da rede.
* `occupancy_rate`: regra da rede acima, com 3 casas decimais ou `null`.
* Unidades com soft delete não entram.
* Registre a rota antes de `apiResource('facilities')`, como `facilities/wing-options`.

### 2. Front

#### `api.ts` e store

* `fetchFacilityPage(params)` devolve `{ items, meta }` (`current_page`, `last_page`, `total`, `per_page`), usado pela listagem.
* `fetchFacilities()` passa a buscar **todas** as páginas (`per_page=100`, até `last_page`) e devolve a lista inteira. Isso corrige o `FacilitySelect` e os demais usos, sem mudar a assinatura.
* `fetchFacilitySummary()`.
* Store:
  * guarda filtros, página, `meta` e resumo;
  * aplica só a resposta mais recente, com token de requisição, como os stores de usuários e funcionários;
  * ao mudar um filtro, volta para a página 1.

#### `FacilityListView`

Na ordem do template:

1. **Cabeçalho:** título "Instituições", subtítulo "Gerencie as unidades, filiais e estabelecimentos da rede." e botão **Nova instituição**.
2. **Quatro cards de resumo:**
   * **Total de unidades:** total, com "X ativas" e "X Matriz / Y Filiais".
   * **Capacidade de leitos:** soma, "Leitos cadastrados".
   * **Taxa de ocupação:** percentual com `n()`, "X leitos ocupados"; "—" se `null`.
   * **Equipe alocada:** número, "Colaboradores ativos".
   * Se o resumo falhar, os cards mostram erro com **Tentar novamente**, sem bloquear a lista.
3. **Filtros:**
   * busca com debounce de 300 ms (placeholder "Buscar por nome, razão social, CNPJ ou cidade");
   * select de UF ("Todas as UFs" + 27 UFs);
   * select de status ("Todos os status", "Ativas", "Inativas").
4. **Tabela (≥ 768 px):**

   | Coluna | Conteúdo |
   |---|---|
   | Unidade / Razão social | nome; selo Matriz/Filial quando houver `unit_type`; linha com CNPJ formatado e endereço, omitindo o que estiver vazio |
   | Cidade | cidade e, abaixo, bairro |
   | UF | sigla |
   | Capacidade | `ocupados / capacidade` + "leitos"; sem capacidade, só "X ocupados" |
   | Status | selo Ativa/Inativa |
   | Ações | menu (⋮) com **Editar** e **Excluir** |

5. **Cards no celular (< 768 px):** mesmas informações empilhadas: nome, selo de tipo, cidade/UF, capacidade, status e as mesmas ações.
6. **Paginação:**
   * "Mostrando X de Y instituições";
   * anterior/próxima e números de página;
   * esconda quando houver uma página só.

Regras da tela:

* **Excluir** abre `AppConfirmDialog` com o nome da unidade. Em caso de sucesso, mostra toast, recarrega a página atual e o resumo; se a página ficar vazia, volta uma. Em caso de erro, mostra a mensagem traduzida em toast e mantém a linha.
* Estados:
  * carregando;
  * erro de carga com **Tentar novamente**;
  * lista vazia sem filtros ("Nenhuma instituição cadastrada" + botão **Nova instituição**);
  * lista vazia com filtros ("Nenhuma instituição encontrada" + **Limpar filtros**).
* CNPJ formatado na exibição: reuse a máscara de `mask.ts` ou um formatador no módulo `facilities`.
* Selo de tipo:
  * só "Matriz" ou "Filial", sem numeração ("Filial 01" do template);
  * sem `unit_type`, não mostra selo.
* Ícones do template (`corporate_fare` para Matriz, `domain` para as demais) são opcionais.
* Toda área de toque com pelo menos 44 px, inclusive o menu de ações e a paginação.
* Nenhum texto fora dos catálogos.

### Testes

**Pest:**

* filtros `search` (nome, razão social, cidade, CNPJ digitado com e sem máscara), `state` e `status`;
* `per_page` acima de 100 recusado;
* `occupied_beds` conta `active`, `leave` e `hospitalized` e ignora os demais status e o soft delete;
* `active_employees` ignora inativos;
* `summary` com e sem capacidade (`occupancy_rate` nulo), ignorando unidades excluídas;
* não admin recebe 403 em `summary`.

**Vitest:**

* cards com os valores do resumo e "—" sem taxa;
* erro do resumo não esconde a lista;
* filtros chamam a API com os parâmetros certos e voltam para a página 1;
* resposta antiga não sobrescreve a nova;
* paginação;
* excluir só depois de confirmar, e erro mantém a linha;
* estados vazios com e sem filtros;
* `fetchFacilities()` junta todas as páginas;
* selo Matriz/Filial;
* capacidade sem `bed_capacity`.

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] Com mais de 15 unidades, a listagem pagina e o `FacilitySelect` mostra todas.
* [ ] A tela funciona em 360 px sem rolagem horizontal, com áreas de toque de pelo menos 44 px.
* [ ] Nenhum texto fica fora dos catálogos `pt-BR` e `en`.

### O que NÃO fazer nesta tarefa

* Não implemente **Exportar**.
* Não altere o formulário de unidade, a tela de alas nem os relatórios (`OccupancyReportService`).
* Não altere `FacilityPolicy` nem as rotas da API (nem o `FacilityController::index`): as regras de acesso do backend continuam como estão. Restringir as rotas do front `/instituicoes*` a `roles: ["admin"]` **faz parte** desta tarefa (ver Contexto acima).
* Não altere `ResidentStatus::keepsWing()`.
* Não crie regras para Matriz e Filial nem bloqueie ocupação acima da capacidade.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-714-facility-list`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: rebuild the facility list with summary and filters`. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
