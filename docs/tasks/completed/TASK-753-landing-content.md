# TASK-753 — Página inicial: o que o sistema faz e o que ele resolve

**Status:** Concluída (na `develop`: `dbf5919`, `52e6064` e `ac79089`; publicada em produção em `ac79089`).\
**Branch:** `feature/TASK-753-landing-content`, que ficou em `dbf5919`: o restante do trabalho entrou direto na `develop`.\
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
| Topo | Título sobre o problema, subtítulo sobre como o produto reúne as informações, botão **Começar** para a documentação pública e link secundário para o GitHub quando configurado. **Acessar Portal** fica na navegação. |
| Problema e solução | Comparativo visual **Antes / Com o KindCareSenior**, com exemplos da rotina. É o destino de **Como ajuda**. |
| Principais recursos | Quatro cards curtos sobre continuidade do cuidado, medicação, alimentação e organização da equipe. |
| Comunidade | Convite para casas de repouso, profissionais e familiares compartilharem necessidades e testarem melhorias. Para colaboradores, link para `CONTRIBUTING.md` quando acessível. Canais, avatares e instituições usuárias entram quando houver fontes públicas confirmadas. |
| Rodapé | Documentação, changelog, licença e redes sociais conforme disponibilidade. Privacidade e termos entram pelas rotas das TASK-754a e TASK-754b. |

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

## Decisões

1. **Design:** A) construir a página no código primeiro, escolhida. B) aguardar a referência do Stitch. Depois do código pronto, uma captura da página (desktop e celular) vai para o Google Stitch, que propõe melhorias e ideias de design. A proposta aprovada é aplicada sobre o código existente, sem mudar os textos nem os destinos dos links desta task.
2. **Estrelas do GitHub:** A) mostrar apenas o link configurado, escolhida. B) obter a contagem via integração futura. A landing não consulta a API do GitHub.
3. **Ação principal e documentação:** A) manter a entrada no sistema como ação principal até a TASK-755, escolhida. Com o template da decisão 6, os botões se chamam **Entrar** (cabeçalho) e **Entrar no sistema** (topo). B) aguardar a página pública. O link **Documentação** no menu e o botão **Começar** serão tratados com a rota pública.
4. **Comunidade:** A) usar as issues quando houver URL configurada, escolhida. B) usar um canal oficial quando existir. Ocultar a seção e seu atalho sem URL. O checkout contém `CONTRIBUTING.md`, mas o acesso público ao guia e a disponibilidade de licença, changelog e redes sociais ficam para confirmação.
5. **Recursos:** emergência fica fora dos quatro destaques para manter o foco nas rotinas diárias.
6. **Referência visual:** `tmp/pages/home-nova.template.html` (Google Stitch, a partir da captura da página). A home segue o template: cabeçalho fixo com **Funcionalidades**, **Na prática**, seletor de idioma com bandeira e **Entrar**; topo com **Entrar no sistema** e **Ver como funciona**; comparativo em dois cards; quatro recursos em grade 2×2; rodapé com marca, Privacidade, Termos e copyright. Adaptações:
   - idiomas vêm de `SUPPORTED_LOCALES` (português e inglês); o espanhol do template não existe no sistema;
   - o seletor de idioma mostra só a bandeira, em SVG (`modules/landing/assets/`), porque emojis de bandeira não aparecem no Windows; o nome do idioma fica no `aria-label` e no `title`;
   - a marca usa o `BrandMark` do app, não o coração do template;
   - cores, raios e fonte vêm dos tokens do `@theme`;
   - "ocorrências" (card de prontuário) virou "histórico de saúde", porque o sistema não registra ocorrências;
   - GitHub e Comunidade continuam condicionados a `VITE_REPOSITORY_URL`; Privacidade e Termos seguem como texto até a TASK-754a/754b;
   - o celular não tem menu: abaixo de 400 px o cabeçalho esconde o ícone de "Entrar" e a seta do idioma, e abaixo de 360 px o nome da marca encolhe, para não ficar encoberto.

## Escopo por arquivo

- `LandingView.vue`: comparativo, cards, seletor de idioma no menu para desktop e celular e ação de comunidade condicionada à configuração.
- `messages.ts`: textos em português e inglês, com foco no cuidado. Retirar as menções a código aberto e software livre do conteúdo da landing enquanto a licença não estiver definida.
- `LandingView.test.ts`: validar título, três itens por lado do comparativo, quatro benefícios, troca de idioma e estados da comunidade.

## Testes

- Rodar os testes da landing, a varredura de textos e a paridade de idiomas.
- Conferir o layout em 360 px e no desktop. Verificar os destinos dos links com e sem URL do repositório.

## Critérios de aceite

- [x] O topo apresenta o problema da casa de repouso e explica como o produto ajuda.
- [x] O comparativo usa situações reais da rotina e recursos existentes.
- [x] A página mostra quatro cards de benefícios, com textos em português e inglês.
- [x] Os links e destinos existentes funcionam no desktop e no celular. Destinos indisponíveis ficam ocultos.
- [x] Comunidade e rodapé exibem apenas informações confirmadas.
- [x] Os testes da landing e a paridade dos catálogos passam.

## Fora do escopo

- Implementar as páginas das TASK-754a, TASK-754b ou TASK-755.
- Criar canais de comunidade, publicar o repositório ou escolher a licença.
- Alterar as telas autenticadas ou o login.
