import { describe, it, expect } from "vitest";
import { fromApiResident, toApiPayload } from "../mappers/resident.mapper";
import type { Resident as ApiResident } from "../api";

const makeApiResident = (overrides: Partial<ApiResident> = {}): ApiResident => ({
  id: 1,
  name: "João Silva",
  birth_date: "1950-06-15",
  cpf: "123.456.789-00",
  admission_date: "2020-01-01",
  discharge_date: null,
  room: "101",
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: "Maria Silva",
  emergency_contact_phone: "(11) 98765-4321",
  ...overrides,
});

describe("fromApiResident", () => {
  it("maps all scalar fields correctly", () => {
    const api = makeApiResident();
    const result = fromApiResident(api);

    expect(result.id).toBe(1);
    expect(result.name).toBe("João Silva");
    expect(result.birth_date).toBe("1950-06-15");
    expect(result.cpf).toBe("123.456.789-00");
    expect(result.admission_date).toBe("2020-01-01");
    expect(result.discharge_date).toBeNull();
    expect(result.room).toBe("101");
    expect(result.photo_url).toBeNull();
    expect(result.emergency_contact_name).toBe("Maria Silva");
    expect(result.emergency_contact_phone).toBe("(11) 98765-4321");
  });

  it("maps status to ResidentStatus object", () => {
    const api = makeApiResident({ status: "hospitalized" });
    const result = fromApiResident(api);

    expect(result.status).toEqual({
      value: "hospitalized",
      labelKey: "residents.status.hospitalized",
      cssClass: "badge badge-danger",
    });
  });

  it("maps care_status to ResidentCareStatus object", () => {
    const api = makeApiResident({ care_status: "special_care" });
    const result = fromApiResident(api);

    expect(result.care_status).toEqual({
      value: "special_care",
      labelKey: "residents.careStatus.special_care",
      cssClass: "badge badge-danger",
    });
  });

  it("computes age correctly for a past birthday", () => {
    const today = new Date();
    const birthYear = today.getFullYear() - 30;
    const api = makeApiResident({
      birth_date: `${birthYear}-01-01`,
    });
    const result = fromApiResident(api);

    expect(result.age).toBe(30);
  });

  it("computes age correctly when birthday has not occurred yet this year", () => {
    const today = new Date();
    const birthYear = today.getFullYear() - 30;
    const api = makeApiResident({
      birth_date: `${birthYear}-12-31`,
    });
    const result = fromApiResident(api);

    const isBirthdayToday = today.getMonth() === 11 && today.getDate() === 31;
    expect(result.age).toBe(isBirthdayToday ? 30 : 29);
  });

  it("clamps age to 0 for future birth dates", () => {
    const api = makeApiResident({
      birth_date: "2030-01-01",
    });
    const result = fromApiResident(api);

    expect(result.age).toBe(0);
  });

  it("returns age 0 for null birth_date", () => {
    const api = makeApiResident({ birth_date: null as unknown as ApiResident["birth_date"] });
    const result = fromApiResident(api);

    expect(result.age).toBe(0);
  });

  it("returns age 0 for invalid birth_date", () => {
    const api = makeApiResident({ birth_date: "invalid-date" });
    const result = fromApiResident(api);

    expect(result.age).toBe(0);
  });

  it("falls back to a muted unknown status object for out-of-enum status", () => {
    const api = makeApiResident({ status: "unknown_status" as ApiResident["status"] });
    const result = fromApiResident(api);

    expect(result.status).toEqual({
      value: "unknown_status",
      labelKey: "residents.messages.unknownValue",
      cssClass: "badge badge-muted",
    });
  });

  it("falls back to a muted unknown status object for out-of-enum care_status", () => {
    const api = makeApiResident({ care_status: "unknown_care" as ApiResident["care_status"] });
    const result = fromApiResident(api);

    expect(result.care_status).toEqual({
      value: "unknown_care",
      labelKey: "residents.messages.unknownValue",
      cssClass: "badge badge-muted",
    });
  });

  it("returns ResidentModel with all domain methods", () => {
    const api = makeApiResident();
    const result = fromApiResident(api);

    expect(typeof result.getDaysSinceAdmission).toBe("function");
    expect(typeof result.getFullStatusKey).toBe("function");
    expect(typeof result.getCareStatusKey).toBe("function");
    expect(typeof result.getInitials).toBe("function");
    expect(typeof result.isActive).toBe("function");
  });

  it("keeps admission_date raw (formatting is the component's job, not the mapper's)", () => {
    const api = makeApiResident({ admission_date: "2024-03-15" });
    const result = fromApiResident(api);

    expect(result.admission_date).toBe("2024-03-15");
  });

  it("getDaysSinceAdmission returns a positive number", () => {
    const api = makeApiResident({ admission_date: "2020-01-01" });
    const result = fromApiResident(api);

    const days = result.getDaysSinceAdmission();
    expect(days).toBeGreaterThan(0);
  });

  it("getFullStatusKey returns the catalog key, not translated text", () => {
    const api = makeApiResident({ status: "active" });
    const result = fromApiResident(api);

    expect(result.getFullStatusKey()).toBe("residents.status.active");
  });

  it("getCareStatusKey returns the catalog key, not translated text", () => {
    const api = makeApiResident({ care_status: "under_observation" });
    const result = fromApiResident(api);

    expect(result.getCareStatusKey()).toBe("residents.careStatus.under_observation");
  });

  it("falls back to the unknown-value key for a status outside the map", () => {
    const api = makeApiResident({ status: "not_a_real_status" as never });
    const result = fromApiResident(api);

    expect(result.getFullStatusKey()).toBe("residents.messages.unknownValue");
  });

  it("getInitials returns first and last name initials", () => {
    const api = makeApiResident({ name: "João da Silva" });
    const result = fromApiResident(api);

    expect(result.getInitials()).toBe("JS");
  });

  it("getInitials returns single initial for single name", () => {
    const api = makeApiResident({ name: "Madre" });
    const result = fromApiResident(api);

    expect(result.getInitials()).toBe("M");
  });

  it("getInitials handles empty name", () => {
    const api = makeApiResident({ name: "" });
    const result = fromApiResident(api);

    expect(result.getInitials()).toBe("?");
  });

  it("isActive returns true for active status", () => {
    const api = makeApiResident({ status: "active" });
    const result = fromApiResident(api);

    expect(result.isActive()).toBe(true);
  });

  it("isActive returns false for non-active status", () => {
    const api = makeApiResident({ status: "discharged" });
    const result = fromApiResident(api);

    expect(result.isActive()).toBe(false);
  });
});

