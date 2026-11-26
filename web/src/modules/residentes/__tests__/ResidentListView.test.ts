import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "../../../shared/stores/auth";
import { createMemoryHistory, createRouter } from "vue-router";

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

  it("navigates between pages and preserves filters", async () => {
    listResidents.mockImplementation(async (page: number) => ({
      data: [{ ...sampleResident, id: page }], total: 21, per_page: 20,
      current_page: page, last_page: 2,
    }));
    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.get("[data-test=previous-page]").attributes("disabled")).toBeDefined();
    await wrapper.findAll("button").find((button) => button.text().includes("Filtros"))!.trigger("click");
    await wrapper.get("[data-test=filter-status]").setValue("active");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(1, expect.objectContaining({ status: "active" }));
    await wrapper.get("[data-test=next-page]").trigger("click");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(2, expect.objectContaining({ status: "active" }));
    expect(wrapper.text()).toContain("Página 2 de 2");
    expect(wrapper.get("[data-test=next-page]").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test=previous-page]").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Página 1 de 2");
  });


  it("keeps the search term when navigating and restarts at page one for a new search", async () => {
    listResidents.mockImplementation(async (page: number) => ({
      data: [sampleResident], total: 21, per_page: 20, current_page: page, last_page: 2,
    }));
    const wrapper = mountView();
    await flushPromises();
    await wrapper.get("[data-test=search-input-desktop]").setValue("João");
    expect(wrapper.get("[data-test=next-page]").attributes("disabled")).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 450));
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(1, expect.objectContaining({ search: "João" }));
    await wrapper.get("[data-test=next-page]").trigger("click");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(2, expect.objectContaining({ search: "João" }));
  });


  it("filters birthdays and preserves the period when changing page", async () => {
    listResidents.mockImplementation(async (page: number) => ({
      data: [sampleResident], total: 21, per_page: 20, current_page: page, last_page: 2,
    }));
    const wrapper = mountView();
    await flushPromises();
    await wrapper.findAll("button").find((button) => button.text().includes("Filtros"))!.trigger("click");
    await wrapper.get("[data-test=filter-birthday]").setValue("week");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(1, expect.objectContaining({ birthday_period: "week" }));
    await wrapper.get("[data-test=next-page]").trigger("click");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(2, expect.objectContaining({ birthday_period: "week" }));
    await wrapper.findAll("button").find((button) => button.text().includes("Limpar filtros"))!.trigger("click");
    await flushPromises();
    expect(listResidents).toHaveBeenLastCalledWith(1, expect.objectContaining({ birthday_period: undefined }));
  });


  it("opens with the birthday period from the dashboard link", async () => {
    listResidents.mockResolvedValue({ data: [sampleResident], total: 1, per_page: 20, current_page: 1, last_page: 1 });
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/residentes", name: "resident-list", component: ResidentListView }] });
    await router.push({ name: "resident-list", query: { birthday_period: "week" } });
    await router.isReady();
    const wrapper = mount(ResidentListView, { global: { plugins: [pinia, router], stubs: { teleport: true, ResidentCard: true, ResidentEmptyState: true } } });
    await flushPromises();
    expect(listResidents).toHaveBeenCalledWith(1, expect.objectContaining({ birthday_period: "week" }));
    expect((wrapper.get("[data-test=filter-birthday]").element as HTMLSelectElement).value).toBe("week");
    await wrapper.get("[data-test=filter-birthday]").setValue("month");
    await flushPromises();
    expect(router.currentRoute.value.query.birthday_period).toBe("month");
    await wrapper.findAll("button").find((button) => button.text().includes("Limpar filtros"))!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.birthday_period).toBeUndefined();
    await router.push({ query: { birthday_period: "today" } });
    await flushPromises();
    expect((wrapper.get("[data-test=filter-birthday]").element as HTMLSelectElement).value).toBe("today");
    expect(listResidents).toHaveBeenLastCalledWith(1, expect.objectContaining({ birthday_period: "today" }));
  });

});