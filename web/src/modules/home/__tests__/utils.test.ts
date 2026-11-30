import { describe, expect, it, vi } from "vitest";
import { activityTitle, activityCategoryKey, formatFeedTime, formatTime, homeAreaFor } from "@/modules/home/utils";
import type { DashboardActivity } from "@/modules/home/api";
import type { Translator } from "@/shared/errors";
import { messages } from "@/i18n/catalogs/pt-BR";

// Catalog-backed translator with the real keys loaded. The labels for the
// `models.*` keys are defined in `modules/home/messages.ts`; a model_type
// missing from that map must NOT leak as a raw class name.
const KNOWN_MODELS: Record<string, boolean> = {
  "App\\Models\\MedicationStockAlert": true,
  "App\\Models\\NutritionalPrescription": true,
  "App\\Models\\HydrationLog": true,
  "App\\Models\\MealIngestionLog": true,
};

const translator: Translator = {
  t: (key: string, named?: Record<string, string | number>) => {
    if (KNOWN_MODELS[key.split(".")[3] ?? ""]) {
      // return a friendly label rather than the class FQCN
      return key.includes("MedicationStockAlert")
        ? "Alerta de estoque"
        : "registro";
    }
    return named?.model ? `Acesso a ${named.model}` : key;
  },
  te: (key: string) => Boolean(KNOWN_MODELS[key.split(".")[3] ?? ""]),
};

/** Traduz com o catálogo PT-BR de verdade (para chaves que não são models). */
function catalogTranslator(): Translator {
  const valueAt = (key: string): unknown =>
    key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        messages,
      );

  return {
    t: (key, named) => {
      const value = valueAt(key);
      if (typeof value !== "string") return key;

      return Object.entries(named ?? {}).reduce(
        (text, [name, replacement]) => text.replace(`{${name}}`, String(replacement)),
        value,
      );
    },
    te: (key) => typeof valueAt(key) === "string",
  };
}

describe("activityTitle", () => {
  it("traz o rótulo amigável para MedicationStockAlert em vez do FQCN", () => {
    const item = {
      action: "view",
      model_type: "App\\Models\\MedicationStockAlert",
    } as DashboardActivity;

    const out = activityTitle(translator, item);
    expect(out).toBe("Acesso a Alerta de estoque");
    expect(out).not.toContain("App\\Models\\MedicationStockAlert");
  });

  it("traz o rótulo amigável para os modelos de nutrição", () => {
    for (const model of [
      "App\\Models\\NutritionalPrescription",
      "App\\Models\\HydrationLog",
      "App\\Models\\MealIngestionLog",
    ]) {
      const item = { action: "create", model_type: model } as DashboardActivity;
      const out = activityTitle(translator, item);
      expect(out).not.toContain("App\\Models\\");
    }
  });

  it("traduz a ação export dos relatórios sem vazar o valor da API", () => {
    const out = activityTitle(catalogTranslator(), {
      action: "export",
      model_type: "report",
    } as DashboardActivity);

    expect(out).toBe("Exportação de Relatório");
    expect(out).not.toContain("export");
  });

  it("classifica MedicationStockAlert como categoria medication", () => {
    expect(
      activityCategoryKey({ model_type: "App\\Models\\MedicationStockAlert" } as DashboardActivity),
    ).toBe("medication");
  });

  it("classifica os modelos de nutrição como categoria clinical", () => {
    for (const model of [
      "App\\Models\\NutritionalPrescription",
      "App\\Models\\HydrationLog",
      "App\\Models\\MealIngestionLog",
    ]) {
      expect(
        activityCategoryKey({ model_type: model } as DashboardActivity),
      ).toBe("clinical");
    }
  });
});

/**
 * `d()` do locale ativo, gravando as opções recebidas: o ponto da regra é
 * quais partes de data/hora são pedidas, não o texto final (que varia por
 * idioma).
 */
function recordingDateFormatter() {
  const calls: Array<Record<string, unknown> | undefined> = [];
  const d = (_date: Date | number | string, opts?: Record<string, unknown>): string => {
    calls.push(opts);
    return "formatted";
  };
  return { d, calls };
}

describe("formatFeedTime", () => {
  it("mostra só a hora quando o registro tem até 24 h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));

    const { d, calls } = recordingDateFormatter();
    const out = formatFeedTime(d, "2026-06-15T11:30:00.000000Z");

    expect(out).toBe("formatted");
    expect(calls).toEqual([{ hour: "2-digit", minute: "2-digit" }]);
    vi.useRealTimers();
  });

  it("mostra data + hora quando o registro passou de 24 h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));

    const { d, calls } = recordingDateFormatter();
    // 01/jan/26 21:15 — bem além de 24 h: a data não pode faltar.
    const out = formatFeedTime(d, "2026-01-01T21:15:00.000000Z");

    expect(out).toBe("formatted");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      day: "2-digit",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    vi.useRealTimers();
  });

  it("devolve travessão para valor ausente ou inválido", () => {
    const { d } = recordingDateFormatter();

    expect(formatFeedTime(d, null)).toBe("—");
    expect(formatFeedTime(d, "")).toBe("—");
    expect(formatFeedTime(d, "not-a-date")).toBe("—");
  });
});

describe("formatTime", () => {
  it("mantém só a hora (o Histórico já agrupa os itens por dia)", () => {
    const { d, calls } = recordingDateFormatter();
    const out = formatTime(d, "2026-01-01T21:15:00.000000Z");

    expect(out).toBe("formatted");
    expect(calls).toEqual([{ hour: "2-digit", minute: "2-digit" }]);
  });
});

// TASK-736: cartão "Sua área" da tela inicial.
describe("homeAreaFor", () => {
  const userWith = (roles: string[]) => (wanted: string[]) => wanted.some((r) => roles.includes(r));

  it.each([[["admin"]], [["nurse"]], [["caregiver"]], [["head_nurse", "nurse"]], [["kitchen", "caregiver"]]])(
    "%j sees the dashboard (no area card)",
    (roles) => {
      expect(homeAreaFor(userWith(roles))).toBeNull();
    },
  );

  it.each([
    [["nutritionist"], "nutrition", "nutrition-dashboard"],
    [["kitchen"], "kitchen", "nutrition-kitchen-map"],
    [["doctor"], "emergency", "emergency-contacts"],
    [["familiar"], "none", "settings"],
    [["kitchen", "nutritionist"], "nutrition", "nutrition-dashboard"],
  ])("%j gets the %s area", (roles, area, routeName) => {
    expect(homeAreaFor(userWith(roles))).toMatchObject({ area, routeName });
  });
});
