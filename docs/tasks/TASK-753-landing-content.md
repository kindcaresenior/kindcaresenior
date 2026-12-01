# TASK-753 — Página inicial: o que o sistema faz e o que ele resolve

**Status:** Planejada — aguardando o design (Stitch) e as decisões abaixo.\
**Branch:** `feature/TASK-753-landing-content`\
**Depende de:** [TASK-752](TASK-752-landing-fixes.md) (botões, rodapé, textos e estrutura `<header>`/`<main>`).\
**Referências:** `web/src/modules/landing/views/LandingView.vue`, `web/src/modules/landing/messages.ts`, `web/src/i18n/index.ts` (`useLocale`, `locales`, `setLocale`), `web/src/modules/settings/SettingsView.vue` (seletor de idioma atual), `web/src/router/index.ts` (módulos existentes), `api/database/seeders/DashboardDataSeeder.php` (dados de demonstração), `web/public/images/`.

## Direção da página

A landing apresenta o KindCareSenior para casas de repouso. O primeiro contato deve explicar como o produto ajuda quando informações do residente ficam dispersas entre papel, planilhas e trocas de turno. Recursos, documentação e comunidade vêm a seguir.

O que existe hoje no app, conferido pelas rotas e pelos módulos de `web/src/modules/`:

| Área | O que existe |
|---|---|
| Residentes | Cadastro, prontuário com alergias, registros de saúde, sinais vitais e antropometria |
| Enfermagem | Evoluções de enfermagem e histórico |
| Medicação | Prescrições, agenda de doses, doses "se necessário", farmácia com estoque, entradas e locais de armazenamento |
| SeniorNutri | Nutrição clínica (prescrição de dieta), cozinha e registro de refeições e hidratação pelo cuidador |
| Emergência | Acionamento e contatos de emergência do residente |
| Equipe | Funcionários, usuários com papel de acesso e escala da equipe |
| Relatórios | Evolução do residente, evoluções de enfermagem, ocupação, adesão à medicação, estoque, movimentações de estoque e nutrição |
| Instituição | Várias unidades e alas, com os dados de cada unidade separados |
| Idioma | Português e inglês |

## Estrutura aprovada

| Seção | Conteúdo |
|---|---|
| Topo | Título sobre o problema, subtítulo sobre como o produto reúne as informações, botão **Começar** para a documentação pública e link secundário para o GitHub com a contagem de estrelas quando disponível. **Acessar Portal** fica na navegação. |
| Problema e solução | Comparativo visual **Antes / Com o KindCareSenior**, com exemplos da rotina. É o destino de **Sobre o projeto**. |
| Principais recursos | Quatro cards curtos sobre continuidade do cuidado, medicação, alimentação e organização da equipe. |
| Comunidade | Convite para casas de repouso, profissionais e familiares compartilharem necessidades e testarem melhorias. Para colaboradores, link para `CONTRIBUTING.md` quando acessível. Canais, avatares e instituições usuárias entram quando houver fontes públicas confirmadas. |
| Rodapé | Documentação, changelog, licença e redes sociais conforme disponibilidade. Privacidade e termos entram pelas rotas da TASK-754. |

### Conteúdo para o design

**Título sugerido:** Cuidado em dia, em todos os turnos.

**Subtítulo sugerido:** Reúna prontuário, medicação, alimentação e escala da equipe em um só lugar, para que cada turno saiba o que foi feito e o que ainda precisa de atenção.

| Antes | Com o KindCareSenior |
|---|---|
| Anotações do turno espalhadas entre papel e planilhas | Evoluções, sinais vitais e histórico no prontuário do residente |
| Dúvida sobre quais doses já foram administradas | Agenda com doses pendentes e registro da administração |
| Dieta e hidratação acompanhadas em controles separados | Prescrição de dieta, mapa da cozinha e registros de refeições e hidratação |

Cards propostos:

- **Continue o cuidado a cada turno:** consulte o histórico e as evoluções do residente.
- **Acompanhe doses e estoque:** veja o que está programado, o que já foi administrado e quando o estoque precisa de atenção.
- **Acompanhe alimentação e hidratação:** conecte prescrição de dieta, cozinha e registros do cuidador.
- **Organize a equipe e as unidades:** consulte escalas, alas e relatórios da rotina.

## Dependências e decisões abertas

- Anexar a referência visual aprovada do Stitch antes da implementação. Se o design usar captura do produto, usar dados de demonstração, com texto alternativo traduzido.
- Usar a URL do repositório configurada pela TASK-751. Mostrar a contagem de estrelas somente quando houver uma fonte pública disponível. Uma falha na contagem preserva o link configurado.
- **Começar** depende da rota pública da TASK-755. Até ela existir, o topo pode usar **Acessar Portal** como ação principal.
- Confirmar canais oficiais de comunidade, redes sociais, changelog e licença efetivamente adotada antes de publicar os respectivos links. Exibir usuários ou instituições somente com autorização para divulgação.

## Critérios de aceite

- [ ] O topo apresenta o problema da casa de repouso e explica como o produto ajuda.
- [ ] O comparativo usa situações reais da rotina e recursos existentes.
- [ ] A página mostra quatro cards de benefícios, com textos em português e inglês.
- [ ] Os links e destinos existentes funcionam no desktop e no celular. Destinos indisponíveis ficam ocultos.
- [ ] Comunidade e rodapé exibem apenas informações confirmadas.
- [ ] Os testes da landing e a paridade dos catálogos passam.

## Fora do escopo

- Implementar as páginas da TASK-754 ou da TASK-755.
- Criar canais de comunidade, publicar o repositório ou escolher a licença.
- Alterar as telas autenticadas ou o login.
