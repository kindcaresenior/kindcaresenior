import { describe, expect, it } from "vitest";
import { testI18n } from "@/test/i18n";
import type { Translator } from "@/shared/errors";
import { emergencyErrorMessage, parseEmergencyErrors } from "../errors";

const translator: Translator = { t: testI18n.global.t, te: testI18n.global.te };
const t = (key: string) => testI18n.global.t(key);
const FALLBACK = "emergency.form.saveError";

const validation = (errors: Record<string, string[]>) => ({ response: { status: 422, data: { errors } } });

describe("erros da API de emergência", () => {
  it.each([
    ["The CRM must follow the format 142.890/SP.", "crmFormat"],
    ["The phone number must have between 3 and 15 digits.", "phoneDigits"],
    ["The WhatsApp number must have between 10 and 13 digits.", "whatsappDigits"],
    ["The selected resident does not belong to your facility.", "residentFacility"],
    ["Another contact already has this SOS priority.", "priorityTaken"],
    ["A doctor with current or upcoming on-call shifts cannot change type.", "doctorTypeLocked"],
    ["This contact has current or upcoming on-call shifts.", "contactScheduled"],
    ["The selected doctor is not an on-call contact of your facility.", "doctorInvalid"],
    ["The end must be after the start.", "endAfterStart"],
    ["The shifts.0.ends_at field must be a date after shifts.0.starts_at.", "endAfterStart"],
    ["The ends at field must be a date after starts at.", "endAfterStart"],
    ["An on-call period cannot exceed 7 days.", "tooLong"],
    ["This period overlaps another on-call shift.", "overlap"],
  ])("traduz %s", (message, code) => {
    const parsed = parseEmergencyErrors(translator, validation({ field: [message] }), FALLBACK);

    expect(parsed.fields.field).toBe(t(`emergency.errors.${code}`));
  });

  it("separa os erros por linha da lista", () => {
    const parsed = parseEmergencyErrors(
      translator,
      validation({
        "shifts.1.starts_at": ["This period overlaps another on-call shift."],
        "shifts.1.ends_at": ["An on-call period cannot exceed 7 days."],
      }),
      FALLBACK,
    );

    expect(parsed.shifts[1]).toEqual({
      starts_at: t("emergency.errors.overlap"),
      ends_at: t("emergency.errors.tooLong"),
    });
  });

  it("usa o nome do campo sem o prefixo da linha", () => {
    const parsed = parseEmergencyErrors(
      translator,
      validation({ "shifts.0.starts_at": ["The shifts.0.starts_at field is required."] }),
      FALLBACK,
    );

    expect(parsed.shifts[0].starts_at).toContain(t("common.fields.starts_at"));
    expect(parsed.shifts[0].starts_at).not.toContain("shifts");
  });

  it("traduz a mensagem do 409", () => {
    const error = { response: { status: 409, data: { message: "This contact has current or upcoming on-call shifts." } } };

    expect(emergencyErrorMessage(translator, error, FALLBACK)).toBe(t("emergency.errors.contactScheduled"));
  });

  it("usa o texto padrão quando não há resposta", () => {
    expect(emergencyErrorMessage(translator, new Error("offline"), FALLBACK)).toBe(t(FALLBACK));
  });

  it("não deixa mensagem desconhecida chegar em inglês", () => {
    const message = emergencyErrorMessage(translator, { response: { data: { message: "Something odd." } } }, FALLBACK);

    expect(message).not.toContain("Something odd");
  });
});
