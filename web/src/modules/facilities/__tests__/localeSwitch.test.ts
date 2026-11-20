import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

const fetchFacilities = vi.fn();
const fetchFacilityPage = vi.fn();
const fetchFacilitySummary = vi.fn();

vi.mock("../api", () => ({
  fetchFacilities: (...args: unknown[]) => fetchFacilities(...args),
  fetchFacilityPage: (...args: unknown[]) => fetchFacilityPage(...args),
  fetchFacilitySummary: (...args: unknown[]) => fetchFacilitySummary(...args),
  fetchFacility: vi.fn(),
  createFacility: vi.fn(),
  updateFacility: vi.fn(),
  deleteFacility: vi.fn(),
}));

import FacilityListView from "../views/FacilityListView.vue";

const facilities = [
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
];

// Critério da TASK-605: trocar o idioma no seletor do topbar tem que repintar a
// tela SEM remontar o componente. Monta uma vez, troca o locale e confere que o
// MESMO nó de DOM passou a renderizar o texto em inglês.
describe("troca de idioma sem remount (módulo facilities)", () => {
  // A store de auth precisa ser populada na MESMA instância de pinia que a view
  // vai usar, senão o `usePermission()` enxerga um usuário vazio.
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    setTestLocale(DEFAULT_LOCALE);
    fetchFacilities.mockReset();
    fetchFacilities.mockResolvedValue(facilities);
    fetchFacilityPage.mockReset();
    fetchFacilityPage.mockResolvedValue({
      items: facilities,
      meta: { current_page: 1, last_page: 1, per_page: 15, total: facilities.length },
    });
    fetchFacilitySummary.mockReset();
    fetchFacilitySummary.mockResolvedValue({
      total: 2,
      active: 1,
      headquarters: 1,
      branches: 1,
      bed_capacity: 40,
      occupied_beds: 30,
      occupancy_rate: 0.75,
      active_employees: 8,
    });
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  it("repinta a listagem de PT-BR para EN sem remontar", async () => {
    const wrapper = mount(FacilityListView, { global: { plugins: [pinia] } });
    await flushPromises();

    const rootBefore = wrapper.element;

    expect(wrapper.text()).toContain("Instituições");
    expect(wrapper.text()).toContain("Nova instituição");
    expect(wrapper.text()).toContain("Ativa");
    expect(wrapper.text()).toContain("Inativa");

    setTestLocale("en");
    await nextTick();

    // O mesmo elemento continua na tela: o que reagiu foi a tradução, não o mount.
    expect(wrapper.element.isSameNode(rootBefore)).toBe(true);
    expect(wrapper.text()).toContain("Facilities");
    expect(wrapper.text()).toContain("New facility");
    expect(wrapper.text()).toContain("Active");
    expect(wrapper.text()).toContain("Inactive");
    expect(wrapper.text()).not.toContain("Nova instituição");
  });

  it("traduz o rótulo de status a partir do enum vindo da API", async () => {
    fetchFacilityPage.mockResolvedValue({
      items: [{ ...facilities[0], status: "suspended" as unknown as "active" }],
      meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
    });

    const wrapper = mount(FacilityListView, { global: { plugins: [pinia] } });
    await flushPromises();

    // Enum fora do catálogo não pode virar chave quebrada: mostra o valor cru.
    expect(wrapper.text()).toContain("suspended");
    expect(wrapper.text()).not.toContain("facilities.status.suspended");
  });
});