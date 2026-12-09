# TASK-754a — Página pública de Termos de Uso

**Status:** Implementada — validação local concluída, aguardando revisão.\
**Branch:** `feature/TASK-754a-terms-of-use`\
**Depende de:** TASK-775 (nome Kalea Senior em `common.brand`), TASK-777 (licença AGPL-3.0 publicada).\
**Referências:** [texto sugerido](assets/TASK-754a-terms-draft.md), `web/src/router/index.ts`, `web/src/modules/landing/views/LandingView.vue`, `web/src/modules/home/views/Home.vue`, `web/src/modules/help/views/DocumentationView.vue` (modelo de página pública).

## Escopo

- Criar `/termos` (`name: "terms"`, `meta: { requiresAuth: false, allowAuthenticated: true }`), no mesmo padrão de `/documentacao`: abre para visitantes e usuários logados, sem o shell do app e fora do menu. Atualizar a lista de rotas públicas do `AGENTS.md`.
- Novo módulo `web/src/modules/legal/`, que a TASK-754b também vai usar.
- Mostrar no topo um aviso de **rascunho** enquanto o texto não for a versão final, com a **data da revisão** do texto (a data identifica a revisão que acompanha a versão instalada, não uma "versão vigente" global).
- No rodapé da landing, **Termos de Uso** vira link para `/termos`.
- No rodapé do dashboard, o link sem destino (`href="#"`) **Termos de Serviço** passa a abrir `/termos`, com o texto **Termos de Uso**. Privacidade e Suporte continuam como estão (TASK-754b e outra task).

## Decisões

### D1 — Texto base — **decidida** (08/12/2026)

O texto em português está em [`assets/TASK-754a-terms-draft.md`](assets/TASK-754a-terms-draft.md). Ele partiu da "versão de cima" do rascunho original e já aplica as decisões D1 a D6 e as correções abaixo, conferidas no código em 08/12/2026. A implementação usa esse texto como fonte da versão em português, escreve a versão em inglês a partir dele e confere de novo os papéis nas policies antes de publicar.

As correções ficam registradas aqui para a revisão do PR:

**Papéis (cláusula 3.1)** — descrever o que cada papel faz hoje, não o que está planejado. A implementação confere de novo nas policies antes de escrever:

- `head_nurse` (enfermeiro-chefe): tem as permissões do enfermeiro (`nurse`).
- `doctor` (médico): hoje **não** acessa o prontuário nem a escala de funcionários. Consulta só os contatos e os plantões de emergência (`EmergencyAccessPolicy`). A `StaffShiftPolicy::viewAny` aceita só gestores (`admin`, `nurse`) e equipe (`caregiver`, `nutritionist`, `kitchen`); o comentário da policy ("Anyone but `familiar`") está desatualizado. O texto não promete acesso clínico.
- `familiar`: o papel existe, mas ainda não dá acesso a dados de residentes (portal do familiar, ROADMAP Fase 4). Sai a descrição de vínculo com residentes (2.5 e 3.1).

**Contas (cláusulas 2.4 e 2.5)**

- O administrador pode **desativar** e também **excluir** contas. A exclusão é lógica (`SoftDeletes` em `User`, `DELETE /api/users/{user}`): a conta deixa de existir para o uso, mas os registros e a trilha de auditoria ligados a ela são preservados.
- Contas de familiar: tirar a vinculação a residentes (não existe).

**Isolamento entre instituições (cláusula 4.4)**

- O isolamento é feito pela aplicação, não pelo banco de dados.
- Descrever o isolamento por tipo de dado (cláusula 4.3 do texto). Dados de residentes e clínicos: só a própria instituição, com a exceção da TASK-768a (administrador com a permissão `view closed facility history` consulta o histórico de **instituições encerradas** no relatório de evoluções de enfermagem). Cadastros: o `admin` escolhe a instituição ao listar, criar e alterar usuários e funcionários (TASK-709); nas alas, lista e cria em outra instituição (TASK-741), mas consultar uma ala, alterar e excluir exigem a própria instituição (`WingPolicy`). A cláusula 3.1 remete à 4.3 em vez de prometer isolamento total.
- Auditoria: descrever como aplicada a operações específicas (`RecordAccessed`/`RecordModified` em prontuário, alergias, evoluções e medicamentos). Nem toda leitura ou gravação gera evento: o `StaffShiftController` e a produção da cozinha (`KitchenProductionController`, que devolve restrições alimentares), por exemplo, não emitem. Vale para as cláusulas 5.1 e 8.2.

**Outras correções**

- Tirar o que não existe: exportação/anonimização de dados.
- Linguagem comum no lugar de termos técnicos (`facility_id`, `admin`, "token Bearer", "Laravel Sanctum").
- Pode ficar, porque confere com o código: sessão com validade configurável e compartilhada entre abas (TASK-758c), auditoria de dados sensíveis, controle de acesso por papel.

### D2 — Idioma — **decidida** (08/12/2026)

Textos completos em **pt-BR e em inglês**, ambos nos catálogos e cobertos pelo teste de paridade. O nome do produto entra por `@:{'common.brand'}`. O inglês é a língua de trabalho (redação e revisão); a versão em português é a que vale (D4).

### D3 — Licença — **decidida** (08/12/2026)

