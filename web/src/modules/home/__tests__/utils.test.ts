import { describe, expect, it } from "vitest";
import { activityTitle, activityCategoryKey } from "@/modules/home/utils";
import type { DashboardActivity } from "@/modules/home/api";
import type { Translator } from "@/shared/errors";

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
