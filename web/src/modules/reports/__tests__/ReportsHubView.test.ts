import { describe, expect, it, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "@/shared/stores/auth";
import ReportsHubView from "../views/ReportsHubView.vue";

const createTestRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      { path: "/reports/resident-evolution", name: "resident-evolution-report", component: { template: "<div />" } },
      { path: "/reports/nursing-evolutions", name: "reports-nursing-evolutions", component: { template: "<div />" } },
      {
        path: "/reports/occupancy",
        name: "reports-occupancy",
        component: { template: "<div />" },
      },
      {
        path: "/reports/medication-adherence",
        name: "reports-medication-adherence",
        component: { template: "<div />" },
      },
      {
        path: "/reports/stock",
        name: "reports-stock",
        component: { template: "<div />" },
      },
      { path: "/reports/stock-movements", name: "reports-stock-movements", component: { template: "<div />" } },
      {
        path: "/reports/nutrition",
        name: "reports-nutrition",
        component: { template: "<div />" },
      },
      {
        path: "/dashboard/history",
        name: "dashboard-history",
        component: { template: "<div />" },
      },
    ],
  });

const mountWithUser = async (roles: string[]) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "User",
    email: "user@test.com",
    facility_id: 1,
    status: "active",
    roles,
  });

  const router = createTestRouter();
  const wrapper = mount(ReportsHubView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/reports");
  await router.isReady();
  await flushPromises();
  return { wrapper };
};

describe("ReportsHubView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it.each(["admin", "nurse", "caregiver"])("shows resident evolution for %s", async (role) => {
    const { wrapper } = await mountWithUser([role]);
    expect(wrapper.get("[data-test='report-card-resident-evolution']").attributes("href")).toBe("/reports/resident-evolution");
  });

  it.each(["admin", "nurse"])("shows stock movements for %s", async (role) => {
    const { wrapper } = await mountWithUser([role]);
    expect(wrapper.get("[data-test='report-card-stock-movements']").attributes("href")).toBe("/reports/stock-movements");
    expect(wrapper.text()).toContain("Movimentações de Estoque");
  });

  it.each(["caregiver", "nutritionist", "kitchen"])("hides stock movements for %s", async (role) => {
    const { wrapper } = await mountWithUser([role]);
    expect(wrapper.find("[data-test='report-card-stock-movements']").exists()).toBe(false);
  });

  it("renderiza cabeçalho com badge, título e subtítulo", async () => {
    const { wrapper } = await mountWithUser(["admin"]);

    expect(wrapper.find("[data-test='reports-hub']").exists()).toBe(true);
    expect(wrapper.find("[data-test='module-badge']").text()).toContain(
      "Relatórios",
    );
    expect(wrapper.find("[data-test='page-title']").text()).toContain(
      "Central de Relatórios",
    );
    expect(wrapper.find("[data-test='page-subtitle']").exists()).toBe(true);
  });

  it("admin vê os 4 cards de relatório", async () => {
    const { wrapper } = await mountWithUser(["admin"]);

    expect(wrapper.find("[data-test='report-card-occupancy']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='report-card-medication-adherence']").exists(),
    ).toBe(true);
    expect(wrapper.find("[data-test='report-card-stock']").exists()).toBe(true);
    expect(wrapper.find("[data-test='report-card-nutrition']").exists()).toBe(true);
  });

  it("enfermeiro vê occupancy/adherence/stock/nutrition (nurse entra na nutrition)", async () => {
    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='report-card-occupancy']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='report-card-medication-adherence']").exists(),
    ).toBe(true);
    expect(wrapper.find("[data-test='report-card-stock']").exists()).toBe(true);
    expect(wrapper.find("[data-test='report-card-nutrition']").exists()).toBe(true);
  });

  it("nutricionista vê apenas o card de nutrição", async () => {
    const { wrapper } = await mountWithUser(["nutritionist"]);

    expect(wrapper.find("[data-test='report-card-occupancy']").exists()).toBe(false);
    expect(
      wrapper.find("[data-test='report-card-medication-adherence']").exists(),
    ).toBe(false);
    expect(wrapper.find("[data-test='report-card-stock']").exists()).toBe(false);
    expect(wrapper.find("[data-test='report-card-nutrition']").exists()).toBe(true);
  });

  it("cuidador vê o relatório de evoluções", async () => {
    const { wrapper } = await mountWithUser(["caregiver"]);
    expect(wrapper.find("[data-test='report-card-nursing-evolutions']").exists()).toBe(true);

    expect(wrapper.find("[data-test='report-card-occupancy']").exists()).toBe(false);
    expect(
      wrapper.find("[data-test='report-card-medication-adherence']").exists(),
    ).toBe(false);
    expect(wrapper.find("[data-test='report-card-stock']").exists()).toBe(false);
    expect(wrapper.find("[data-test='report-card-nutrition']").exists()).toBe(false);
  });

  it("card de relatório aponta para a rota do relatório", async () => {
    const { wrapper } = await mountWithUser(["admin"]);

    const occupancy = wrapper.find("[data-test='report-card-occupancy']");
    expect(occupancy.attributes("href")).toBe("/reports/occupancy");
  });

  it("mostra o link de histórico para papéis permitidos", async () => {
    const { wrapper } = await mountWithUser(["nurse"]);

    const link = wrapper.find("[data-test='reports-history-cta']");
    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toBe("/dashboard/history");
  });

  it("esconde o link de histórico para nutricionista", async () => {
    const { wrapper } = await mountWithUser(["nutritionist"]);

    expect(wrapper.find("[data-test='reports-history-link']").exists()).toBe(false);
  });
});
