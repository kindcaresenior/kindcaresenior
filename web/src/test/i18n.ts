// Instância de i18n compartilhada pelos testes.
//
// Vive fora do setup file para que qualquer teste possa trocar o idioma e
// reagir (`setTestLocale`) — é a MESMA instância instalada globalmente pelo
// `src/test/setup.ts`, então a troca é visível em qualquer componente
// montado via `@vue/test-utils`.
import {
  DEFAULT_LOCALE,
  createI18nInstance,
  i18n as appI18n,
  type Locale,
} from "@/i18n";

export const testI18n = createI18nInstance(DEFAULT_LOCALE);

export function setTestLocale(locale: Locale): void {
  testI18n.global.locale.value = locale;
  // Stores importam o singleton do app (`@/i18n`) porque não têm componente
  // ativo para `useI18n()`; sem isto, um store traduz com o locale inicial do
  // navegador e o teste quebra em texto em inglês.
  appI18n.global.locale.value = locale;
}
