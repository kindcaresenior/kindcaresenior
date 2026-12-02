# TASK-752 — Página inicial: links mortos, botão principal, textos e acessibilidade

**Status:** Concluída (mergeada na `develop`, `01c9642`, no mesmo commit da TASK-751; publicada em produção junto com a TASK-753).\
**Branch:** `fix/TASK-751-landing-repository-url` (as duas tasks mexem nos mesmos arquivos da página inicial e saem juntas).\
**Depende de:** [TASK-751](TASK-751-landing-repository-url.md) (os links do GitHub só aparecem quando `VITE_REPOSITORY_URL` está definida).\
**Referências:** `web/src/modules/landing/views/LandingView.vue`, `web/src/modules/landing/messages.ts`, `web/src/modules/landing/__tests__/LandingView.test.ts`, `web/index.html`, `web/vite.config.ts`, `web/.env.example`, `deploy/web/deploy.sh`, `web/public/android-chrome-512x512.png`.

## Contexto

A página inicial pública (`/`) tem problemas pequenos que não dependem de design novo:

1. **Links mortos no rodapé:** "Documentação", "Privacidade" e "Termos de Uso" usam `href="#"` e só levam ao topo da página. As páginas ainda não existem; elas serão criadas pela [TASK-754](../TASK-754-privacy-and-terms-pages.md) (Privacidade e Termos) e pela [TASK-755](../TASK-755-documentation-page.md) (Documentação).
2. **Botão principal errado no topo:** o botão principal (`btn-primary`) era "Ver no GitHub", e "Acessar Portal" era o secundário (`btn-outline`). Com a TASK-751, o GitHub só aparece quando há URL do repositório; sem ela, o topo ficaria apenas com um botão secundário.
3. **"Sobre o Projeto" não leva a um "sobre":** o link do menu aponta para `#sobre`, que é o bloco "Software livre, feito pela comunidade". **Fica para a [TASK-753](../TASK-753-landing-content.md)**, que cria a seção "Sobre o projeto" e troca esse bloco por uma seção discreta de comunidade.
4. **Promessa que o sistema não cumpre:** o card "Segurança" fala em "monitoramento em tempo real" e "tranquilidade total". O sistema não tem atualização em tempo real: não há WebSocket nem broadcast. O que existe é o módulo de emergência (acionamento e contatos), os alertas de estoque de medicamentos e o acesso por papel.
5. **Acessibilidade:**
   - o botão do menu do celular (`.nav-toggle`) não informa se o menu está aberto (`aria-expanded`) nem qual menu controla (`aria-controls`);
   - a página não tem `<header>` nem `<main>`: tudo é `<nav>`, `<section>` e `<footer>` soltos dentro de uma `<div>`.
6. **Sem descrição para busca e compartilhamento:** `web/index.html` só tem `<title>`. Faltam a `meta description` e as tags Open Graph, que montam a prévia quando o link é compartilhado.

## Escopo

### Botões do topo da página

- "Acessar Portal" passa a ser sempre o botão principal (`btn-primary`) e vem primeiro.
- "Ver no GitHub" vira o secundário (`btn-outline`) e só aparece com `VITE_REPOSITORY_URL` definida (TASK-751).

### Rodapé

- **Ocultar** os links "Documentação", "Privacidade" e "Termos de Uso" até as páginas existirem. Nenhum link pode apontar para `#`.
  - As chaves (`landing.footer.docs`, `privacy` e `terms`) ficam no catálogo, porque a TASK-754 e a TASK-755 as reaproveitam.
  - Deixe um comentário no template apontando para essas tasks.
- O rodapé fica com marca, copyright e, quando houver URL do repositório, o link do GitHub (TASK-751).

### Texto do card "Segurança"

- Trocar `landing.features.safety.text` por uma descrição do que existe (módulo `emergency`, `MedicationStockAlert` e acesso por papel). Texto adotado:
  - **pt-BR:** "Acione ajuda com os contatos do residente à mão, acompanhe alertas de estoque e controle o acesso por papel."
  - **en:** "Call for help with resident contacts at hand, track medication stock alerts, and manage access by role."
