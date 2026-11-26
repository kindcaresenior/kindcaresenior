import { beforeEach, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/shared/http", () => ({ default: { get: (...args: unknown[]) => get(...args) } }));
import { listNursingNotes } from "../api";

beforeEach(() => get.mockReset());

it("sends the selected date with the requested page", async () => {
  get.mockResolvedValue({ data: { data: [], meta: { current_page: 2, last_page: 2, total: 16 } } });
  await listNursingNotes(7, 2, "2026-06-10");
  expect(get).toHaveBeenCalledWith("/residents/7/nursing-notes", { params: { page: 2, date: "2026-06-10" } });
});
