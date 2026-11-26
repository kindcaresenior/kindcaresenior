// Setup global dos testes (Vitest).
//
// Instala o vue-i18n em TODOS os testes que usam `mount` do
// `@vue/test-utils` — o VTU concatena `config.global.plugins` com os
// plugins passados no próprio `mount`, então nenhum teste precisa ser
// editado para passar a ter `t()` disponível.
//
// Two guarantees for the whole suite:
//  1. the locale is fixed in PT-BR (there are text assertions in Portuguese
//     and the suite must not depend on the browser's localStorage);
//  2. every test starts in PT-BR, so a test that switches the language
//     cannot leak into the next one (the instance is shared per file).
import { beforeEach } from "vitest";
import { config } from "@vue/test-utils";
import { DEFAULT_LOCALE } from "@/i18n";
import { setTestLocale, testI18n } from "./i18n";

config.global.plugins = [testI18n];

beforeEach(() => {
  setTestLocale(DEFAULT_LOCALE);
});
