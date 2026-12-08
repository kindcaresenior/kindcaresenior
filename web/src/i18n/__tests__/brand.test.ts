// O nome do produto vem só de `common.brand` (TASK-775). As mensagens que o
// citam usam a referência `@:{'common.brand'}`, que o vue-i18n resolve sozinho.
// Este teste garante que toda referência vira o nome em todos os idiomas, sem
// depender de parâmetro passado pela tela.
import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES, createI18nInstance } from "@/i18n";
import { messages as ptBR } from "@/i18n/catalogs/pt-BR";

type Messages = { [key: string]: string | string[] | Messages };

function keysCitingBrand(source: Messages | string[], prefix = ""): string[] {
  return Object.entries(source).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") return value.includes("@:{'common.brand'}") ? [path] : [];
    return keysCitingBrand(value, path);
  });
}

const BRAND_KEYS = keysCitingBrand(ptBR as Messages);

describe("product name", () => {
  it("is cited by the expected messages", () => {
    expect(BRAND_KEYS).toEqual(expect.arrayContaining([
      "landing.comparison.after",
      "landing.footer.copyright",
      "home.dashboard.footerCopyright",
      "help.description",
      "help.homePage",
      "help.guide.areas.gettingStarted.topics.signIn.imageAlt",
    ]));
  });

  it.each(SUPPORTED_LOCALES.map((option) => option.code))("renders in every message that cites it (%s)", (locale) => {
    const { t } = createI18nInstance(locale).global;
    const brand = t("common.brand");

    expect(brand).toBe("Kalea Senior");
    for (const key of BRAND_KEYS) {
      const text = t(key, { year: 2026 });
      expect(text, key).toContain(brand);
      expect(text, key).not.toMatch(/@:|common\.brand|\{/);
    }
  });
});
