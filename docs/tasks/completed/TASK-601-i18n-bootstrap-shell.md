# TASK-601

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS v4, em `web/`
- **Testes**: Pest (backend), Vitest (frontend)
- **i18n**: `vue-i18n` 11, `legacy: false`

Esta é a **primeira** das 7 fases da migração de idioma do frontend (plano completo em [`TASK-600-i18n-frontend.md`](TASK-600-i18n-frontend.md)). As fases seguintes (602–607) partem desta base — não pule para elas sem ela.

Pressupostos já resolvidos (não refaça, não questione):

- A API é **English-only** (AGENTS.md): enums, mensagens de erro e validação vêm em inglês. O idioma é estado do frontend.
- Locale padrão do produto é **pt-BR**; o usuário pode trocar o idioma em tempo de execução.
- `web/src/i18n/` não existe ainda — `vue-i18n` está no `package.json` mas não registrado em `main.ts`.
- Rotas: `/` é a landing pública (sem shell), `/login` é pública, e o shell (`AppLayout` + `AppTopbar` + `AppSidebar`) vive atrás de `meta.requiresAuth`. O item ativo do menu é derivado da rota — nenhuma página declara o próprio nav.

## Objetivo

Instalar a infraestrutura de `vue-i18n` (instância, catálogos, detecção/persistência do locale, `document.documentElement.lang`), registrá-la em `main.ts`, instalar um **seletor de idioma** no `AppTopbar` e migrar o texto do **shell** (sidebar, bottom nav, drawer móvel, toasts, modais) para os catálogos. Nenhum texto de tela (módulos) entra nesta fase.

## Escopo

1. **Dependência**: `vue-i18n@^11` em `web/package.json` (já instalada nesta branch; confirme a versão no lockfile).

2. **`web/src/i18n/index.ts`**:
   - `createI18n({ legacy: false, globalInjection: true, locale, fallbackLocale: "pt-BR" })`
   - `DEFAULT_LOCALE`, `SUPPORTED_LOCALES` (`pt-BR`, `en`), `type Locale`
   - `detectInitialLocale()` — `localStorage` → `navigator.languages`/`language` → default
   - `setLocale()` persistindo em `localStorage` (chave `kindcare-locale`) e ignorando locale não suportado
   - `installI18n(app)` — registra o plugin e sincroniza `document.documentElement.lang`
   - `useLocale()` — `{ t, locale, locales, setLocale }`

3. **Catálogos**: `web/src/i18n/catalogs/{pt-BR,en}/` com um `index.ts` raiz que espalha os namespaces (`export const messages = { ...common }`) e `common.ts` com o texto do shell (nav, breadcrumbs, ações, estados, roles, sidebar, toasts, modais). **Toda chave nova precisa existir nos dois idiomas.**

4. **`main.ts`**: `installI18n(app)` antes do `mount`.

5. **Seletor de idioma** no `AppTopbar`: `<select data-test="locale-select">` alimentado por `SUPPORTED_LOCALES`, que troca o idioma sem reload.

6. **Shell migrado**: `AppSidebar.vue`, `SidebarNavItem.vue`, `AppTopbar.vue`, `AppBottomNav.vue`, `MobileSecondaryMenu.vue`, `AppToastContainer.vue`, `AppModal.vue`, `AppConfirmDialog.vue`, `AutocompleteInput.vue`.
   - `NavItem.label` passa a ser `labelKey`; o texto é resolvido com `t()` no item. O `id` do submenu deriva do **último segmento da chave** (não do texto traduzido), para ser estável entre idiomas.

7. **Testes**: i18n instalado em todos os `mount` via `src/test/setup.ts` (o VTU concatena `config.global.plugins`), com locale resetado em PT-BR antes de cada teste; `setupFiles` em `vite.config.ts`. Cobrir: paridade de chaves pt-BR/en, detecção/persistência de locale, e o seletor trocando o idioma do shell sem remontar componente.

## Critérios de Aceite

- [x] Trocar o idioma no seletor muda sidebar, bottom nav, toasts e modais **sem reload** e sem remount
- [x] Idioma persiste entre recarregamentos; locale não suportado cai no default
- [x] `document.documentElement.lang` acompanha o idioma ativo
- [ ] `npm run test` passa sem editar nenhum teste existente para instalar o i18n — **parcialmente bloqueado por dívida pré-existente**: `npm run test` roda 491 testes verdes e 9 vermelhos, todos em `components/__tests__/MobileNav.test.ts`. Eles exigem o hamburger `button[aria-label="Abrir menu"]`, que foi removido de propósito em `898a44f fix: remove hamburger menu topbar` — commit **anterior** ao bootstrap do i18n (`9bf3a7b`), que nunca atualizou o spec. Nenhum teste foi editado para instalar o i18n.
- [x] `npm run lint` e `npm run build` passam
- [x] Nenhum texto do shell continua como literal em `.vue`

## O que NÃO fazer nesta tarefa

- Não traduzir telas de módulo (residentes, medicações, usuários, funcionários, home) — são TASK-603 a TASK-606
- Não mexer na API: sem `Accept-Language`, sem i18n em `api/`, sem valor de enum traduzido
- Não traduzir a landing pública (`/`) nem o `LoginView` neste momento
- Não criar store de locale no Pinia se `src/i18n/index.ts` já resolve — evita ciclo de import
- Não remover nem renomear os testes existentes de `MobileNav` (ver TASK-607 para as falhas pré-existentes)

## Entrega

Um único PR com o título `TASK-601: i18n bootstrap (vue-i18n, shell e seletor de idioma)`.

branch: `feat/i18n` (branch única para a série; commits separados por fase)