- Revisar os outros dois cards pelo mesmo critério e ajustar só o que não existir no sistema:
  - "Gestão Clínica" está fiel ao sistema e não muda.
  - "Organização" prometia "escalas inteligentes" e "gestão de tarefas diárias", que o sistema não tem. Texto adotado:
    - **pt-BR:** "Escalas e plantões da equipe, relatórios gerenciais e alimentação acompanhada por residente."
    - **en:** "Team schedules and on-call shifts, management reports, and per-resident nutrition tracking."

### Acessibilidade

- `.nav-toggle`:
  - ganha `aria-expanded` ligado a `mobileMenuOpen`;
  - ganha `aria-controls` apontando para o `id` do menu do celular.
- Estrutura da página:
  - a barra de navegação fica dentro de `<header>`;
  - topo da página, funcionalidades e bloco "Software livre" ficam dentro de `<main>`;
  - o rodapé continua `<footer>`.
- Não muda o visual: confira que as classes e o layout continuam iguais em 360 px e no desktop.

### `web/index.html`

- **`<meta name="description">`:** usar o subtítulo do topo, resumido, em pt-BR, o idioma padrão do `index.html`.
- **Open Graph:** `og:title`, `og:description` e `og:type` (`website`) ficam fixos no `index.html`.
- **`og:url` e `og:image` absolutos (decisão: opção A).** As prévias (WhatsApp, Facebook, LinkedIn) não aceitam endereço relativo, e o domínio muda por ambiente:
  - nova variável `VITE_PUBLIC_URL` (endereço público do site), declarada em `vite-env.d.ts` e comentada em `web/.env.example`;
  - um plugin pequeno em `web/vite.config.ts` injeta `og:url` (`<VITE_PUBLIC_URL>/`) e `og:image` (`<VITE_PUBLIC_URL>/android-chrome-512x512.png`, imagem quadrada); sem a variável, as duas tags não são geradas, em vez de sair um valor relativo ou provisório;
  - `deploy/web/deploy.sh` passa `VITE_PUBLIC_URL` ao build, com padrão `https://$WEB_DOMAIN`; documentado em `deploy/README.md` e `deploy/deploy.env.example`.
- O `index.html` é o mesmo para todas as rotas da SPA, então a descrição também aparece no `/login`. Isso é aceitável.
- **Idioma fixo:** esses textos ficam fixos em pt-BR, como o `<title>`. O `index.html` está fora do vue-i18n e da varredura de textos fixos.

## Testes (Vitest)

- O botão principal do topo é "Acessar Portal" (`btn-primary`) e leva a `login`.
- Nenhum link da página usa `href="#"`.
- O rodapé não mostra "Documentação", "Privacidade" nem "Termos de Uso" enquanto as páginas não existem.
- `.nav-toggle`:
  - `aria-expanded` começa `false` e vira `true` ao abrir o menu;
  - `aria-controls` aponta para o menu do celular.
- A página tem um `<header>` e um `<main>`.
- O card "Segurança" não fala em tempo real: teste o texto em pt-BR.
- Seletor exato `a[href='#']`: âncoras como `#funcionalidades` continuam válidas.
- `og:url`/`og:image`: conferir o `dist/index.html` com e sem `VITE_PUBLIC_URL` (o build não tem teste automatizado).
- A paridade de chaves pt-BR × en continua verde (`locales.test.ts`).

## Critérios de aceite

- [x] "Acessar Portal" é sempre o botão principal do topo da página.
- [x] Nenhum link da página inicial leva a `#` ou a uma página que não existe.
- [x] Os cards descrevem só o que o sistema faz.
- [x] O menu do celular informa se está aberto, e a página tem `<header>` e `<main>`.
- [x] `index.html` tem descrição e tags Open Graph, com `og:url` e `og:image` absolutos quando `VITE_PUBLIC_URL` está definida.

## Fora do escopo

- Novas seções, imagens e mais cards de funcionalidades ([TASK-753](../TASK-753-landing-content.md)).
- Menu, seção "Sobre o projeto" e bloco "Software livre" (TASK-753).
- Páginas de privacidade e termos de uso ([TASK-754](../TASK-754-privacy-and-terms-pages.md)) e de documentação ([TASK-755](../TASK-755-documentation-page.md)).
- Seletor de idioma na página inicial (TASK-753).
- "Código aberto" e "open-source" no subtítulo do topo e no bloco "Software livre": dependem de o repositório ser público (TASK-751, fora do escopo) e são revistos na TASK-753.
