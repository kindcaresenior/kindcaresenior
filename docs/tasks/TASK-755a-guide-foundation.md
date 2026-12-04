# TASK-755a — Base do guia de uso

**Status:** Planejada, para review. Decisões na [TASK-755](TASK-755-documentation-page.md).\
**Branch:** `feature/TASK-755a-guide-foundation`\
**Referências:** `web/src/modules/help/`, `web/src/router/index.ts`, `web/src/router/access.ts`, `web/src/App.vue`, `web/src/modules/landing/views/LandingView.vue`, `web/src/i18n/catalogs/*/index.ts`.

## Escopo

### Rotas

- `/documentacao` (`name: "documentation"`), com `meta: { requiresAuth: false, allowAuthenticated: true }`. Abre com e sem login, sem o menu do app, com cabeçalho próprio: marca, troca de idioma e **Entrar**, ou **Voltar ao sistema** para quem já está conectado.
- `/ajuda` continua exigindo login e mostra o mesmo guia dentro do app. O texto "Em desenvolvimento" sai.

### Estrutura

Tudo no módulo `help`, com um arquivo por área, para que as áreas sejam escritas em paralelo sem conflito:

```
web/src/modules/help/
  guide/types.ts             formato de uma área
  guide/index.ts             lista ordenada das áreas
  guide/areas/emergency.ts   estrutura e textos (ptBR e en) da área
  components/GuideContent.vue
  views/DocumentationView.vue
  views/HelpView.vue
```

Cada área declara:

- `id` (âncora), ícone e textos: título e para que serve;
- tópicos, cada um com título, a **rota** da tela, os passos e, se houver, dica e imagem com texto alternativo.

**Quem acessa** não é digitado: o componente lê `meta.roles` da rota do tópico e mostra os nomes dos papéis. Assim o guia acompanha o sistema.

`GuideContent` mostra o índice no topo e as áreas com âncora. O link com âncora (`/documentacao#emergencia`) leva à área nas duas páginas. No app, em telas largas, quem rola é o `<main>`, não a janela.

### Área modelo

Emergência completa, em pt-BR e en, para servir de exemplo à 755c. O espaço da imagem fica pronto e vazio até a 755b.

### Links na página inicial

**Documentação** no menu e no rodapé, atrás de uma constante desligada até a 755c terminar. Os botões de entrada não mudam.

## Critérios de aceite e testes

- [ ] `/documentacao` abre com e sem login, sem redirecionar. `/ajuda` sem login continua indo para o login.
- [ ] As duas páginas mostram as mesmas áreas, e `/ajuda` não mostra "Em desenvolvimento".
- [ ] Cada item do índice aponta para uma âncora que existe, e abrir o endereço com âncora leva à área.
- [ ] Um teste percorre todas as áreas e falha se uma rota não existir, se um texto faltar em um idioma ou se uma imagem não tiver texto alternativo.
- [ ] Os papéis exibidos são os de `meta.roles` da rota.
- [ ] O guia não tem link para o repositório.
- [ ] Índice, idioma e imagens funcionam por teclado e em tela de 360 px.
- [ ] Vitest, lint e build passam.
