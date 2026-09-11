# TASK-FIX-MOBILE-NAV-002

## Correção de navegação Mobile, Menu Hamburger, SOS e Overflow — KindCareSenior

**Projeto:** `KindCareSenior`

**Diretório:** `web/`

**Branch:**

```text
fix/TASK-FIX-MOBILE-NAV-002-mobile-navigation
```

---

# 1. Objetivo

Corrigir problemas identificados na experiência mobile do KindCareSenior, principalmente nas resoluções de **360px e inferiores**, sem alterar a experiência visual ou funcional do desktop.

Os problemas observados são:

- botão hamburger do `AppTopbar` sem funcionalidade;
- menu de navegação inacessível pelo hamburger;
- existência de dois mecanismos de menu mobile sem integração adequada;
- ausência do botão compacto de emergência/SOS no menu mobile;
- conteúdo cortado horizontalmente em viewport de `360px`;
- elementos do header ultrapassando a largura disponível;
- necessidade de garantir que o menu secundário seja compartilhado entre hamburger e `Mais`.

A correção deve complementar a `TASK-FIX-MOBILE-RESPONSIVE-001`, respeitando suas regras de responsividade e preservação do desktop.

---

# 2. Escopo

Esta task deve concentrar-se nos seguintes componentes:

```text
web/src/

components/
├── AppLayout.vue
├── AppSidebar.vue
├── AppTopbar.vue
└── AppBottomNav.vue

views/
└── UserListView.vue / EmployeeListView.vue
   ou demais views que apresentem overflow comprovado
```

O agente deve primeiro verificar os componentes existentes antes de criar novos.

**Não criar uma nova arquitetura mobile paralela.**

---

# 3. Regra principal — preservação do Desktop

Esta é uma correção **mobile-first**, mas o desktop existente deve permanecer inalterado.

Breakpoints:

```text
MOBILE
< 768px

DESKTOP
>= 768px
```

No desktop:

```text
Sidebar existente
Topbar existente
Layout existente
Navegação existente
```

devem continuar funcionando como atualmente.

A regra é:

```text
Mobile
↓
corrigir/adaptar

Desktop
↓
preservar
```

Não fazer redesign do desktop.

---

# 4. Problema atual — Hamburger

Atualmente existe um botão hamburger no `AppTopbar` mobile, porém ele não possui comportamento funcional.

O botão visual:

```text
☰
```

deve deixar de ser apenas decorativo.

### Comportamento esperado

Ao tocar no hamburger:

```text
hamburger
    ↓
abre menu secundário mobile
```

O menu deve possuir:

- animação/transition adequada;
- overlay;
- fechamento pelo botão de fechar;
- fechamento ao tocar no overlay;
- fechamento após navegação;
- suporte a `Escape`, quando aplicável;
- foco/acessibilidade adequada;
- não gerar scroll horizontal.

---

# 5. Não criar uma segunda navegação independente

A aplicação já possui `AppBottomNav`.

Ela deve continuar sendo a **navegação primária mobile**:

```text
┌───────────────────────────────┐
│                               │
│          CONTEÚDO             │
│                               │
├───────────────────────────────┤
│ Início │ Residentes │ Meds │  │
│ Escalas │ Mais                  │
└───────────────────────────────┘
```

Isso segue a arquitetura definida anteriormente para mobile.

### Regra

O hamburger **não deve criar uma nova lista independente de rotas**.

O menu aberto pelo hamburger e o menu aberto pelo item `Mais` devem utilizar **a mesma fonte de navegação secundária**.

Exemplo:

```text
             Mobile secondary menu
                     │
             ┌───────┴───────┐
             │               │
         Hamburger          Mais
```

Ambos devem abrir o mesmo componente/estado de menu, ou uma abstração compartilhada equivalente.

Não duplicar:

```text
HamburgerMenu.vue
+
MaisMenu.vue
```

com duas listas diferentes de rotas.

---

# 6. Menu secundário Mobile

O menu deve concentrar funcionalidades administrativas/secundárias.

Utilizar as rotas já existentes.

Exemplo:

```text
Mais

────────────────────

👤 Funcionários

🔐 Usuários

📊 Relatórios

🏥 Instituição

⚙️ Configurações

🚪 Sair
```

A lista real deve ser derivada da estrutura de navegação existente e das permissões atuais.

**Não criar novas rotas.**

As regras de permissão existentes devem continuar sendo respeitadas.

---

# 7. Botão de Emergência / SOS

O menu secundário mobile deve possuir o botão compacto de emergência.

Utilizar como referência o componente aprovado:

