## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`

Respeite estritamente o `AGENTS.md`. Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** as TASK-709, TASK-710 e TASK-711 precisam estar na base da branch.

**"Unidade" é o model `Facility`**, cadastrada em `/instituicoes` (somente `admin`). O formulário atual é do início do projeto e será refeito.

**Referência visual:** `tmp/pages/cad-instituicao.html` (Google Stitch, arquivo local fora do Git). Use-o para hierarquia, seções e espaçamento. Recrie como componentes Vue, sem copiar o HTML, trocando as cores fixas (`slate`, `teal`, `rose`, hexadecimais) pelos tokens de `web/src/style.css`. Ignore a barra superior, o breadcrumb e o rodapé "KindCareSenior Cloud • v4.8" do template: a navegação já vem do shell. Se houver divergência, siga este documento.

**Código de referência:**

* API: `Facility`, `StoreFacilityRequest`, `UpdateFacilityRequest`, `FacilityResource`, `FacilityService`, `api/tests/Feature/FacilityTest.php`
* Web: `web/src/modules/facilities/` (`api.ts`, `messages.ts`, `views/FacilityFormView.vue`, testes)
* Máscaras: `web/src/shared/directives/mask.ts` (`maskCpf`, `maskPhoneBR`, `maskZip`)
* SOS: `web/src/modules/emergency/components/SosFacilityAddress.vue`

## Tarefa: TASK-712 — Novo cadastro de unidades

### Objetivo

Refazer o formulário de unidades a partir do template, incluindo os dados jurídicos, de endereço, de contato e de capacidade que o template pede, e permitir vincular e desvincular alas na própria tela da unidade.

### 1. Campos novos

Crie uma migration que adiciona à tabela `facilities` os campos abaixo, todos opcionais (`nullable`). Os valores de enum ficam em inglês.

| Campo no template | Coluna | Tipo e validação |
|---|---|---|
| Tipo de unidade (Matriz/Filial) | `unit_type` | enum `headquarters`, `branch` |
| Razão social | `legal_name` | string, até 255 |
| Alvará ANVISA / Registro sanitário | `health_license` | string, até 255 |
| Inscrição municipal / estadual | `tax_registration` | string, até 255 |
| Complemento | `address_complement` | string, até 255 |
| Bairro | `neighborhood` | string, até 255 |
| WhatsApp institucional | `whatsapp` | string, até 20 |
| Responsável técnico / Diretor clínico | `technical_manager` | string, até 255 (texto livre) |
| Capacidade total de leitos | `bed_capacity` | inteiro sem sinal, de 1 a 1000 |

* Inclua os campos em `Facility` (`$fillable` e casts), `StoreFacilityRequest`, `UpdateFacilityRequest` e `FacilityResource`.
* Crie o enum `FacilityUnitType` em `app/Enums`.
* Unidades existentes continuam válidas, com os campos novos vazios.
* **CNPJ:** campo opcional. Formato alfanumérico: 12 caracteres `A-Z0-9` + 2 dígitos. Gravação normalizada: maiúsculas, só `A-Z0-9`.
* Dígitos verificadores pela regra `App\Rules\Cnpj`:
  * cada caractere vale `ord(c) - 48`;
  * DV1: pesos `5,4,3,2,9,8,7,6,5,4,3,2` sobre os 12 primeiros;
  * DV2: pesos `6,5,4,3,2,9,8,7,6,5,4,3,2` sobre os 12 primeiros + DV1;
  * `resto = soma % 11`; o dígito é `0` se `resto < 2`, senão `11 - resto`.
  * 14 caracteres iguais são recusados.
* Duplicidade comparada pelo valor normalizado, compatível com MySQL e SQLite. Duplicidade simultânea devolve 422 em `cnpj`.
* Casos de referência: `12.345.678/0001-95` e `12.ABC.345/01DE-35` válidos; `12.345.678/0001-90` e `11.111.111/1111-11` inválidos.

### 2. Formulário

Refaça `FacilityFormView` em quatro seções, na ordem do template:

1. **Dados da Instituição:** nome, tipo de unidade (dois botões de opção: Matriz e Filial, sem nenhum marcado por padrão), CNPJ, razão social, alvará e inscrição.
2. **Localização e Endereço:** CEP, endereço, complemento, bairro, cidade e UF.
3. **Contato e Comunicação:** telefone, WhatsApp, e-mail e responsável técnico.
4. **Capacidade e Operação:** capacidade de leitos e status.

Regras:

* **Obrigatório só o nome**, como hoje. Os asteriscos do template nos demais campos não valem: unidades antigas precisam continuar salvando sem esses dados.
* **Máscaras:** CNPJ `00.000.000/0000-00` (aceita letras), CEP com `maskZip`, telefone e WhatsApp com `maskPhoneBR`. Crie `maskCnpj` em `mask.ts` se não existir.
* O formulário mostra o erro de CNPJ inválido antes de enviar (`isValidCnpj` no módulo `facilities`). A API continua sendo a autoridade.
* **UF:** select com as 27 unidades federativas (o template lista só 9), em uma constante do módulo `facilities`.
* **Status:** mantenha `active` e `inactive`, rotulados como "Ativa" e "Inativa". Não crie o status "Em implantação" do template.
* **Leitos:** só o número, sem cálculo de ocupação.
* **Textos de ajuda:** use os do template quando fizerem sentido, mas troque "localização por mapa" por algo como "Endereço usado no painel SOS e em emergências".
* **Rodapé de ações:** **Cancelar** e **Salvar instituição**, fixo no fim da tela como no template, com o texto "Os dados ficam disponíveis para a equipe autorizada".
* Mantenha os estados de carregamento, erro de carga com **Tentar novamente**, erros de validação por campo traduzidos e toast de sucesso.
* O mesmo formulário serve para criar e editar, com título "Nova instituição" ou "Editar instituição".

### 3. Endereço no SOS

Em `SosFacilityAddress`, inclua complemento e bairro na exibição e no texto copiado, quando preenchidos.

### 4. Vínculo de alas

Na tela da unidade, o admin vincula e desvincula alas sem sair do formulário. A tela de alas não muda.

* **Opções:** `GET /facilities/wing-options?facility_id=` (somente `admin`) retorna as alas **ativas** sem unidade e as alas da unidade informada, com `linked` e `in_use`.
  * `in_use`: residentes `active`, `leave`, `hospitalized` e `pre_admission` (`ResidentStatus::keepsWing()`) e funcionários `active`.
  * Não mantêm a ala: demais status de residente, funcionários inativos e qualquer registro com soft delete.
* **Gravação:** `attach_wing_ids` (criar e editar) e `detach_wing_ids` (editar) vão no mesmo `POST`/`PUT` da unidade, numa transação.
  * Só vincula ala ativa e sem unidade, que não esteja em uso.
  * Só desvincula ala da própria unidade que não esteja em uso. Ao desvincular, `facility_id` fica `null`.
  * Ao vincular ou desvincular, o `wing_id` de residentes e funcionários que não mantêm a ala é limpo na mesma transação.
  * Ala indisponível no momento de salvar devolve 422 em `attach_wing_ids` ou `detach_wing_ids`. A tela recarrega as opções e descarta as mudanças pendentes.
* **Tela:** card "Alas" com busca (`AutocompleteInput`) das alas disponíveis e lista das vinculadas. Ala em uso aparece sem ação de remover.
* Não vincula ala de outra unidade: para mudar de unidade, desvincule antes.

### Testes

* **Pest:** criar, editar e ler a unidade com todos os campos novos; unidade criada só com o nome; valores inválidos de `unit_type` e `bed_capacity` (0 e 1001) recusados; usuário não admin continua sem criar ou editar; vincular e desvincular alas; recusa de ala de outra unidade, inativa ou em uso; não admin sem acesso a `wing-options`; regra `Cnpj` nos casos de referência, alfanumérico em minúsculas e campo ausente; normalização com espaços; CNPJ só com pontuação recusado sem apagar o valor salvo; duplicidade simultânea devolve 422 em `cnpj`; uso da ala por status (`leave`, `hospitalized`, `pre_admission` bloqueiam; `discharged`, `transferred`, `deceased` e soft delete não); limpeza do `wing_id` ao vincular e ao desvincular, inclusive referências de outra unidade.
* **Vitest:** as quatro seções; payload com os campos novos ao criar e editar; só o nome obrigatório; máscaras de CNPJ, CEP, telefone e WhatsApp; 27 UFs; tipo de unidade sem valor padrão; complemento e bairro no endereço do SOS e no texto copiado; vincular e desvincular alas no payload; ala em uso sem remover; erro 422 recarrega as opções; `isValidCnpj` com os casos de referência; erro de CNPJ inválido no campo sem chamar a API.

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] Uma unidade antiga abre e salva sem preencher os campos novos.
* [ ] O formulário funciona em 360 px sem rolagem horizontal, com áreas de toque de pelo menos 44 px.
* [ ] Nenhum texto fica fora dos catálogos `pt-BR` e `en`.

### O que NÃO fazer nesta tarefa

* Não implemente o botão **Buscar** CEP nem chame serviços externos.
* Não use mapas nem geolocalização.
* Não crie o status "Em implantação" nem regras para Matriz e Filial (por exemplo, "apenas uma matriz").
* Não calcule ocupação nem altere relatórios.
* Não altere a tela de alas nem vincule ala que pertence a outra unidade.
* Não altere a lista de unidades nem as regras de acesso.
* Não bloqueie ala inativa na edição de residente ou funcionário; isso fica para outra tarefa.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-712-facility-form`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: expand the facility registration form`. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
