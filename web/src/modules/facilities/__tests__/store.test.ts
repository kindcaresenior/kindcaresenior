import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import type { Facility, FacilityListParams, FacilityPage } from "../api";

const fetchFacilityPage = vi.fn();
const deleteFacility = vi.fn();

vi.mock("../api", () => ({
  fetchFacilities: vi.fn(),
  fetchFacility: vi.fn(),
  fetchFacilityPage: (...args: unknown[]) => fetchFacilityPage(...args),
  fetchFacilitySummary: vi.fn().mockResolvedValue({
    total: 0,
    active: 0,
    headquarters: 0,
    branches: 0,
    bed_capacity: 0,
    occupied_beds: 0,
    occupancy_rate: null,
    active_employees: 0,
  }),
  deleteFacility: (...args: unknown[]) => deleteFacility(...args),
  createFacility: vi.fn(),
  updateFacility: vi.fn(),
}));

import { useFacilitiesStore } from "../store";

function facility(id: number, name: string): Facility {
  return {
    id,
    name,
    cnpj: null,
    address: null,
    city: null,
    state: null,
    zip: null,
    phone: null,
    email: null,
    status: "active",
  };
}

function page(items: Facility[], meta: FacilityPage["meta"]): FacilityPage {
  return { items, meta };
}

/** Echoes the requested page, like the API does. */
function echoPage(total = 60) {
  return (params: FacilityListParams = {}) => {
    const current = params.page ?? 1;
    return Promise.resolve(
      page([facility(current, `Página ${current}`)], {
        current_page: current,
        last_page: 5,
        per_page: 15,
        total,
      }),
    );
  };
}

describe("facilities store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchFacilityPage.mockReset();
    deleteFacility.mockReset();
    deleteFacility.mockResolvedValue(undefined);
  });

  it("never lets an older response overwrite the newest list", async () => {
    let resolveStale: ((value: FacilityPage) => void) | undefined;
    fetchFacilityPage
      .mockImplementationOnce(
        () =>
          new Promise<FacilityPage>((resolve) => {
            resolveStale = resolve;
          }),
      )
      .mockImplementationOnce(echoPage());

    const store = useFacilitiesStore();

    const staleLoad = store.loadAll();
    const freshLoad = store.loadAll();
    await freshLoad;

    expect(store.items.map((item) => item.name)).toEqual(["Página 1"]);

    // The slow, older request answers last — it must be discarded.
    resolveStale?.(
      page([facility(99, "Resposta antiga")], {
        current_page: 1,
        last_page: 1,
        per_page: 15,
        total: 1,
      }),
    );
    await staleLoad;

    expect(store.items.map((item) => item.name)).toEqual(["Página 1"]);
    expect(store.loading).toBe(false);
  });

  it("restarts at page 1 whenever a filter changes", async () => {
    fetchFacilityPage.mockImplementation(echoPage());
    const store = useFacilitiesStore();

    await store.setPage(3);
    expect(store.page).toBe(3);
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({ page: 3 });

    await store.setFilters({ state: "SP" });
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({
      state: "SP",
      page: 1,
    });
    expect(store.page).toBe(1);
  });

  it("steps one page back when the last facility of the page is deleted", async () => {
    fetchFacilityPage.mockImplementation((params: FacilityListParams = {}) => {
      const current = params.page ?? 1;
      const calls = fetchFacilityPage.mock.calls.length;
      return Promise.resolve(page(current === 2 && calls > 1 ? [] : [facility(current, `Página ${current}`)], {
        current_page: current,
        last_page: current === 2 && calls > 1 ? 1 : 2,
        per_page: 15,
        total: current === 2 && calls > 1 ? 1 : 2,
      }));
    });
    const store = useFacilitiesStore();

    await store.setPage(2);
    expect(store.page).toBe(2);
    expect(store.items).toHaveLength(1);

    await store.remove(store.items[0].id);

    expect(store.page).toBe(1);
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({ page: 1 });
    expect(deleteFacility).toHaveBeenCalledTimes(1);
  });

  it("steps back when a concurrent deletion empties a page that had two rows", async () => {
    fetchFacilityPage.mockImplementation((params: FacilityListParams = {}) => {
      const current = params.page ?? 1;
      const items = current === 1 ? [facility(1, "Primeira")] :
        fetchFacilityPage.mock.calls.length === 1 ? [facility(2, "Segunda"), facility(3, "Terceira")] : [];
      return Promise.resolve(page(items, { current_page: current, last_page: items.length ? 2 : 1, per_page: 15, total: items.length ? 3 : 1 }));
    });
    const store = useFacilitiesStore();
    await store.setPage(2);
    await store.remove(2);
    expect(store.page).toBe(1);
    expect(store.items.map((item) => item.id)).toEqual([1]);
  });
  it("shows the last page when the kept page no longer exists", async () => {
    fetchFacilityPage.mockImplementation((params: FacilityListParams = {}) => {
      const current = params.page ?? 1;
      const items = current <= 2 ? [facility(current, `Página ${current}`)] : [];
      return Promise.resolve(page(items, { current_page: current, last_page: 2, per_page: 15, total: 17 }));
    });
    const store = useFacilitiesStore();
    store.page = 3;

    await store.loadAll();

    expect(store.page).toBe(2);
    expect(store.items.map((item) => item.name)).toEqual(["Página 2"]);
  });

  it("clears the rows when loading another page fails", async () => {
    fetchFacilityPage.mockImplementation(echoPage());
    const store = useFacilitiesStore();
    await store.loadAll();
    expect(store.items).toHaveLength(1);

    fetchFacilityPage.mockRejectedValueOnce(new Error("network"));
    await store.setPage(3);

    expect(store.error).not.toBeNull();
    expect(store.items).toEqual([]);
  });

  it("keeps the rows when reloading the same page fails", async () => {
    fetchFacilityPage.mockImplementation(echoPage());
    const store = useFacilitiesStore();
    await store.loadAll();

    fetchFacilityPage.mockRejectedValueOnce(new Error("network"));
    await store.loadAll();

    expect(store.error).not.toBeNull();
    expect(store.items.map((item) => item.name)).toEqual(["Página 1"]);
  });
});