```html
<!-- Sidebar Base: Emergência Compact Button -->
<div class="flex flex-col items-center gap-3 w-full px-2">
  <button
    aria-label="Botão de Emergência"
    class="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 active:scale-95 flex flex-col items-center justify-center transition-all shadow-xs group"
    title="Botão de Emergência"
    type="button"
  >
    <span class="material-symbols-outlined text-xl text-rose-600 animate-pulse">
      emergency
    </span>
    <span
      class="text-[9px] font-bold text-rose-700 tracking-tight leading-none"
    >
      SOS
    </span>
  </button>
</div>
```

### Requisitos

O botão deve:

- permanecer visualmente destacado;
- utilizar o ícone `emergency` existente;
- apresentar `SOS`;
- possuir `aria-label`;
- possuir `title`;
- possuir área de toque adequada;
- preservar a ação de emergência existente;
- não criar uma nova regra de negócio;
- não criar uma nova rota sem necessidade.

### Importante

Não simplesmente copiar o botão desktop atual.

O desktop pode continuar com seu comportamento/visual atual.

O botão compacto é uma **adaptação mobile**.

---

# 8. Relação entre Sidebar Desktop e Mobile

A Sidebar desktop deve continuar existindo normalmente a partir de `768px`.

```text
< 768px
→ Sidebar desktop escondida

>= 768px
→ Sidebar desktop existente
```

A task anterior estabelece explicitamente que a Sidebar não deve aparecer no mobile e que a Bottom Navigation é a navegação principal.

Portanto:

**Não transformar a Sidebar desktop em uma sidebar permanente no mobile.**

O menu mobile deve ser uma experiência própria e adaptada.

---

# 9. AppTopbar Mobile

Auditar o `AppTopbar`.

Em `360px`, o header deve caber integralmente na viewport.

Estrutura esperada:

```text
┌──────────────────────────────┐
│ ☰  Funcionários       🔍  🔔 │
└──────────────────────────────┘
```

Dependendo das ações existentes, o layout deve se adaptar sem cortes.

### Requisitos

O header deve:

- ocupar `w-full`;
- possuir `min-w-0` onde necessário;
- permitir que títulos longos sejam truncados/quebrados adequadamente;
- impedir que ações ultrapassem a viewport;
- manter áreas de toque adequadas;
- manter o hamburger funcional;
- preservar o layout desktop.

Evitar `whitespace-nowrap` quando ele causar overflow.

---

# 10. Overflow em 360px

O screenshot de referência demonstra conteúdo sendo cortado na lateral direita.

A correção deve identificar a **causa real**.

Investigar:

```text
width
min-width
max-width
w-screen
min-w-*
flex
grid
gap
padding
margin
position
absolute
fixed
overflow
whitespace-nowrap
```

Conforme a task de responsividade existente, deve-se priorizar `min-w-0` em containers flexíveis quando necessário.

### Proibido

Não resolver simplesmente com:

```css
overflow-x-hidden
```

no shell/app inteiro.

A regra existente explicitamente proíbe utilizar essa abordagem para esconder o problema.

---

# 11. EmployeeListView / UserListView

A tela de Funcionários apresentada no screenshot deve ser validada especificamente em:

```text
320px
360px
375px
390px
414px
430px
```

Auditar:

- título;
- descrição;
- botão `Novo Funcionário`;
- campo de busca;
- botão `Filtros`;
- cards;
- nomes longos;
- e-mails longos;
- cargos;
- status;
- ações.

Utilizar quando necessário:

```text
w-full
max-w-full
min-w-0
break-words
truncate
```

`truncate` somente onde fizer sentido.

Não utilizar `break-all` indiscriminadamente.

---

# 12. Botões Mobile

Botões devem adaptar-se à largura disponível.

Exemplo:

```text
mobile:

┌────────────────────────────┐
│    + Novo Funcionário      │
└────────────────────────────┘
```

Quando necessário utilizar:

```text
w-full
```

e permitir:

```text
flex-col
```

ou:

```text
flex-wrap
```

sem modificar o comportamento desktop.

A task de responsividade determina que botões mobile devem permitir empilhamento/wrap e manter área de toque adequada.

---

# 13. Bottom Navigation

Validar o `AppBottomNav`.

Deve:

- aparecer somente em mobile;
- permanecer fixa;
- respeitar safe-area;
- possuir cinco itens;
- indicar item ativo;
- não possuir overflow;
- continuar utilizando as rotas existentes.

Itens:

```text
Início
Residentes
Medicamentos
Escalas
Mais
```

