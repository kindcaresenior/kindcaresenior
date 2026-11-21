import { expect, it, vi } from "vitest";
const get = vi.fn();
vi.mock("@/shared/http", () => ({ default: { get: (...args: unknown[]) => get(...args) } }));
import { getPrescription, listSchedules } from "../api";

it("normalizes prescription and schedule quantities from the API", async () => {
  get.mockResolvedValueOnce({ data: { data: { dose_quantity: "15.00" } } });
  get.mockResolvedValueOnce({ data: { data: { dose_quantity: null } } });
  get.mockResolvedValueOnce({ data: { data: [{ dose_quantity: "15.00" }, { dose_quantity: null }] } });
  expect((await getPrescription(1, 1)).dose_quantity).toBe(15);
  expect((await getPrescription(1, 1)).dose_quantity).toBeNull();
  expect((await listSchedules()).map((item) => item.dose_quantity)).toEqual([15, null]);
});
