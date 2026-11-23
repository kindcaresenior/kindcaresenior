import { describe, expect, it, vi, beforeEach } from "vitest";

const get = vi.fn();

vi.mock("@/shared/http", () => ({
  default: { get: (...args: unknown[]) => get(...args) },
}));

import { listMedicationSchedules, listMedications, listPrescriptions } from "../api";

it("normaliza quantidades decimais de prescrições e agendamentos", async () => {
  get.mockReset();
  get.mockResolvedValueOnce({ data: { data: [{ dose_quantity: "15.00" }, { dose_quantity: null }] } });
  get.mockResolvedValueOnce({ data: { data: [{ dose_quantity: "15.00" }, { dose_quantity: null }] } });
  expect((await listPrescriptions(1)).map((item) => item.dose_quantity)).toEqual([15, null]);
  expect((await listMedicationSchedules("2026-11-20")).map((item) => item.dose_quantity)).toEqual([15, null]);
});

it("preserves the API administration opening time", async () => {
  get.mockReset();
  get.mockResolvedValueOnce({ data: { data: [{ dose_quantity: "1.00", administrable_at: "2026-11-22T10:00:00Z" }] } });
  expect((await listMedicationSchedules("2026-11-22", 1))[0].administrable_at).toBe("2026-11-22T10:00:00Z");
});

describe("listMedications", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("concatenates all pages until last_page", async () => {
    get.mockResolvedValueOnce({
      data: {
        data: [{ id: 1, name: "Losartana" }],
        meta: { last_page: 2, per_page: 20, total: 21 },
      },
    });
    get.mockResolvedValueOnce({
      data: {
        data: [{ id: 21, name: "Metformina" }],
        meta: { last_page: 2, per_page: 20, total: 21 },
      },
    });

    const items = await listMedications();

    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenNthCalledWith(1, "/medications", {
      params: { page: 1 },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/medications", {
      params: { page: 2 },
    });
    expect(items).toHaveLength(2);
    expect(items[0].name).toBe("Losartana");
    expect(items[1].name).toBe("Metformina");
  });

  it("stops after one page when meta is absent", async () => {
    get.mockResolvedValueOnce({ data: { data: [{ id: 1, name: "A" }] } });

    const items = await listMedications();

    expect(get).toHaveBeenCalledTimes(1);
    expect(items).toHaveLength(1);
  });
});