---

# 14. Safe Area

Garantir que a Bottom Navigation respeite:

```css
env(safe-area-inset-bottom)
```

ou equivalente compatível com a arquitetura atual.

O conteúdo também deve possuir espaço inferior suficiente para não ficar escondido atrás da navegação.

Essa regra já faz parte da especificação mobile existente.

---

# 15. Estado do menu

Evitar estados duplicados e inconsistentes.

Preferir uma fonte única de verdade.

Exemplo conceitual:

```ts
const isMobileMenuOpen = ref(false);
```

ou um mecanismo equivalente já utilizado pelo projeto.

O estado deve permitir:

```text
hamburger
    ↓
open

Mais
    ↓
open

overlay
    ↓
close

navigation
    ↓
close

Escape
    ↓
close
```

Não criar dois estados independentes que possam deixar um menu visualmente aberto enquanto o outro considera o menu fechado.

---

# 16. Acessibilidade

O hamburger deve possuir:

```html
aria-label="Abrir menu"
```

e estado apropriado, por exemplo:

```html
:aria-expanded="isOpen"
```

quando aplicável.

O botão de fechar deve possuir `aria-label`.

O botão SOS deve manter:

```html
aria-label="Botão de Emergência"
```

e:

```html
title="Botão de Emergência"
```

---

# 17. Viewports obrigatórias

Testar no mínimo:

```text
320px
360px
375px
390px
414px
430px
768px
1024px
1280px
1440px
```

Prioridade:

```text
360px
375px
430px
```

A especificação original também estabelece essas viewports como obrigatórias para validação.

---

# 18. Teste objetivo de Overflow

Para cada tela crítica, verificar:

```js
document.documentElement.scrollWidth;
document.documentElement.clientWidth;
```

Esperado:

```text
scrollWidth <= clientWidth
```

Principalmente em:

```text
360px
375px
430px
```

Não basta validar apenas visualmente.

---

# 19. Testes funcionais

Após a implementação validar:

### Hamburger

- [ ] abre menu;
- [ ] fecha menu;
- [ ] overlay fecha menu;
- [ ] `Escape` fecha menu;
- [ ] navegação fecha menu;
- [ ] hamburger possui estado acessível.

### Mais

- [ ] abre o mesmo menu secundário;
- [ ] não duplica rotas;
- [ ] respeita permissões;
- [ ] navegação funciona.

### SOS

- [ ] botão aparece no menu mobile;
- [ ] visual compacto correto;
- [ ] ação existente continua funcionando;
- [ ] acessibilidade preservada.

### Bottom Navigation

- [ ] cinco itens;
- [ ] item ativo correto;
- [ ] rotas corretas;
- [ ] safe-area;
- [ ] nenhuma sobreposição indevida.

### Layout

- [ ] 320px sem overflow;
- [ ] 360px sem overflow;
- [ ] 375px sem overflow;
- [ ] 390px sem overflow;
- [ ] 414px sem overflow;
- [ ] 430px sem overflow.

---

# 20. Testes de não regressão Desktop

Validar:

```text
768px
1024px
1280px
1440px
```

Confirmar:

- [ ] Sidebar continua funcionando;
- [ ] Topbar permanece visualmente consistente;
- [ ] tabelas continuam funcionando;
- [ ] layout desktop não foi redesenhado;
- [ ] grids existentes permanecem;
- [ ] ações desktop permanecem;
- [ ] botão de emergência desktop permanece funcional;
- [ ] nenhuma funcionalidade desktop foi removida.

A regra de preservação do desktop é obrigatória.

---

# 21. Arquivos a investigar primeiro

Prioridade:

```text
web/src/App.vue

web/src/components/AppLayout.vue
web/src/components/AppSidebar.vue
web/src/components/AppTopbar.vue
web/src/components/AppBottomNav.vue
```

Depois:

```text
web/src/views/EmployeeListView.vue
web/src/views/UserListView.vue
```

e qualquer componente compartilhado identificado como causa do overflow.

**Não alterar uma view individual se o problema estiver no shell compartilhado.**

A arquitetura existente recomenda corrigir a origem compartilhada quando o mesmo problema aparece em múltiplas telas.

---

# 22. Restrições

Não:

- criar `MobileApp.vue`;
- criar uma segunda aplicação mobile;
- duplicar páginas inteiras;
- duplicar listas de navegação;
- criar novas rotas;
- alterar APIs;
- alterar regras de negócio;
- alterar permissões;
- remover a Bottom Navigation;
- substituir a Sidebar desktop;
- redesenhar o desktop;
- usar `overflow-x-hidden` como solução genérica;
- adicionar `max-w-[420px]`;
- adicionar larguras fixas desnecessárias;
- introduzir novas dependências sem necessidade.

