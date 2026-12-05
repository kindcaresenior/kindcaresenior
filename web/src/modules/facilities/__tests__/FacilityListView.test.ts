import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { useToast } from "@/shared/composables/useToast";
import { useFacilitiesStore } from "../store";
import type { Facility, FacilityClosingReview, FacilityPage, FacilitySummary } from "../api";

const fetchFacilityPage = vi.fn();
const fetchFacilitySummary = vi.fn();
const closeFacility = vi.fn();
const fetchFacilityClosingReview = vi.fn();

vi.mock("../api", () => ({
  fetchFacilities: vi.fn(),
  fetchFacility: vi.fn(),
  fetchFacilityPage: (...args: unknown[]) => fetchFacilityPage(...args),
  fetchFacilitySummary: (...args: unknown[]) => fetchFacilitySummary(...args),
  closeFacility: (...args: unknown[]) => closeFacility(...args),
  fetchFacilityClosingReview: (...args: unknown[]) => fetchFacilityClosingReview(...args),
  createFacility: vi.fn(),
  updateFacility: vi.fn(),
}));

import FacilityListView from "../views/FacilityListView.vue";

function facility(overrides: Partial<Facility> = {}): Facility {
  return {
    id: 1,
    name: "Repouso São Lucas",
    cnpj: null,
    address: null,
    city: "São Paulo",
    state: "SP",
    zip: null,
    phone: null,
    email: null,
    ...overrides,
  };
}

function page(items: Facility[], overrides: Partial<FacilityPage["meta"]> = {}): FacilityPage {
  return {
    items,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: items.length,
      ...overrides,
    },
  };
}

function summary(overrides: Partial<FacilitySummary> = {}): FacilitySummary {
  return {
    total: 3,
    in_use: 2,
    headquarters: 1,
    branches: 2,
    bed_capacity: 180,
    occupied_beds: 166,
    occupancy_rate: 0.922,
    active_employees: 64,
    ...overrides,
  };
}

function review(overrides: Partial<FacilityClosingReview> = {}): FacilityClosingReview {
  return {
    active_links: { residents: 0, employees: 0, users: 0 },
    warnings: {
      staff_shifts: 0,
      on_call_shifts: 0,
      schedule_cycles: 0,
      medications_in_stock: 0,
      wings: 1,
      storage_locations: 0,
    },
    ...overrides,
  };
}

let pinia: ReturnType<typeof createPinia>;

const mountList = () =>
  mount(FacilityListView, { global: { plugins: [pinia] } });

