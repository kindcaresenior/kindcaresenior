import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "../../../shared/stores/auth";

const listResidents = vi.fn();

vi.mock("../api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
}));

import ResidentListView from "../views/ResidentListView.vue";

const sampleResident = {
  id: 1,
  name: "João Silva",
  birth_date: "2000-01-01",
  cpf: null,
  admission_date: "2020-01-01",
  discharge_date: null,
  room: "101",
  status: "active",
  emergency_contact_name: null,
  emergency_contact_phone: null,
};

let pinia: ReturnType<typeof createPinia>;

const mountView = () =>
  mount(ResidentListView, {
    global: {
      plugins: [pinia],
      stubs: {
        RouterLink: {
          props: ["to"],
          template: "<a :href=\"typeof to === 'string' ? to : String(to.name)\"><slot /></a>",
        },
        teleport: true,
        ResidentCard: true,
        ResidentEmptyState: true,
      },
    },
  });

describe("ResidentListView", () => {
  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    listResidents.mockReset();
  });

  it("renders the list from mocked store data", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.findAllComponents({ name: "ResidentCard" })).toHaveLength(1);
  });

  it("shows the \"Adicionar Residente\" button for admin", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find("[data-test=\"btn-new-resident\"]").exists()).toBe(true);
  });

  it("hides the \"Adicionar Residente\" button for caregiver", async () => {
    setUser({
      id: 2,
      name: "Caregiver",
      email: "caregiver@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find("[data-test=\"btn-new-resident\"]").exists()).toBe(false);
  });
});