Essas restrições seguem diretamente o contrato estabelecido pela task de responsividade.

---

# 23. Critérios de aceite

## Mobile

- [ ] Hamburger funciona.
- [ ] Hamburger abre o menu secundário.
- [ ] `Mais` abre o mesmo menu secundário.
- [ ] Não existem duas fontes independentes de navegação secundária.
- [ ] Menu respeita permissões.
- [ ] Menu pode ser fechado.
- [ ] SOS aparece no menu mobile.
- [ ] SOS possui acessibilidade adequada.
- [ ] Bottom Navigation continua funcionando.
- [ ] Bottom Navigation continua sendo a navegação primária.
- [ ] Bottom Navigation respeita safe-area.
- [ ] Conteúdo não fica escondido atrás da Bottom Navigation.
- [ ] Funcionários funciona em 360px.
- [ ] Nenhum overflow horizontal em 320px.
- [ ] Nenhum overflow horizontal em 360px.
- [ ] Nenhum overflow horizontal em 375px.
- [ ] Nenhum overflow horizontal em 390px.
- [ ] Nenhum overflow horizontal em 414px.
- [ ] Nenhum overflow horizontal em 430px.
- [ ] Textos longos não quebram o layout.
- [ ] Inputs respeitam a viewport.
- [ ] Botões respeitam a viewport.

## Desktop

- [ ] Sidebar permanece funcionando.
- [ ] Topbar permanece funcionando.
- [ ] Layout permanece visualmente consistente.
- [ ] Nenhuma funcionalidade desktop foi removida.
- [ ] Nenhuma regra de negócio foi alterada.
- [ ] Nenhuma permissão foi alterada.
- [ ] Botão de emergência desktop permanece funcional.

## Qualidade

- [ ] `npm run lint` passa.
- [ ] `npm run test` passa.
- [ ] Não foi usado `overflow-x-hidden` como correção genérica.
- [ ] Não foi introduzido shell artificial de `420px`.
- [ ] Não foram criadas rotas duplicadas.
- [ ] Não foram duplicadas estruturas de navegação.
- [ ] Componentes compartilhados foram reutilizados.
- [ ] Testes existentes continuam passando.

---

# 24. Entrega

Ao finalizar, apresentar:

## Arquivos modificados

Listar todos os arquivos.

Exemplo:

```text
App.vue
AppTopbar.vue
AppBottomNav.vue
AppSidebar.vue
EmployeeListView.vue
...
```

## Problemas encontrados

Para cada problema:

```text
AppTopbar
→ hamburger sem handler

AppSidebar
→ navegação desktop não possui equivalente mobile

AppBottomNav
→ menu Mais não compartilhava estado com hamburger

EmployeeListView
→ elemento X causando overflow em 360px
```

## Soluções

Explicar cada correção.

## Navegação Mobile

Informar:

- funcionamento do hamburger;
- funcionamento do `Mais`;
- menu compartilhado;
- itens disponíveis;
- permissões;
- estado ativo;
- fechamento;
- SOS;
- integração com rotas;
- safe-area.

## Preservação Desktop

Informar explicitamente quais alterações ficaram limitadas a:

```text
< 768px
```

e como o comportamento:

```text
>= 768px
```

foi preservado.

## Testes

Informar:

```text
npm run lint
PASS/FAIL

npm run test
PASS/FAIL
```

E:

```text
320px
360px
375px
390px
414px
430px
768px
1024px
1280px
1440px
```

---

# REGRA FINAL

Esta task deve produzir:

```text
                         KindCareSenior
                               │
                 ┌─────────────┴─────────────┐
                 │                           │
              MOBILE                      DESKTOP
              < 768px                    >= 768px
                 │                           │
        ┌────────┴────────┐                  │
        │                 │                  │
 Bottom Navigation   Menu secundário       Sidebar
        │                 │                  │
        │           Hamburger / Mais        │
        │                 │                  │
        │                 SOS                │
        │                                    │
        └── mesma aplicação / mesmas rotas ──┘
```

**O mobile deve ser adaptado, não comprimido.**

**O hamburger não pode continuar sendo um elemento decorativo.**

**`Mais` e hamburger não podem criar duas navegações diferentes.**

**O SOS deve estar disponível no menu mobile.**

**Nenhum conteúdo pode ultrapassar a viewport de 360px.**

**Desktop deve permanecer como está.**
