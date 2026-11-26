import { describe, expect, it, vi, beforeEach } from "vitest";

const get = vi.fn();

vi.mock("@/shared/http", () => ({
  default: {
    get: (...args: unknown[]) => get(...args),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import { fetchFacilities, fetchFacilityPage, fetchFacilitySummary } from "../api";

function body(items: unknown[], meta: Record<string, unknown>) {
  return { data: { data: items, meta } };
}

const meta = (overrides: Record<string, unknown> = {}) => ({
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 1,
  ...overrides,
});

describe("facilities api", () => {
  beforeEach(() => get.mockReset());

  it("joins every page in fetchFacilities", async () => {
    get
      .mockResolvedValueOnce(body([{ id: 1 }, { id: 2 }], meta({ last_page: 2, total: 3 })))
      .mockResolvedValueOnce(body([{ id: 3 }], meta({ current_page: 2, last_page: 2, total: 3 })));

    const items = await fetchFacilities();

    expect(items.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[0][1]).toMatchObject({ params: { page: 1, per_page: 100 } });
    expect(get.mock.calls[1][1]).toMatchObject({ params: { page: 2, per_page: 100 } });
  });

  it("stops at the first page when the list fits in it", async () => {
    get.mockResolvedValueOnce(body([{ id: 1 }], meta()));

    const items = await fetchFacilities();

    expect(items).toHaveLength(1);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("sends only the informed filters, skipping empty ones", async () => {
    get.mockResolvedValueOnce(body([], meta()));

    await fetchFacilityPage({ search: "  aurora  ", state: "", status: "active", page: 2 });

    expect(get.mock.calls[0][1]).toMatchObject({
      params: { search: "aurora", status: "active", page: 2 },
    });
    expect(get.mock.calls[0][1].params).not.toHaveProperty("state");
    expect(get.mock.calls[0][1].params).not.toHaveProperty("per_page");
  });

  it("reads the summary from the data envelope", async () => {
    get.mockResolvedValueOnce({
      data: { data: { total: 1, occupancy_rate: null } },
    });

    const result = await fetchFacilitySummary();

    expect(result).toEqual({ total: 1, occupancy_rate: null });
    expect(get).toHaveBeenCalledWith("/facilities/summary");
  });

  it("builds a single-page meta when the response has no meta", async () => {
    // Non-admin roles receive a plain collection instead of a paginator.
    get.mockResolvedValueOnce({ data: { data: [{ id: 1 }, { id: 2 }] } });

    const result = await fetchFacilityPage();

    expect(result.items.map((item) => item.id)).toEqual([1, 2]);
    expect(result.meta).toEqual({
      current_page: 1,
      last_page: 1,
      per_page: 2,
      total: 2,
    });
  });
});
