import { afterEach, describe, expect, it } from "vitest";
import { i18n, setLocale } from "@/i18n";

// Textos com número das telas de medicamentos (TASK-743): o número fica dentro
// da mensagem e o plural vem do catálogo.
const t = (key: string, count: number) => i18n.global.t(key, count);

describe("medication count messages", () => {
  afterEach(() => setLocale("pt-BR"));

  it.each([
    ["medications.hub.pendingToday", ["0 Pendentes Hoje", "1 Pendente Hoje", "2 Pendentes Hoje"]],
    ["medications.hub.lateAlerts", ["0 alertas", "1 alerta", "2 alertas"]],
    ["medications.hub.activeDrugs", ["0 Fármacos Ativos", "1 Fármaco Ativo", "2 Fármacos Ativos"]],
  ])("%s em pt-BR com 0, 1 e 2", (key, expected) => {
    expect([0, 1, 2].map((count) => t(key, count))).toEqual(expected);
  });

  it.each([
    ["medications.hub.pendingToday", ["0 Pending Today", "1 Pending Today", "2 Pending Today"]],
    ["medications.hub.lateAlerts", ["0 alerts", "1 alert", "2 alerts"]],
    ["medications.hub.activeDrugs", ["0 Active Drugs", "1 Active Drug", "2 Active Drugs"]],
  ])("%s em en com 0, 1 e 2", (key, expected) => {
    setLocale("en");
    expect([0, 1, 2].map((count) => t(key, count))).toEqual(expected);
  });

  it("traduz o título do painel de próximas horas", () => {
    expect(i18n.global.t("medications.landing.nextHoursTitle")).toBe("Próximas Horas");
    setLocale("en");
    expect(i18n.global.t("medications.landing.nextHoursTitle")).toBe("Next hours");
  });
});
