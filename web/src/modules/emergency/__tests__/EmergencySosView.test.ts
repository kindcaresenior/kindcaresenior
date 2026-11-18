import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { testI18n } from "@/test/i18n";
import type { EmergencyContact, OnCallShift } from "../types";

vi.mock("../api", () => ({
  fetchCurrentOnCallShift: vi.fn(),
  fetchEmergencyContacts: vi.fn(),
  fetchOnCallShifts: vi.fn(),
}));

import * as api from "../api";
import EmergencySosView from "../views/EmergencySosView.vue";

const t = (key: string) => testI18n.global.t(key);

const contact = (id: number, sos_priority: EmergencyContact["sos_priority"]): EmergencyContact => ({
  id,
  facility_id: 1,
  type: "ambulance",
  name: `Contato ${id}`,
  crm: null,
  medical_specialty: null,
  phone: "192",
  whatsapp: null,
  same_as_phone: false,
  resident_id: null,
  sos_priority,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: null,
});

const current: OnCallShift = {
  id: 5,
  facility_id: 1,
  emergency_contact_id: 1,
  user_id: null,
  contact_name: "Dra. Lívia",
  crm: "123.456/SP",
  specialty: null,
  phone: "11987654321",
  whatsapp: null,
  starts_at: "2026-11-21 07:00",
  ends_at: "2026-11-21 13:00",
};

async function mountView() {
  const wrapper = mount(EmergencySosView, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return wrapper;
}

describe("EmergencySosView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: ["admin"] });
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(current);
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([contact(1, 2), contact(2, 1)]);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 },
    });
  });

  it("mostra o plantão e os contatos na ordem de acionamento", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='current-name']").text()).toBe("Dra. Lívia");
    expect(wrapper.findAll("[data-test='contact-name']").map((name) => name.text())).toEqual([
      "Contato 2",
      "Contato 1",
    ]);
    expect(wrapper.find("[data-test='sos-priority-3']").exists()).toBe(false);
  });

  it("não oferece gestão nem para quem pode gerenciar", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='contact-manage']").exists()).toBe(false);
    expect(wrapper.find("[data-test='new-contact']").exists()).toBe(false);
    expect(wrapper.find("form").exists()).toBe(false);
    expect(wrapper.find("[data-test='call']").exists()).toBe(true);
  });

  it("mostra o estado vazio", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([]);

    expect((await mountView()).find("[data-test='sos-empty']").text()).toContain(t("emergency.contacts.empty"));
  });

  it("permite tentar de novo quando a carga falha", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='sos-error']").text()).toContain(t("emergency.contacts.loadError"));

    await wrapper.find("[data-test='sos-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.findAll("[data-test='contact-card']")).toHaveLength(2);
  });
});