describe("FacilityListView", () => {
  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    fetchFacilityPage.mockReset();
    fetchFacilitySummary.mockReset();
    closeFacility.mockReset();
    fetchFacilityClosingReview.mockReset();
    fetchFacilityPage.mockResolvedValue(page([]));
    fetchFacilitySummary.mockResolvedValue(summary());
    closeFacility.mockResolvedValue(undefined);
    fetchFacilityClosingReview.mockResolvedValue(review());
    const { toasts } = useToast();
    toasts.value.splice(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders the list of facilities", async () => {
    fetchFacilityPage.mockResolvedValue(
      page([facility({ id: 1, name: "Repouso Sao Lucas" }), facility({ id: 2, name: "Casa Betania", in_use: true })]),
    );

    const wrapper = mountList();
    await flushPromises();

    const rows = wrapper.findAll("[data-test=\"facility-row\"]");
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain("Repouso Sao Lucas");
    expect(wrapper.text()).toContain("Casa Betania");
    expect(fetchFacilityPage).toHaveBeenCalledTimes(1);
    expect(fetchFacilitySummary).toHaveBeenCalledTimes(1);
  });

  it("hides write actions for non-admin users", async () => {
    setUser({
      id: 2,
      name: "Nurse",
      email: "nurse@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    fetchFacilityPage.mockResolvedValue(page([facility()]));

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"new-facility\"]").exists()).toBe(false);
    // No actions column, no row menu, no edit/close (table or mobile cards).
    expect(wrapper.findAll("[data-test^=\"row-menu-\"]")).toHaveLength(0);
    expect(wrapper.findAll("[data-test^=\"edit-facility-\"]")).toHaveLength(0);
    expect(wrapper.findAll("[data-test^=\"close-facility-\"]")).toHaveLength(0);
    expect(wrapper.findAll("[data-test=\"facility-table\"] th").map((th) => th.text())).not.toContain(
      "Ações",
    );
  });

  /* ---------- Summary cards ---------- */

  it("shows the summary values in the cards", async () => {
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"summary-total\"]").text()).toBe("3");
    expect(wrapper.find("[data-test=\"summary-capacity\"]").text()).toBe("180");
    expect(wrapper.find("[data-test=\"summary-occupancy\"]").text()).toBe("92,2%");
    expect(wrapper.find("[data-test=\"summary-staff\"]").text()).toBe("64");
    expect(wrapper.text()).toContain("166 leitos ocupados");
    expect(wrapper.text()).toContain("1 Matriz / 2 Filiais");
    expect(wrapper.text()).toContain("2 em uso");
  });

  it("shows an em dash when the network has no occupancy rate", async () => {
    fetchFacilitySummary.mockResolvedValue(summary({ occupancy_rate: null }));

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"summary-occupancy\"]").text()).toContain("—");
  });

  it("keeps the list visible when the summary fails", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    fetchFacilitySummary.mockRejectedValue(new Error("boom"));

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"summary-error\"]").exists()).toBe(true);
    expect(wrapper.find("[data-test=\"retry-summary\"]").exists()).toBe(true);
    expect(wrapper.findAll("[data-test=\"facility-row\"]")).toHaveLength(1);
    expect(wrapper.find("[data-test=\"summary-cards\"]").exists()).toBe(false);
  });

  /* ---------- Filters ---------- */

  it("requests the API with the filter parameters and restarts at page 1", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()], { last_page: 3, total: 40 }));

    const wrapper = mountList();
    await flushPromises();

    // Go to page 2 first.
    await wrapper.find("[data-test=\"next-page\"]").trigger("click");
    await flushPromises();
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({ page: 2 });

    // Changing a filter restarts at page 1.
    await wrapper.find("[data-test=\"filter-state\"]").setValue("SP");
    await flushPromises();
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({
      state: "SP",
      page: 1,
    });

    await wrapper.find("[data-test=\"filter-status\"]").setValue("in_use");
    await flushPromises();
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({
      status: "in_use",
      page: 1,
    });
    // There is no stored status anymore: only the derived ones are offered.
    expect(wrapper.findAll("[data-test=\"filter-status\"] option").map((option) => option.attributes("value")))
      .toEqual(["", "active", "in_use"]);
  });

  it("searches after the 300ms debounce", async () => {
    vi.useFakeTimers();
    const wrapper = mountList();
    await flushPromises();

    await wrapper.find("[data-test=\"search-input\"]").setValue("aurora");
    // Nothing before the debounce elapses.
    expect(fetchFacilityPage).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(350);
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({
      search: "aurora",
      page: 1,
    });
  });

  it("mounts with the stored search term in the box and applied to the request", async () => {
    // Returning to the screen must show the filters that are really active.
    useFacilitiesStore().filters.search = "Aurora";
    fetchFacilityPage.mockResolvedValue(page([facility()]));

    const wrapper = mountList();
    await flushPromises();

    const input = wrapper.find("[data-test=\"search-input\"]").element as HTMLInputElement;
    expect(input.value).toBe("Aurora");
    expect(fetchFacilityPage).toHaveBeenCalledTimes(1);
    expect(fetchFacilityPage.mock.calls[0][0]).toMatchObject({ search: "Aurora" });
  });

  it("hides the old rows and shows the error when a filter change fails", async () => {
    fetchFacilityPage
      .mockResolvedValueOnce(page([facility()]))
      .mockRejectedValueOnce(new Error("boom"));

    const wrapper = mountList();
    await flushPromises();
    expect(wrapper.findAll("[data-test=\"facility-row\"]")).toHaveLength(1);
    expect(wrapper.find("[data-test=\"list-error\"]").exists()).toBe(false);

    await wrapper.find("[data-test=\"filter-state\"]").setValue("SP");
    await flushPromises();

    // Rows of the previous filter must not sit under the new one.
    expect(wrapper.findAll("[data-test=\"facility-row\"]")).toHaveLength(0);
    expect(wrapper.find("[data-test=\"list-error\"]").text()).toContain(
      "Não foi possível carregar as instituições.",
    );
    expect(wrapper.find("[data-test=\"retry-list\"]").exists()).toBe(true);

    fetchFacilityPage.mockResolvedValueOnce(page([facility()]));
    await wrapper.find("[data-test=\"retry-list\"]").trigger("click");
    await flushPromises();
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({ state: "SP" });
    expect(wrapper.find("[data-test=\"list-error\"]").exists()).toBe(false);
  });

  /* ---------- Pagination ---------- */

  it("paginates with prev/next and page numbers", async () => {
    // The API answers with the page it served, like the real endpoint.
    fetchFacilityPage.mockImplementation(
      (params: { page?: number } = {}) =>
        page([facility()], {
          current_page: params.page ?? 1,
          last_page: 3,
          per_page: 15,
          total: 40,
        }),
    );

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"pagination-info\"]").text()).toContain(
      "Mostrando 1–1 de 40 instituições",
    );
    expect(wrapper.findAll("[data-test^=\"page-\"]").map((b) => b.text())).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(wrapper.find("[data-test=\"prev-page\"]").attributes("disabled")).toBeDefined();

    await wrapper.find("[data-test=\"next-page\"]").trigger("click");
    await flushPromises();
    expect(fetchFacilityPage.mock.calls.at(-1)?.[0]).toMatchObject({ page: 2 });
    expect(wrapper.find("[data-test=\"prev-page\"]").attributes("disabled")).toBeUndefined();
  });

  it("hides the page buttons when there is a single page", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"pagination-info\"]").exists()).toBe(true);
    expect(wrapper.find("[data-test=\"prev-page\"]").exists()).toBe(false);
    expect(wrapper.find("[data-test=\"next-page\"]").exists()).toBe(false);
  });

  it("limits the page buttons to the current page and its neighbours", async () => {
    fetchFacilityPage.mockImplementation(
      (params: { page?: number } = {}) =>
        page([facility()], {
          current_page: params.page ?? 1,
          last_page: 20,
          per_page: 15,
          total: 300,
        }),
    );

    const wrapper = mountList();
    await flushPromises();

    await useFacilitiesStore().setPage(10);
    await flushPromises();

    const entries = wrapper
      .findAll("[data-test=\"pagination-pages\"] > *")
      .filter((el) => !["prev-page", "next-page"].includes(el.attributes("data-test") ?? ""))
      .map((el) => el.text().trim());

    // first … 9 10 11 … last — the gaps are not clickable buttons.
    expect(entries).toEqual(["1", "…", "9", "10", "11", "…", "20"]);
    expect(wrapper.findAll("[data-test=\"page-gap\"]")).toHaveLength(2);
    expect(wrapper.findAll("[data-test=\"page-gap\"] button")).toHaveLength(0);
  });

  /* ---------- Delete ---------- */

  /* ---------- Close ---------- */

  async function openClosing(wrapper: ReturnType<typeof mountList>) {
    await wrapper.find("[data-test=\"row-menu-1\"]").trigger("click");
    await wrapper.find("[data-test=\"close-facility-1\"]").trigger("click");
    await flushPromises();
  }

  it("closes only after the review and the confirmation", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    const wrapper = mountList();
    await flushPromises();

    await openClosing(wrapper);

    // Review open, nothing closed yet. Warnings do not block.
    const dialog = wrapper.find("[data-test=\"facility-closing\"]");
    expect(fetchFacilityClosingReview).toHaveBeenCalledWith(1);
    expect(dialog.text()).toContain("O fechamento é definitivo.");
    expect(dialog.text()).toContain("Alas vinculadas: 1");
    expect(dialog.text()).not.toContain("Plantões futuros");
    expect(wrapper.find("[data-test=\"closing-blocking\"]").exists()).toBe(false);
    expect(closeFacility).not.toHaveBeenCalled();

    await wrapper.find("[data-test=\"closing-confirm\"]").trigger("click");
    await flushPromises();

    expect(closeFacility).toHaveBeenCalledTimes(1);
    expect(closeFacility).toHaveBeenCalledWith(1);
    // The current page and the summary are reloaded after the closing.
    expect(fetchFacilityPage).toHaveBeenCalledTimes(2);
    expect(fetchFacilitySummary).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[data-test=\"facility-closing\"]").exists()).toBe(false);
    expect(useToast().toasts.value[0]).toMatchObject({ message: "Instituição fechada.", type: "success" });
  });

  it("does not allow closing while the facility has active links", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility({ in_use: true })]));
    fetchFacilityClosingReview.mockResolvedValue(review({ active_links: { residents: 2, employees: 0, users: 1 } }));
    const wrapper = mountList();
    await flushPromises();

    await openClosing(wrapper);

    const blocking = wrapper.find("[data-test=\"closing-blocking\"]");
    expect(blocking.text()).toContain("Residentes ativos: 2");
    expect(blocking.text()).toContain("Usuários ativos: 1");
    expect(blocking.text()).not.toContain("Funcionários");
    expect(wrapper.find("[data-test=\"closing-confirm\"]").attributes("disabled")).toBeDefined();

    await wrapper.find("[data-test=\"closing-cancel\"]").trigger("click");
    expect(wrapper.find("[data-test=\"facility-closing\"]").exists()).toBe(false);
    expect(closeFacility).not.toHaveBeenCalled();
  });

  it("reloads the review when the API finds active links at the confirmation", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    fetchFacilityClosingReview
      .mockResolvedValueOnce(review())
      .mockResolvedValueOnce(review({ active_links: { residents: 0, employees: 1, users: 0 } }));
    closeFacility.mockRejectedValue({
      response: {
        status: 409,
        data: { code: "FACILITY_IN_USE", message: "The facility has active residents, employees or users and cannot be closed." },
      },
    });
    const wrapper = mountList();
    await flushPromises();

    await openClosing(wrapper);
    await wrapper.find("[data-test=\"closing-confirm\"]").trigger("click");
    await flushPromises();

    expect(fetchFacilityClosingReview).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[data-test=\"closing-changed\"]").exists()).toBe(true);
    expect(wrapper.find("[data-test=\"closing-blocking\"]").text()).toContain("Funcionários ativos: 1");
    expect(wrapper.find("[data-test=\"closing-confirm\"]").attributes("disabled")).toBeDefined();
    expect(wrapper.findAll("[data-test=\"facility-row\"]")).toHaveLength(1);
    expect(useToast().toasts.value).toHaveLength(0);
  });

  it("keeps the row and shows the error in the review when closing fails", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    closeFacility.mockRejectedValue(new Error("boom"));
    const wrapper = mountList();
    await flushPromises();

    await openClosing(wrapper);
    await wrapper.find("[data-test=\"closing-confirm\"]").trigger("click");
    await flushPromises();

    expect(closeFacility).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test=\"closing-error\"]").text()).toBe("Não foi possível fechar a instituição.");
    expect(wrapper.findAll("[data-test=\"facility-row\"]")).toHaveLength(1);
    // The admin can try again.
    expect(wrapper.find("[data-test=\"closing-confirm\"]").attributes("disabled")).toBeUndefined();
  });

  it("shows the review error with a retry when it cannot be loaded", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    fetchFacilityClosingReview.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(review());
    const wrapper = mountList();
    await flushPromises();

    await openClosing(wrapper);
    expect(wrapper.find("[data-test=\"closing-load-error\"]").text()).toContain("Não foi possível conferir a instituição.");
    expect(wrapper.find("[data-test=\"closing-confirm\"]").attributes("disabled")).toBeDefined();

    await wrapper.find("[data-test=\"closing-load-error\"] button").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test=\"closing-confirm\"]").attributes("disabled")).toBeUndefined();
  });

  it("closes from the mobile card too", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility()]));
    const wrapper = mountList();
    await flushPromises();

    await wrapper.find("[data-test=\"close-facility-card-1\"]").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test=\"facility-closing\"]").exists()).toBe(true);
    expect(wrapper.find("[data-test=\"close-facility-card-1\"]").attributes("aria-label")).toBe(`Fechar ${facility().name}`);
  });

  it("keeps the dialog of another facility when a late closing answer arrives", async () => {
    fetchFacilityPage.mockResolvedValue(page([facility({ id: 1 }), facility({ id: 2, name: "Casa Betânia" })]));
    let finish!: (value?: unknown) => void;
    let refuse!: (reason: unknown) => void;
    closeFacility.mockImplementation(() => new Promise((resolve, reject) => {
      finish = resolve;
      refuse = reject;
    }));
    const wrapper = mountList();
    await flushPromises();

    // Confirm A, dismiss it and open B before A answers.
    await openClosing(wrapper);
    await wrapper.find("[data-test=\"closing-confirm\"]").trigger("click");
    await wrapper.find("[data-test=\"closing-cancel\"]").trigger("click");
    await wrapper.find("[data-test=\"close-facility-card-2\"]").trigger("click");
    await flushPromises();

    finish();
    await flushPromises();
    expect(wrapper.find("[data-test=\"facility-closing\"]").exists()).toBe(true);
    expect(wrapper.find("[role=\"dialog\"]").text()).toContain("Fechar Casa Betânia");
    expect(useToast().toasts.value[0]).toMatchObject({ message: "Instituição fechada.", type: "success" });

    // A failure of B's own request, answered after it was dismissed, goes to a toast.
    await wrapper.find("[data-test=\"closing-confirm\"]").trigger("click");
    await wrapper.find("[data-test=\"closing-cancel\"]").trigger("click");
    await openClosing(wrapper);
    refuse(new Error("boom"));
    await flushPromises();
    expect(wrapper.find("[data-test=\"closing-error\"]").exists()).toBe(false);
    expect(wrapper.find("[role=\"dialog\"]").text()).toContain(`Fechar ${facility().name}`);
    expect(useToast().toasts.value.at(-1)).toMatchObject({ message: "Não foi possível fechar a instituição.", type: "error" });
  });

  it("shows Em uso or Ativa from the active links", async () => {
    fetchFacilityPage.mockResolvedValue(page([
      facility({ id: 1, in_use: true }),
      facility({ id: 2, in_use: false }),
    ]));
    const wrapper = mountList();
    await flushPromises();

    const labels = wrapper.findAll("[data-test=\"facility-row\"] [data-test=\"row-status\"]").map((badge) => badge.text());
    expect(labels).toEqual(["Em uso", "Ativa"]);
  });

  /* ---------- Empty states ---------- */

  it("shows the empty state without filters", async () => {
    fetchFacilityPage.mockResolvedValue(page([]));

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test=\"empty-message\"]").text()).toBe(
      "Nenhuma instituição cadastrada.",
    );
    expect(wrapper.find("[data-test=\"clear-filters\"]").exists()).toBe(false);
    expect(wrapper.find("[data-test=\"new-facility-empty\"]").exists()).toBe(true);
  });

  it("shows the filtered empty state with a clear action", async () => {
    fetchFacilityPage.mockResolvedValueOnce(page([facility()]));
    const wrapper = mountList();
    await flushPromises();

    fetchFacilityPage.mockResolvedValueOnce(page([]));
    await wrapper.find("[data-test=\"filter-state\"]").setValue("SP");
    await flushPromises();

    expect(wrapper.find("[data-test=\"empty-message\"]").text()).toBe(
      "Nenhuma instituição encontrada.",
    );
    expect(wrapper.find("[data-test=\"clear-filters\"]").exists()).toBe(true);
  });

  /* ---------- Table content ---------- */

  it("shows the Matriz/Filial badge only when the facility declares a type", async () => {
    fetchFacilityPage.mockResolvedValue(
      page([
        facility({ id: 1, unit_type: "headquarters" }),
        facility({ id: 2, unit_type: "branch" }),
        facility({ id: 3 }),
      ]),
    );

    const wrapper = mountList();
    await flushPromises();

    const badges = wrapper.findAll("[data-test=\"facility-row\"] [data-test=\"unit-type-badge\"]");
    expect(badges.map((badge) => badge.text())).toEqual(["Matriz", "Filial"]);
  });

  it("shows occupied beds alone when the facility has no capacity", async () => {
    fetchFacilityPage.mockResolvedValue(
      page([
        facility({ id: 1, bed_capacity: 10, occupied_beds: 4 }),
        facility({ id: 2, bed_capacity: null, occupied_beds: 12 }),
      ]),
    );

    const wrapper = mountList();
    await flushPromises();

    const [withCapacity, withoutCapacity] = wrapper.findAll(
      "[data-test=\"facility-row\"] [data-test=\"row-capacity\"]",
    );
    expect(withCapacity.text()).toContain("4 / 10 leitos");
    expect(withoutCapacity.text()).toContain("12 ocupados");
    expect(withoutCapacity.text()).not.toContain("/");
  });

  it("formats the cnpj for display", async () => {
    fetchFacilityPage.mockResolvedValue(
      page([facility({ cnpj: "12345678000195" })]),
    );

    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.text()).toContain("12.345.678/0001-95");
  });
});
