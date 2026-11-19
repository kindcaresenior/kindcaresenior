import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const listWings = vi.fn();
const deactivateWing = vi.fn();
const toast = vi.fn();

vi.mock("../api", () => ({
  listWings: (...args: unknown[]) => listWings(...args),
  deactivateWing: (...args: unknown[]) => deactivateWing(...args),
}));

vi.mock("@/shared/composables/useToast", () => ({ useToast: () => ({ push: toast }) }));

import WingListView from "../views/WingListView.vue";

const wings = [
  { id: 1, name: "Ala A", floor: "Térreo", type: "wing", status: "active" },
  { id: 2, name: "Posto Central", floor: null, type: "care_station", status: "inactive" },
];

const asRole = (role: string) =>
  setUser({ id: 1, name: "Pessoa", email: "p@test.com", facility_id: 1, status: "active", roles: [role] });

function mountList() {
  return mount(WingListView, {
    global: { stubs: { RouterLink: { template: "<a :data-to='JSON.stringify(to)'><slot /></a>", props: ["to"] } } },
    attachTo: document.body,
  });
}

describe("WingListView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    asRole("admin");
  });

  it("shows the loading state while the list loads", async () => {
    listWings.mockReturnValue(new Promise(() => {}));
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test='wings-loading']").exists()).toBe(true);
    wrapper.unmount();
  });

  it("lists name, type, floor and status", async () => {
    listWings.mockResolvedValue(wings);
    const wrapper = mountList();
    await flushPromises();

    const rows = wrapper.findAll("[data-test='wing-row']");
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain("Ala A");
    expect(rows[0].text()).toContain("Ala · Térreo");
    expect(rows[0].text()).toContain("Ativa");
    expect(rows[1].text()).toContain("Posto de atendimento · Sem andar");
    expect(rows[1].text()).toContain("Inativa");
    wrapper.unmount();
  });

  it("shows the empty state", async () => {
    listWings.mockResolvedValue([]);
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test='wings-empty']").text()).toBe("Nenhuma ala cadastrada.");
    wrapper.unmount();
  });

  it("shows the error and retries", async () => {
    listWings.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(wings);
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test='wings-error']").exists()).toBe(true);
    await wrapper.get("[data-test='wings-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.findAll("[data-test='wing-row']")).toHaveLength(2);
    wrapper.unmount();
  });

  it("lets the admin deactivate an active wing", async () => {
    listWings.mockResolvedValue(structuredClone(wings));
    deactivateWing.mockResolvedValue(undefined);
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test='deactivate-wing-2']").exists()).toBe(false);
    await wrapper.get("[data-test='deactivate-wing-1']").trigger("click");
    await flushPromises();
    (document.querySelector("[data-test='confirm-action']") as HTMLButtonElement).click();
    await flushPromises();

    expect(deactivateWing).toHaveBeenCalledWith(1);
    expect(wrapper.findAll("[data-test='wing-status']")[0].text()).toBe("Inativa");
    expect(toast).toHaveBeenCalledWith("Ala desativada.", "success");
    wrapper.unmount();
  });

  it("does not offer Desativar to a nurse", async () => {
    asRole("nurse");
    listWings.mockResolvedValue(wings);
    const wrapper = mountList();
    await flushPromises();

    expect(wrapper.find("[data-test='edit-wing-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='deactivate-wing-1']").exists()).toBe(false);
    wrapper.unmount();
  });
});
