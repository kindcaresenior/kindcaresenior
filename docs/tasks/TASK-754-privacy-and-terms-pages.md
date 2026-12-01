# TASK-754 — Páginas públicas de Privacidade e Termos de Uso

**Status:** Planejada — aguardando decisões e o conteúdo jurídico.\
**Branch:** `feature/TASK-754-privacy-and-terms`\
**Depende de:** [TASK-752](TASK-752-landing-fixes.md) (os links do rodapé ficam ocultos até esta task).\
**Referências:** `web/src/router/index.ts` (`beforeEach`), `web/src/router/access.ts`, `web/src/App.vue` (`showShell`), `web/src/modules/landing/views/LandingView.vue` (rodapé), `web/src/modules/auth/` (tela de login), `LICENSING.md`, `AGENTS.md` (seção "Frontend routing").

## Contexto

O rodapé da página inicial tem "Privacidade" e "Termos de Uso", mas as páginas não existem: hoje os links apontam para `#`, e a TASK-752 os oculta até esta task.

Há dois obstáculos além de escrever o conteúdo.

### 1. Uma pessoa logada não consegue abrir uma página pública

O `router.beforeEach` manda para `/dashboard` qualquer rota sem `meta.requiresAuth` quando o usuário está logado. Por isso a própria página inicial (`/`) não abre para quem está logado. A política de privacidade e os termos precisam abrir para todos: visitante, usuário logado e quem está na tela de login.

O `AGENTS.md` descreve só **duas classes de rota**: as públicas, que redirecionam quem está logado, e as autenticadas. Esta task cria uma **terceira classe**: as **abertas a todos**.

### 2. O conteúdo é jurídico

- **Dados sensíveis:** o sistema guarda dados de saúde de idosos, que são dados pessoais sensíveis pela LGPD (art. 11).
- **Quem responde pelos dados:** a política precisa dizer isso com exatidão (o controlador, o encarregado e o contato), e essa resposta depende de como o sistema é oferecido.
- **Os termos dependem da licença:** a licença do código ainda não foi escolhida; o `LICENSING.md` só compara MIT e AGPLv3.

**Não cabe ao agente escrever o texto final.** Ele pode montar um rascunho com a estrutura, marcado como rascunho, para revisão jurídica.

## Decisões pendentes

1. **Modelo de oferta:**
   - **A.** Cada instituição instala o seu próprio sistema. A instituição é a controladora, e a página do projeto explica isso.
   - **B.** Uma instância hospedada pelo projeto (o deploy em `deploy/`). Nesse caso o projeto, ou quem o mantém, é o operador ou o controlador.
   - Muda quem aparece como responsável e o contato.
2. **Controlador e encarregado:** nome e contato do controlador e do encarregado (DPO).
3. **Licença do código:** MIT ou AGPLv3 (`LICENSING.md`). Os termos citam a licença escolhida.
4. **Quem aprova o texto:** quem faz a revisão jurídica antes da publicação.
5. **Com ou sem o menu do app:** para quem está logado, a página abre fora do menu do app (como a página inicial) ou dentro dele. Recomendação: **fora do menu**, com o mesmo layout para todos.

## Escopo

### Roteamento: rotas abertas a todos

- Nova marca de rota `meta: { requiresAuth: false, openToAll: true }`.
- `beforeEach`: não redirecionar para `/dashboard` uma rota `openToAll`, com ou sem login.
- `App.vue` (`showShell`): rotas `openToAll` não usam o menu do app, conforme a decisão 5.
- **Rotas:**
  - `/privacidade` (`name: "privacy"`);
  - `/termos` (`name: "terms"`).
- **`AGENTS.md`:** documentar a terceira classe na seção "Frontend routing", com o motivo. Hoje o texto diz "do not blur this boundary", então a mudança precisa estar explícita.

### Layout das páginas públicas

- Um layout simples, reutilizável e sem login: marca com link para `/`, título, data da última atualização, conteúdo e rodapé.
- **Reaproveitar o rodapé:** extrair o rodapé da página inicial para um componente, usado pela página inicial e pelas páginas novas.
- **Onde fica:** num módulo novo, `web/src/modules/legal/`, com `views/`, `messages.ts` e `__tests__/`.

### Conteúdo

- **Política de privacidade (estrutura do rascunho):**
  - quem é o controlador e como falar com o encarregado;
  - quais dados o sistema trata: usuários, funcionários e residentes, incluindo dados de saúde;
  - para que os dados são usados e com que base legal;
  - quem acessa os dados: o acesso é por papel, cada unidade só vê os próprios dados, e há registro dos acessos ao prontuário;
  - por quanto tempo os dados ficam guardados;
  - direitos do titular e como pedi-los;
  - armazenamento local: o sistema guarda no navegador só o token de sessão e o idioma (`localStorage`); não há cookies de rastreamento nem analytics;
  - data da última atualização.
- **Termos de uso (estrutura do rascunho):**
  - o que é o sistema e para quem;
  - a licença do código;
  - as responsabilidades de quem usa, por exemplo a conferência clínica, já que o sistema não substitui o julgamento profissional;
  - limitação de responsabilidade;
  - mudanças nos termos;
  - contato.
- **Idioma:** pt-BR e en, no catálogo do módulo, com paridade de chaves.
  - Se o texto jurídico só existir em português, a versão em inglês diz que a versão válida é a em português. Registrar essa decisão aqui.
- **Rascunho visível:** enquanto não houver aprovação jurídica, a página mostra um aviso visível de **rascunho**, vindo do catálogo. Ele só sai quando o texto for aprovado.

### Links

- Rodapé da página inicial: "Privacidade" e "Termos de Uso" voltam a aparecer, apontando para `/privacidade` e `/termos` com `RouterLink`.
- Tela de login: links discretos para as duas páginas, abaixo do formulário.

## Testes (Vitest)

- **Roteamento:**
  - `/privacidade` e `/termos` abrem sem login, com login e para todos os papéis, sem redirecionar;
  - `/login` e `/` continuam redirecionando quem está logado para `/dashboard`.
- **Menu do app:** as páginas novas não mostram o menu do app (ou mostram, conforme a decisão 5).
- **Rodapé e login:** o rodapé e a tela de login linkam as duas páginas.
- **Aviso de rascunho:** aparece enquanto a marca de rascunho estiver ligada.
- **Idiomas:** a paridade de chaves pt-BR × en continua verde.

## Critérios de aceite

- [ ] As decisões acima estão registradas nesta task.
- [ ] `/privacidade` e `/termos` abrem para qualquer pessoa, logada ou não.
- [ ] O `AGENTS.md` documenta a classe de rota aberta a todos.
- [ ] O rodapé da página inicial e a tela de login apontam para as páginas.
- [ ] O texto publicado foi aprovado por quem responde pelos dados, ou a página mostra o aviso de rascunho.

## Fora do escopo

- Página de documentação ([TASK-755](TASK-755-documentation-page.md)).
- Aceite dos termos no primeiro login, com registro de versão e data.
- Banner de cookies (não há cookies de rastreamento).
- Fluxo automatizado de pedidos do titular, como exportar ou apagar dados.
