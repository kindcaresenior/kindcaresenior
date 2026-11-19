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

Refazer o formulário de unidades a partir do template, incluindo os dados jurídicos, de endereço, de contato e de capacidade que o template pede.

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

### 2. Formulário

Refaça `FacilityFormView` em quatro seções, na ordem do template:

1. **Dados da Instituição:** nome, tipo de unidade (dois botões de opção: Matriz e Filial, sem nenhum marcado por padrão), CNPJ, razão social, alvará e inscrição.
2. **Localização e Endereço:** CEP, endereço, complemento, bairro, cidade e UF.
3. **Contato e Comunicação:** telefone, WhatsApp, e-mail e responsável técnico.
4. **Capacidade e Operação:** capacidade de leitos e status.

Regras:

* **Obrigatório só o nome**, como hoje. Os asteriscos do template nos demais campos não valem: unidades antigas precisam continuar salvando sem esses dados.
* **Máscaras:** CNPJ `00.000.000/0000-00`, CEP com `maskZip`, telefone e WhatsApp com `maskPhoneBR`. Crie `maskCnpj` em `mask.ts` se não existir.
* **UF:** select com as 27 unidades federativas (o template lista só 9), em uma constante do módulo `facilities`.
* **Status:** mantenha `active` e `inactive`, rotulados como "Ativa" e "Inativa". Não crie o status "Em implantação" do template.
* **Leitos:** só o número, sem cálculo de ocupação.
* **Textos de ajuda:** use os do template quando fizerem sentido, mas troque "localização por mapa" por algo como "Endereço usado no painel SOS e em emergências".
* **Rodapé de ações:** **Cancelar** e **Salvar instituição**, fixo no fim da tela como no template, com o texto "Os dados ficam disponíveis para a equipe autorizada".
* Mantenha os estados de carregamento, erro de carga com **Tentar novamente**, erros de validação por campo traduzidos e toast de sucesso.
* O mesmo formulário serve para criar e editar, com título "Nova instituição" ou "Editar instituição".

### 3. Endereço no SOS

Em `SosFacilityAddress`, inclua complemento e bairro na exibição e no texto copiado, quando preenchidos.

### Testes

* **Pest:** criar, editar e ler a unidade com todos os campos novos; unidade criada só com o nome; valores inválidos de `unit_type` e `bed_capacity` (0 e 1001) recusados; usuário não admin continua sem criar ou editar.
* **Vitest:** as quatro seções; payload com os campos novos ao criar e editar; só o nome obrigatório; máscaras de CNPJ, CEP, telefone e WhatsApp; 27 UFs; tipo de unidade sem valor padrão; complemento e bairro no endereço do SOS e no texto copiado.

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
* Não vincule alas à unidade: isso fica em tarefa própria.
* Não altere a lista de unidades nem as regras de acesso.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-712-facility-form`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: expand the facility registration form`. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
