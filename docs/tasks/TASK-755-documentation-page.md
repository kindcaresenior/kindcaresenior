# TASK-755 — Página pública de Documentação

**Status:** Planejada — aguardando decisões.\
**Branch:** `feature/TASK-755-documentation-page`\
**Depende de:** [TASK-752](completed/TASK-752-landing-fixes.md) (landing). Reaproveitar a configuração de rotas abertas a todos se ela já existir.\
**Referências:** `web/src/modules/landing/views/LandingView.vue` (rodapé), `web/src/modules/help/` (`/ajuda`, "Em desenvolvimento"), `docs/modules/` (`senior-nutri.md`, `reports.md`, `usuarios-e-funcionarios.md`), `README.md`, `ARCHITECTURE.md`.

## Contexto

O rodapé da página inicial tem o link "Documentação", mas a página não existe. A TASK-752 oculta o link até esta task.

**O que já existe:**
- **`/ajuda`:** só para quem está logado, e mostra "Em desenvolvimento".
- **`docs/`:** documentação técnica escrita para quem desenvolve: tasks, módulos, arquitetura e revisões. Não é escrita para quem usa o sistema.

"Documentação" pode querer dizer coisas diferentes, e cada uma muda o escopo. Por isso há decisões a tomar antes.

## Decisões pendentes

1. **Público da página:** **decidido, quem usa o sistema na casa de repouso.** É um guia por área (residentes, medicação, SeniorNutri, emergência, equipe, relatórios) e por papel. A página não traz conteúdo para desenvolvedores nem link para o repositório: esse material continua só no repositório.
2. **Relação com `/ajuda`:**
   - **A.** `/ajuda` passa a mostrar o mesmo guia, dentro do app.
   - **B.** `/ajuda` continua separada (perguntas frequentes e suporte, por exemplo).
   - Recomendação: **A**, para manter uma fonte só.
3. **Onde fica o conteúdo:**
   - **A. Catálogo i18n (recomendada para começar):** o conteúdo fica nos `messages.ts` do módulo, em pt-BR e en.
     - É simples e passa pela varredura de textos fixos.
     - Contra: texto longo no catálogo.
   - **B. Arquivos Markdown por idioma, renderizados no front:**
     - Escrever e manter fica mais fácil.
     - Contra: exige uma dependência nova (um renderizador de Markdown), que precisa de justificativa na PR, como pede o `CONTRIBUTING.md`.
4. **Capturas de tela:** o guia usa ou não imagens das telas. Se usar, só com os dados do `DashboardDataSeeder`, como na TASK-753.

## Escopo (com 2 = A e 3 = A)

### Rota e layout

- `/documentacao` (`name: "documentation"`), aberta a todos com o layout público.
- `/ajuda` passa a mostrar o mesmo conteúdo dentro do app. O texto "Em desenvolvimento" sai.

### Conteúdo (guia de uso)

- **Organização:** uma seção por área, com âncora e índice no topo.
  - Primeiros passos: login, papéis e troca de idioma.
  - Residentes e prontuário.
  - Medicação: prescrição, agenda de doses e farmácia.
  - SeniorNutri.
  - Emergência.
  - Equipe e escala.
  - Relatórios.
- **Em cada seção:** para que serve, quem acessa (os papéis vindos de `meta.roles` das rotas) e os passos principais.
- **Critério:** descrever só o que existe; nada de funcionalidade planejada.
- **Idioma:** pt-BR e en no catálogo do módulo novo `web/src/modules/docs-guide/` (nome a confirmar), com paridade de chaves.

### Links

- Rodapé da página inicial: "Documentação" volta a aparecer, apontando para `/documentacao`.
- Menu da página inicial: avaliar um link "Documentação" no menu, junto com o design da TASK-753.

## Testes (Vitest)

- `/documentacao` abre com e sem login, sem redirecionar.
- O índice lista todas as seções, e cada link aponta para uma âncora que existe.
- A página não tem link para o repositório nem para o GitHub.
- `/ajuda` mostra o guia e não mostra mais "Em desenvolvimento".
- O rodapé da página inicial linka `/documentacao`.
- A paridade de chaves pt-BR × en continua verde.

## Critérios de aceite

- [ ] As decisões acima estão registradas nesta task.
- [ ] `/documentacao` abre para qualquer pessoa e descreve as áreas que existem no sistema.
- [ ] O rodapé da página inicial aponta para a página.
- [ ] `/ajuda` não mostra mais "Em desenvolvimento".

## Fora do escopo

- Documentação de API (OpenAPI/Swagger).
- Busca dentro da documentação.
- Vídeos e tutoriais interativos.
- Política de privacidade e termos de uso ([TASK-754a](TASK-754a-terms-of-use-page.md) e [TASK-754b](TASK-754b-privacy-page.md)).
