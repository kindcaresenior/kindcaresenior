import { describe, expect, it, vi } from "vitest";
import { testI18n } from "@/test/i18n";
import { parseScheduleErrors, scheduleErrorMessage } from "../errors";

const translator = { t: testI18n.global.t, te: testI18n.global.te };
const t = (key: string) => testI18n.global.t(key);

function apiError(data: unknown) {
  return { response: { data } };
}

describe("parseScheduleErrors", () => {
  it("traduz as mensagens da API e as separa por faixa, data âncora e gerais", () => {
    const parsed = parseScheduleErrors(
      translator,
      apiError({
        message: "Block 1 overlaps block 0. (and 4 more errors)",
        errors: {
          "blocks.1.start_time": ["Block 1 overlaps block 0."],
          "blocks.2.end_time": ["The end time must differ from the start time."],
          "blocks.3.week_index": ["The week index is outside the employee's schedule cycle."],
          anchor_date: ["The anchor date is required for cycles longer than one week."],
          blocks: ["The weekly schedule has overlapping blocks."],
        },
      }),
      "staff.schedule.messages.saveError",
    );

    expect(parsed.byBlockIndex[1]).toEqual([t("staff.schedule.errors.overlap")]);
    expect(parsed.byBlockIndex[2]).toEqual([t("staff.schedule.errors.sameTime")]);
    expect(parsed.byBlockIndex[3]).toEqual([t("staff.schedule.errors.weekOutsideCycle")]);
    expect(parsed.anchor).toBe(t("staff.schedule.errors.anchorRequired"));
    expect(parsed.general).toEqual([t("staff.schedule.errors.overlapAny")]);
  });

  it("nunca deixa inglês passar: mensagem de validação desconhecida é traduzida pelo motor compartilhado", () => {
    const parsed = parseScheduleErrors(
      translator,
      apiError({ errors: { "blocks.0.start_time": ["The blocks.0.start_time field must match the format H:i."] } }),
      "staff.schedule.messages.saveError",
    );

    expect(parsed.byBlockIndex[0]).toHaveLength(1);
    expect(parsed.byBlockIndex[0][0]).not.toMatch(/must match/);
  });

  it("sem `errors`, usa a mensagem de topo traduzida", () => {
    const parsed = parseScheduleErrors(
      translator,
      apiError({ message: "Unauthenticated." }),
      "staff.schedule.messages.saveError",
    );

    expect(parsed.general).toEqual([t("errors.api.sessionExpired")]);
  });

  it("mensagem de topo desconhecida e erro de rede caem no texto padrão", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      parseScheduleErrors(translator, apiError({ message: "Something odd" }), "staff.schedule.messages.saveError")
        .general,
    ).toEqual([t("errors.api.unknown")]);
    expect(
      parseScheduleErrors(translator, new Error("Network Error"), "staff.schedule.messages.saveError").general,
    ).toEqual([t("staff.schedule.messages.saveError")]);

    warn.mockRestore();
  });
});

describe("scheduleErrorMessage", () => {
  it("traduz mensagens conhecidas da cópia de escala", () => {
    const message = scheduleErrorMessage(
      translator,
      apiError({
        errors: { day_of_week: ["The employees have different schedule cycles; copy the whole schedule instead."] },
      }),
      "staff.schedule.messages.copyError",
    );

    expect(message).toBe(t("staff.schedule.errors.differentCycles"));
  });

  it("recorre ao motor compartilhado para o resto", () => {
    expect(scheduleErrorMessage(translator, new Error("boom"), "staff.schedule.messages.loadError")).toBe(
      t("staff.schedule.messages.loadError"),
    );
  });
});
