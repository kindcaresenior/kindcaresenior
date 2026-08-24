import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const fetchFacilities = vi.fn();

vi.mock("../api", () => ({
  fetchFacilities: (...args: unknown[]) => fetchFacilities(...args),
});

// Global stored user state for tests
let storedUser = {
  id: 1,
  name: "Admin",
  email: "admin@test.com",
  facility_id: 1,
  status: "active",
  roles: ["admin"],
};

import FacilityListView from "../views/FacilityListView.vue";

describe("FacilityListView", () => {
  beforeEach(() => {
    // Define o usuário admin antes de cada teste
    storedUser = {
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    };
    fetchFacilities.mockReset();
  });

  it("renders the list of facilities", async () => {
    fetchFacilities.mockResolvedValue([
      {
        id: 1,
        name: "Repouso São Lucas",
        cnpj: null,
        address: null,
        city: "São Paulo",
        state: "SP",
        phone: null,
        email: null,
        status: "active",
      },
      {
        id: 2,
        name: "Casa Betânia",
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

    const rows = wrapper.findAll('[data-test="facility-row"]');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain("Repouso São Lucas");
    expect(wrapper.text()).toContain("Casa Betânia");
    expect(fetchFacilities).toHaveBeenCalledTimes(1);
  });

  it("hides write actions for non-admin users", async () => {
    // Define usuário nurse antes de testar
    storedUser = {
      id: 2,
      name: "Enfermeira",
      email: "nurse@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    };

    const wrapper = mount(FacilityListView, {
      global: {
        plugins: [createPinia()],
      },
    });
    await flushPromises();

    expect(wrapper.find('[data-test="new-facility"]').exists()).toBe(false);
  });
});