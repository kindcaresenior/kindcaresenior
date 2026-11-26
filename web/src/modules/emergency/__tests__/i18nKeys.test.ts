import { beforeEach, describe, expect, it } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";
import { CONTACT_TYPES, SOS_PRIORITIES } from "../constants";

// Uma chave digitada errada não quebra o build: a tela mostraria a CHAVE.
const NAMESPACE = "emergency";

const sources = import.meta.glob<string>("../**/*.{vue,ts}", {
  query: "?raw",
  import: "default",
  eager: true,
});

function staticKeys(): string[] {
  const pattern = new RegExp(`["'\`](${NAMESPACE}\\.[A-Za-z0-9_.]+)["'\`]`, "g");

  return [
    ...new Set(
      Object.entries(sources)
        .filter(([path]) => !/\.(test|spec)\.ts$/.test(path) && !path.endsWith("messages.ts"))
        .flatMap(([, source]) => source.match(pattern) ?? [])
        .map((match) => match.slice(1, -1)),
    ),
  ];
}

const missingIn = (keys: string[]) => keys.filter((key) => !testI18n.global.te(key));

describe("chaves de catálogo do módulo emergency", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(50);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });

  it("toda chave dinâmica existe para cada valor", () => {
    const errorCodes = [
      "nameRequired",
      "crmRequired",
      "crmFormat",
      "phoneRequired",
      "phoneDigits",
      "whatsappDigits",
      "residentRequired",
      "residentSelect",
      "emailInvalid",
      "doctorRequired",
      "startRequired",
      "endRequired",
      "endAfterStart",
      "tooLong",
      "overlap",
    ];
    const dynamic = [
      ...CONTACT_TYPES.flatMap((type) => [`emergency.types.${type}`, `emergency.filters.${type}`]),
      "emergency.filters.all",
      ...["all", "general", "linked"].map((scope) => `emergency.scopes.${scope}`),
      ...SOS_PRIORITIES.flatMap((p) => [`emergency.priorities.${p}`, `emergency.priorityHints.${p}`]),
      ...errorCodes.map((code) => `emergency.errors.${code}`),
    ];

    expect(missingIn(dynamic)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(dynamic)).toEqual([]);
  });
});
