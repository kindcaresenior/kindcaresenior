import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const fetchFacilities = vi.fn();

vi.mock("../api", () => ({
  fetchFacilities: (...args: unknown[]) => fetchFacilities(...args),
  fetchFacility: vi.fn(),
}));

import FacilityListView from "../views/FacilityListView.vue";

describe("FacilityListView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fetchFacilities.mockReset();
  });

  it("renders the list of facilities", async () => {
    fetchFacilities.mockResolvedValue([
      {
        id: 1,
        name: "Repouso Sao Lucas",
        cnpj: null,
        address: null,
        city: "Sao Paulo",
        state: "SP",
        phone: null,
        email: null,
        status: "active",
      },
      {
        id: 2,
        name: "Casa Betania",
        cnpj: null,
        address: null,
        city: "Campinas",
        state: "SP",
        phone: null,
        email: null,
        status: "inactive",
      },
    ]);

    const wrapper = mount(FacilityListView, {
      global: {
        plugins: [createPinia()],
      },
    });
    await flushPromises();

    const rows = wrapper.findAll("[data-test=\"facility-row\"]");
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain("Repouso Sao Lucas");
    expect(wrapper.text()).toContain("Casa Betania");
    expect(fetchFacilities).toHaveBeenCalledTimes(1);
  });

  it("hides write actions for non-admin users", async () => {
    const wrapper = mount(FacilityListView, {
      global: {
        plugins: [createPinia()],
        stubs: {
          usePermission: () => ({ isAdmin: false }),
        },
      },
    });
    await flushPromises();

    expect(wrapper.find("[data-test=\"new-facility\"]").exists()).toBe(false);
  });
});