**AGPL-3.0-or-later**, publicada pela TASK-777. As cláusulas 2.1 a 2.4 do texto dizem "GNU Affero General Public License, versão 3 ou qualquer versão posterior (AGPL-3.0-or-later)"; a 2.2 fala em código-fonte correspondente da versão modificada. A cláusula de marca diz que a licença cobre o código e não o nome Kalea Senior.

**Destino do link da licença:** o texto oficial em `https://www.gnu.org/licenses/agpl-3.0.html`, que funciona em qualquer instalação. A página mostra também o link **Código-fonte** com o mesmo destino que a TASK-777 usa nos rodapés (`VITE_SOURCE_CODE_URL`, ou `VITE_REPOSITORY_URL` quando a primeira não existe), e o esconde quando nenhuma das duas existe.

### Formato do conteúdo (padrão)

Dados estruturados em TypeScript (seções, cláusulas e listas) nos `messages.ts` do módulo, renderizados por um componente. Sem dependência nova de Markdown e sem `v-html`.

### D4 — Versão que vale — **decidida** (08/12/2026)

Vale a **versão em português**: as vendas são só no Brasil, sob a lei brasileira e com foro no Brasil. Uma cláusula final diz que, em caso de divergência, prevalece o português. Uma futura versão internacional (fork) terá Termos próprios.

### D5 — Partes — **decidida** (08/12/2026)

Hoje o sistema é instalado **no servidor de cada instituição**, que o opera. A página tem duas partes:

1. **Para a instituição que opera o sistema:** software livre fornecido no estado em que se encontra, instituição controladora dos dados (LGPD), responsável pela infraestrutura, pelos backups e pelos registros clínicos; o sistema não substitui o julgamento clínico; licença AGPL-3.0 e marca.
2. **Para quem usa o sistema:** conta pessoal, senha sem compartilhamento, responsabilidade pelo que registra, desativação de contas pelo administrador. A instituição pode completar essas regras com as dela.

O texto não cita empresa, CNPJ nem obrigações de quem vende instalação ou suporte: isso fica num contrato comercial assinado, fora do código. Um modelo SaaS ainda não está decidido; se vier, a empresa passa a operar os dados e precisa de contrato e acordo de tratamento de dados (DPA) próprios, também fora desta página.

### D6 — Aceite — **decidida: B** (08/12/2026)

O texto não afirma um aceite que o sistema não registra. Saíram do rascunho original "ao acessar ou utilizar… declara ter concordado" e "o uso continuado representa concordância"; no texto atual nenhuma cláusula fala em aceite. Os Termos descrevem as condições de uso, e a instituição os apresenta à equipe. O aceite registrado no login fica para uma task futura.

Também saiu "a versão vigente estará sempre disponível…": cada instalação mostra o texto que acompanha a versão do sistema instalada, e uma instalação antiga continua mostrando o texto daquela versão. A cláusula 10.1 do texto diz isso, e a data no topo identifica a revisão mostrada.

## Implementação (08/12/2026)

- Módulo `web/src/modules/legal/`: `messages.ts` (texto pt-BR e en, estrutura `parts[].sections[].clauses[]` com `items`, `rows` e `link`), `constants.ts` (data da revisão, aviso de rascunho, URL da AGPL), `components/LegalPageLayout.vue` (cabeçalho e rodapé públicos, reaproveitáveis pela TASK-754b) e `views/TermsView.vue`.
- O texto segue o asset sem os negritos do Markdown: cada cláusula é texto simples, sem `v-html`. O link da 2.1 vira o botão **Texto oficial da licença**; o rodapé da página traz o **Código-fonte** (`SourceCodeLink`, mesma regra da TASK-777).
- Rodapé do dashboard: **Termos de Serviço** passou a **Termos de Uso** / **Terms of Use**.
- Os testes de catálogo (`locales.test.ts`, `brand.test.ts`) passaram a aceitar listas de objetos no tipo `Messages`.
- Revisão (08/12/2026): a página abre no topo (`window.scrollTo` ao montar, salvo endereço com âncora), porque o roteador não tem `scrollBehavior` e mantinha a rolagem do rodapé de origem; o cabeçalho quebra em duas linhas abaixo de ~360 px, com o seletor de idioma estreito no celular, sem rolagem lateral em 320 px; o logo leva ao dashboard com sessão ("Kalea Senior, painel") e à página inicial sem sessão.

## Critérios de aceite

- [x] Os links **Termos de Uso** da landing e do dashboard abrem `/termos`.
- [x] Visitantes e usuários logados abrem a página sem redirecionamento.
- [x] A página mostra o texto da D1 em pt-BR e en, com o aviso de rascunho e a data da revisão.
- [x] O link da licença abre o texto oficial da AGPL-3.0 em qualquer instalação; o link do código-fonte segue a regra da TASK-777.
- [x] Nenhuma cláusula descreve recurso que o sistema não tem; os papéis, a exclusão de contas, o isolamento por tipo de dado e a auditoria batem com o código.
- [x] Testes de navegação, de paridade de idiomas e do nome (`brand.test.ts`) passam.

**Fora do escopo:** política de privacidade (TASK-754b), aceite obrigatório no login, revisão jurídica por advogado.
