## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Frontend**: Vue 3 (Composition API, `<script setup>`) + TypeScript + Vite + Pinia + Vue Router, em `web/`
* **Estilo**: Tailwind CSS v4, com tokens no `@theme` de `web/src/style.css`
* **Internacionalização**: vue-i18n, catálogos `pt-BR` e `en`
* **Testes**: Vitest (`npm run test`)
* **Backend**: Laravel 13, em `api/`; esta tarefa adiciona apenas o endpoint de contatos por residente

Pressupostos já resolvidos (não refaça, não questione): a API da **TASK-705** e as telas da **TASK-706**, incluindo a rota `/sos`, os botões SOS do menu lateral e do menu móvel e as regras de papel. Respeite estritamente o `AGENTS.md`, principalmente as seções de rotas, i18n e código compartilhado.

**Dependência:** as TASK-705 e TASK-706 precisam estar na base da branch.

**Fonte da verdade:** este documento. `tmp/pages/sos/sos.template.html` (desktop) e `tmp/pages/sos/sos.mobile.html` (celular) são a referência visual, conforme a seção **Referência visual**. Se houver divergência, siga este documento e aponte-a na entrega.

**Código de referência (siga estes padrões):**

* `web/src/modules/emergency/views/EmergencySosView.vue`: página que esta tarefa evolui
* `web/src/modules/emergency/store.ts`, `domain.ts`, `constants.ts`, `messages.ts`
* `web/src/modules/emergency/components/`: `OnCallNowCard`, `ContactActions`, `ContactCard`
* `web/src/shared/composables/useToast.ts`

## Tarefa: TASK-707 — SOS Emergency Panel

### Objetivo

Transformar `/sos` em um painel de resposta rápida: em uma emergência, a pessoa encontra primeiro quem acionar, liga com um toque, aciona a ambulância principal e localiza os contatos da família de um residente específico.

O painel é **somente leitura**. Ele não grava nada e não registra que alguém ligou.

### Rota e acesso

Mantenha a rota `/sos` (`emergency-sos`) e os botões SOS como estão. Os papéis não mudam: `admin`, `head_nurse`, `nurse`, `caregiver` e `doctor`. Nenhum papel vê ações de criar, editar ou excluir nesta tela.

### Ordem do painel

| # | Bloco | Origem dos dados |
|---|---|---|
| 1 | Médico de plantão agora e próximos plantões | `GET /on-call-shifts/current` e `GET /on-call-shifts` |
| 2 | Ambulância principal | `GET /emergency-contacts` |
| 3 | Números públicos | Constantes no frontend |
| 4 | Outros contatos | `GET /emergency-contacts` |
| 5 | Contatos por residente | `GET /emergency-contacts/resident-contacts` e `GET /emergency-contacts` |

No celular, a ordem é a mesma, em uma coluna. No desktop, os blocos de plantão e ambulância podem ficar em duas colunas, mantendo o médico em primeiro lugar.

### Regras por bloco

**3. Números públicos**

* Defina `PUBLIC_EMERGENCY_NUMBERS` em `constants.ts`: SAMU `192`, Bombeiros `193` e Defesa Civil `199`. Exiba um card compacto para cada número, abaixo dos contatos principais.
* Use links `tel:` com `telHref`.
* Este bloco **não depende de rede**: aparece de imediato, inclusive durante o carregamento e quando todas as chamadas falham.

**1. Plantão**

* Dê prioridade visual ao médico de plantão vigente. Reutilize `OnCallNowCard` ou suas partes, adaptando seus estados para esta tela.
* Quando não houver plantão vigente, não exiba o card do médico nem o alerta de ausência nesse espaço. Os próximos plantões continuam visíveis quando existirem; erros de carregamento continuam visíveis com opção de tentar novamente.

**2. Ambulância principal**

* Crie `primaryAmbulance(contacts)` em `domain.ts`: tipo `ambulance`, `resident_id === null`, menor `sos_priority`. Em empate, vale a ordem da API.
* Mostre nome, ordem de acionamento, `response_time_notes`, `contract_notes`, **Ligar** e **WhatsApp**.
* Sem ambulância, mostre uma mensagem curta que lembra o SAMU. Para `admin` e `head_nurse`, inclua um link para `emergency-contact-new`.

**4. Outros contatos**

* Liste os contatos em ordem de `sos_priority`, mantendo a ordem da API dentro de cada prioridade. Só entram contatos sem vínculo (`resident_id === null`), que valem para todos; os vinculados ficam no bloco 5.
* Exclua a ambulância principal e o contato do plantão vigente (`currentShift.emergency_contact_id`), para não repetir quem já está em destaque.
* Use filtros por tipo com contagem, calculada sobre esta lista.
* Crie um componente compacto, `SosContactRow`: ícone do tipo, nome, tipo, ordem de acionamento, selo de vínculo com residente, telefone formatado, **Ligar** e **WhatsApp** quando houver número.
* Inclua **Ver todos os contatos**, que abre `emergency-contacts`.

