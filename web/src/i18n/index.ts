// Infraestrutura de internacionalização (TASK-600).
//
// Decisões (ver `docs/tasks/TASK-600-i18n-frontend.md`):
// - `legacy: false` (Composition API): todos os componentes do projeto são
//   `<script setup>`, então `useI18n()` funciona sem `i18n: true`.
// - O idioma é estado do FRONTEND (localStorage → atributo `lang` do HTML).
//   A API continua English-only e não recebe nenhum header de idioma.
// - Valores de enum da API permanecem em inglês; só os RÓTULOS são traduzidos
//   e a chave da mensagem é o valor bruto do enum (ex.: `roles.admin`).
// - Criar um idioma novo = 1 pasta em `catalogs/` + 1 linha em
//   `SUPPORTED_LOCALES`.

import { watch } from "vue";
import type { App } from "vue";
import { createI18n, useI18n } from "vue-i18n";
import { messages as enMessages } from "./catalogs/en";
import { messages as ptBRMessages } from "./catalogs/pt-BR";

export const DEFAULT_LOCALE = "pt-BR";
export const LOCALE_STORAGE_KEY = "kindcare-locale";

export type Locale = "pt-BR" | "en";

export interface LocaleOption {
  code: Locale;
  label: string;
}

export const SUPPORTED_LOCALES: LocaleOption[] = [
  { code: "pt-BR", label: "Português (BR)" },
  { code: "en", label: "English" },
];

export function isSupportedLocale(value: unknown): value is Locale {
  return SUPPORTED_LOCALES.some((option) => option.code === value);
}

// Preferência salva > idioma do navegador > padrão do projeto.
// `navigator` não existe em todo ambiente (SSR/testes) — por isso o guard.
export function detectInitialLocale(): Locale {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (isSupportedLocale(stored)) return stored;

  const preferred = navigator?.languages ?? [navigator?.language];
  for (const tag of preferred) {
    const short = tag?.split("-")[0];
    const match = SUPPORTED_LOCALES.find(
      (option) => option.code.toLowerCase() === tag?.toLowerCase() ||
        option.code.split("-")[0].toLowerCase() === short?.toLowerCase(),
    );
    if (match) return match.code;
  }

  return DEFAULT_LOCALE;
}

function buildInstance(locale: Locale) {
  return createI18n({
    legacy: false,
    globalInjection: true,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages: {
      "pt-BR": ptBRMessages,
      en: enMessages,
    },
    // Silencia avisos de chave ausente no console: o teste de paridade
    // (`__tests__/locales.test.ts`) é quem reporta isso, com informação útil.
    missingWarn: false,
    fallbackWarn: false,
  });
}

// O tipo vem do retorno de `buildInstance` (não de `typeof createI18n`) para
// preservar a sobrecarga `legacy: false` — assim `global.locale`/`global.t`
// ficam tipados como `Composer`.
type I18nInstance = ReturnType<typeof buildInstance>;

/**
 * Instância nova. Os testes usam esta função com o locale fixo em PT-BR
 * para continuar determinísticos (há asserts de texto em português).
 */
export function createI18nInstance(locale: Locale = DEFAULT_LOCALE): I18nInstance {
  return buildInstance(locale);
}

/** Instância usada pela aplicação (criada em `main.ts`). */
export const i18n: I18nInstance = buildInstance(detectInitialLocale());

/**
 * Troca o idioma em runtime. `instance` existe para que os testes possam
 * instalar uma instância própria; em produção use o singleton.
 * A persistência e o `<html lang>` são tratados por `installI18n`.
 */
export function setLocale(
  locale: Locale,
  instance: I18nInstance = i18n,
): void {
  if (!isSupportedLocale(locale)) return;
  instance.global.locale.value = locale;
}

function syncDocumentLanguage(locale: string): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

export function installI18n(app: App, instance: I18nInstance = i18n): void {
  app.use(instance);
  syncDocumentLanguage(instance.global.locale.value);

  // Preferência persistida e atributo lang acompanham qualquer troca de
  // idioma (pelo seletor do topbar ou por código).
  watch(
    () => instance.global.locale.value,
    (locale) => {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      syncDocumentLanguage(locale);
    },
  );

  // Another tab changed the language (e.g. the Terms opened from the
  // first-access screen): follow it, so the Terms accepted here are the
  // ones read there (TASK-781b).
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
      if (event.key === LOCALE_STORAGE_KEY && event.newValue && isSupportedLocale(event.newValue)) {
        setLocale(event.newValue, instance);
      }
    });
  }
}

/**
 * Em pt-BR a hora é sempre 24h (23:30). Sem `hourCycle` explícito, alguns
 * navegadores aplicam a preferência de 12h do sistema operacional e mostram
 * "11:30 PM". Só mexe nas opções que formatam hora e que não decidiram o ciclo.
 */
export function withClock<T>(locale: string, options: T): T {
  if (locale !== "pt-BR" || typeof options !== "object" || options === null) return options;
  const o = options as Record<string, unknown>;
  const formatsTime = "hour" in o || "timeStyle" in o;
  if (!formatsTime || "hourCycle" in o || "hour12" in o) return options;
  return { ...o, hourCycle: "h23" } as T;
}

/**
 * Atalho para componentes: `t`/`locale` reativos + troca de idioma.
 * Precisa ser chamado dentro de `<script setup>` (usa `useI18n`).
 */
export function useLocale() {
  const composer = useI18n();
  const d = ((value: unknown, first?: unknown, ...rest: unknown[]) =>
    (composer.d as (...args: unknown[]) => string)(
      value,
      withClock(composer.locale.value, first),
      ...rest,
    )) as typeof composer.d;
  return {
    t: composer.t,
    // `te` (tradução existente?) e `d`/`n` (data/número no idioma ativo) vêm
    // junto porque são o resto da API do vue-i18n que o app usa — e porque a
    // regra da TASK-600 é "formate com o composer, nunca com Intl fixo".
    te: composer.te,
    d,
    n: composer.n,
    locale: composer.locale,
    locales: SUPPORTED_LOCALES,
    // Alterna no locale do próprio composer do componente — funciona também
    // quando o componente está montado com uma instância de i18n de teste.
    setLocale: (code: Locale) => {
      if (isSupportedLocale(code)) composer.locale.value = code;
    },
  };
}

/**
 * Adaptador para funções puras que precisam traduzir (hoje só
 * `shared/errors.ts`). A forma é a interface `Translator`: passar o composer
 * inteiro mantém essas funções testáveis sem instância global e evita
 * montar `{ t, te }` na mão em cada call site.
 */
export function useTranslator() {
  const { t, te } = useI18n();
  return { t, te };
}
