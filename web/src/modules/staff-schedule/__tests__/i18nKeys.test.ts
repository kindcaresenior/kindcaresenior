import { beforeEach, describe, expect, it } from "vitest";
import { testI18n, setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";
import { BLOCK_TYPES, DAY_KEYS, WEEK_KEYS } from "../constants";

// Trava de regressão (mesma ideia dos outros módulos): uma chave digitada
// errada não quebra o build — a tela mostraria a CHAVE no lugar do texto.
// `locales.test.ts` garante pt-BR × en; este garante código × catálogo.
const NAMESPACE = "staff";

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

const missingIn = (keys: string[]): string[] => keys.filter((key) => !testI18n.global.te(key));

describe("chaves de catálogo citadas no módulo staff-schedule", () => {
  beforeEach(() => setTestLocale(DEFAULT_LOCALE));

  it("toda chave estática citada no código existe em pt-BR e en", () => {
    const keys = staticKeys();

    expect(keys.length).toBeGreaterThan(30);
    expect(missingIn(keys)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(keys)).toEqual([]);
  });

  it("toda chave montada por template literal existe para cada valor", () => {
    const base = "staff.schedule";
    const dynamic = [
      ...DAY_KEYS.flatMap((day) => [`${base}.days.${day}.short`, `${base}.days.${day}.full`]),
      ...BLOCK_TYPES.map((type) => `${base}.blockType.${type}`),
      ...WEEK_KEYS.map((week) => `${base}.week.${week}`),
      ...[1, 2].map((weeks) => `${base}.cycle.weeks.${weeks}`),
      ...["invalidTime", "sameTime", "overlap", "weekOutsideCycle"].map((code) => `${base}.errors.${code}`),
    ];

    expect(missingIn(dynamic)).toEqual([]);

    setTestLocale("en");
    expect(missingIn(dynamic)).toEqual([]);
  });
});