**5. Contatos por residente**

* Crie `GET /api/emergency-contacts/resident-contacts`, com a mesma autorização de leitura dos contatos de emergência. Ele retorna `id`, `name`, `room`, `age`, `emergency_contact_name` e `emergency_contact_phone`, ordenados por nome.
* Liste somente residentes da unidade do usuário, com `status` `active`, que tenham nome e telefone de emergência na ficha ou algum contato vinculado.
* Use `AutocompleteInput` com busca a partir de 3 caracteres, sem diferenciar acentos ou maiúsculas. Cada opção mostra nome, quarto e idade, para distinguir residentes com o mesmo nome. Nenhum contato aparece antes da seleção.
* Ao selecionar o residente, mostre primeiro o contato principal da ficha e depois todos os contatos vinculados a ele, de qualquer tipo (família, ambulância, hospital ou médico particular), sem repetir a mesma pessoa com o mesmo telefone.
* Contato vinculado aparece somente para o residente dele. Médico vinculado é exibido como **Médico particular**.

### Estados e falhas

* Cada bloco carrega e falha sozinho. A falha de um não pode esconder os outros, e os blocos com erro oferecem **Tentar novamente**.
* Reaproveite as mensagens existentes quando servirem. Textos novos ficam em `emergency.sos`, em `pt-BR` e `en`.

### Referência visual

Use os templates para hierarquia e espaçamento. Recrie tudo como componentes Vue, sem copiar o HTML, e ignore o menu e a barra superior deles.

| Elemento do template | O que fazer |
|---|---|
| SAMU, Bombeiros e Defesa Civil | Implementar |
| Médico de plantão com vigência, Ligar e WhatsApp | Implementar com `OnCallNowCard` |
| Ambulância contratada | Implementar com os dados reais; a chegada e o contrato vêm dos campos de texto do contato |
| Endereço e **Copiar endereço** | Pendência: fica para outra tarefa |
| Outros contatos com filtros | Implementar |
| Distância em km, "Suporte UTI Móvel", "Sobreaviso", "Tutor Responsável", "Diretoria Clínica" | Ignorar: não existem na API |

### Testes (Vitest)

* `domain.test.ts`: `primaryAmbulance` e lista de outros contatos sem repetições.
* `EmergencySosView.test.ts`:
  * números públicos visíveis durante a carga e com todas as chamadas falhando;
  * falha isolada de contatos e plantão;
  * ausência de ambulância e ocultação do card do médico quando não houver plantão vigente, mantendo próximos plantões quando existirem;
  * nenhuma ação de gestão de contato para todos os papéis;
  * busca por residente exibindo apenas os contatos do residente selecionado, de qualquer tipo;
  * contato vinculado fora de **Outros contatos**;
* `EmergencyContactTest.php`: contatos por residente limitados à unidade do usuário, aos papéis de leitura e a residentes ativos, incluindo residente que só tem contato vinculado;
* `i18nKeys.test.ts`: novas chaves em `pt-BR` e `en`.

### Critérios de aceite

* [ ] `npm run test`, `npm run lint` e `npm run build` passam em `web/`.
* [ ] O link para o 192 aparece antes de qualquer resposta da API e continua disponível com a API fora do ar.
* [ ] Os blocos disponíveis aparecem na ordem definida, em 360 px sem rolagem horizontal e no desktop; sem plantão vigente, o card do médico não aparece.
* [ ] Áreas de toque têm pelo menos 44 px.
* [ ] `admin`, `head_nurse`, `nurse`, `caregiver` e `doctor` usam o painel sem nenhuma chamada recusada.
* [ ] Nenhuma chamada `POST`, `PUT`, `PATCH` ou `DELETE` sai desta tela.
* [ ] O mesmo contato não aparece nos destaques e em **Outros contatos**.
* [ ] A busca encontra um residente ativo e mostra somente os contatos dele.
* [ ] Nenhum texto fica fora dos catálogos.

### O que NÃO fazer nesta tarefa

* Não altere `api/` além do endpoint de contatos por residente. Se faltar algo na API, aponte na entrega.
* Não registre acionamentos nem afirme que ligações são gravadas ou auditadas.
* Não implemente residentes em alerta, checklist de remoção ou registro de intercorrência (TASK-708).
* Não exiba o endereço da unidade: é uma pendência do módulo.
* Não use geolocalização, mapas ou cálculo de distância.
* Não crie botão que ligue sozinho ou confirmação antes de ligar: o link `tel:` já passa pelo aparelho.
* Não invente cores: use os tokens de `web/src/style.css`.
* Não adicione dependências.

### Entrega

Trabalhe na branch `feature/TASK-707-sos-panel`. Prepare as alterações para commit seguindo Conventional Commits (`feat: add SOS emergency panel`) e aguarde aprovação antes de commitar, fazer push ou abrir o PR. Na entrega, informe o que foi testado no navegador e o que ficou só em testes automatizados.