describe("toApiPayload", () => {
  it("converts domain model to API payload", () => {
    const api = makeApiResident();
    const model = fromApiResident(api);
    const payload = toApiPayload(model);

    expect(payload).toEqual({
      name: "João Silva",
      birth_date: "1950-06-15",
      cpf: "123.456.789-00",
      admission_date: "2020-01-01",
      room: "101",
      status: "active",
      care_status: "stable",
      emergency_contact_name: "Maria Silva",
      emergency_contact_phone: "(11) 98765-4321",
      discharge_date: null,
      wing_id: null,
    });
  });

  it("strips domain-only properties (id, age, photo_url, methods)", () => {
    const api = makeApiResident();
    const model = fromApiResident(api);
    const payload = toApiPayload(model);

    expect(payload).not.toHaveProperty("id");
    expect(payload).not.toHaveProperty("age");
    expect(payload).not.toHaveProperty("photo_url");
    expect(payload).not.toHaveProperty("getDaysSinceAdmission");
    expect(payload).not.toHaveProperty("getInitials");
  });

  it("maps status objects back to string values", () => {
    const api = makeApiResident({ status: "hospitalized", care_status: "special_care" });
    const model = fromApiResident(api);
    const payload = toApiPayload(model);

    expect(payload.status).toBe("hospitalized");
    expect(payload.care_status).toBe("special_care");
  });

  it("preserves null fields", () => {
    const api = makeApiResident({
      cpf: null,
      discharge_date: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });
    const model = fromApiResident(api);
    const payload = toApiPayload(model);

    expect(payload.cpf).toBeNull();
    expect(payload.discharge_date).toBeNull();
    expect(payload.emergency_contact_name).toBeNull();
    expect(payload.emergency_contact_phone).toBeNull();
  });

  it("roundtrips: fromApiResident -> toApiPayload preserves core data", () => {
    const api = makeApiResident();
    const model = fromApiResident(api);
    const payload = toApiPayload(model);

    expect(payload.name).toBe(api.name);
    expect(payload.birth_date).toBe(api.birth_date);
    expect(payload.status).toBe(api.status);
    expect(payload.care_status).toBe(api.care_status);
  });
});
