import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { testI18n } from "@/test/i18n";
import type { EmergencyContact, OnCallShift } from "../types";

const toastPush = vi.fn();

vi.mock("../api", () => ({
  deleteEmergencyContact: vi.fn(),
  fetchCurrentOnCallShift: vi.fn(),
  fetchEmergencyContacts: vi.fn(),
  fetchOnCallShifts: vi.fn(),
}));

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import * as api from "../api";
import EmergencyContactsView from "../views/EmergencyContactsView.vue";

const t = (key: string) => testI18n.global.t(key);

const contact = (id: number, overrides: Partial<EmergencyContact> = {}): EmergencyContact => ({
  id,
  facility_id: 1,
  type: "ambulance",
  name: `Contato ${id}`,
  crm: null,
  medical_specialty: null,
  phone: "08001234567",
  whatsapp: null,
  same_as_phone: false,
  resident_id: null,
  sos_priority: 1,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: null,
  ...overrides,
});

const current: OnCallShift = {
  id: 5,
  facility_id: 1,
  emergency_contact_id: 1,
  user_id: null,
  contact_name: "Dra. Lívia",
  crm: "123.456/SP",
  specialty: "Geriatria",
  phone: "11987654321",
  whatsapp: "11987654321",
  starts_at: "2026-11-21 07:00",
  ends_at: "2026-11-21 13:00",
};

let pinia: ReturnType<typeof createPinia>;

async function mountView() {
  const wrapper = mount(EmergencyContactsView, {
    global: { plugins: [pinia], stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return wrapper;
}

const asRole = (...roles: string[]) =>
  setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles });

const names = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper.findAll("[data-test='contact-name']").map((item) => item.text());

describe("EmergencyContactsView", () => {
  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    asRole("admin");
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([contact(1)]);
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(current);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue({
      data: [current, { ...current, id: 6, contact_name: "Dr. Paulo", starts_at: "2026-11-21 13:00", ends_at: "2026-11-21 19:00" }],
      meta: { current_page: 1, last_page: 1, per_page: 10, total: 2 },
    });
  });

  it.each([["admin"], ["head_nurse", "nurse"]])("mostra as ações de gestão para %s", async (...roles) => {
    asRole(...roles);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='new-contact']").exists()).toBe(true);
    expect(wrapper.find("[data-test='contact-manage']").exists()).toBe(true);
  });

  it.each(["nurse", "caregiver", "doctor"])("deixa %s somente com consulta e acionamento", async (role) => {
    asRole(role);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='new-contact']").exists()).toBe(false);
    expect(wrapper.find("[data-test='contact-manage']").exists()).toBe(false);
    expect(wrapper.find("[data-test='contact-card'] [data-test='call']").attributes("href")).toBe("tel:08001234567");
  });

  it("mostra o médico vigente e os próximos sem repeti-lo", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='current-name']").text()).toBe("Dra. Lívia");
    expect(wrapper.find("[data-test='current-shift'] [data-test='whatsapp']").attributes("href")).toBe(
      "https://wa.me/5511987654321",
    );
    const upcoming = wrapper.findAll("[data-test='upcoming-shift']");
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].text()).toContain("Dr. Paulo");
  });

  it("avisa quando não há médico de plantão", async () => {
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(null);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='no-current-shift']").text()).toContain(t("emergency.onCallNow.noneTitle"));
  });

  it("mantém os contatos quando o plantão falha e permite tentar de novo", async () => {
    vi.mocked(api.fetchCurrentOnCallShift).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='on-call-error']").text()).toContain(t("emergency.onCallNow.loadError"));
    expect(names(wrapper)).toEqual(["Contato 1"]);

    await wrapper.find("[data-test='on-call-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='current-shift']").exists()).toBe(true);
  });

  it("mantém o plantão quando os contatos falham", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='contacts-error']").text()).toContain(t("emergency.contacts.loadError"));
    expect(wrapper.find("[data-test='current-shift']").exists()).toBe(true);

    await wrapper.find("[data-test='contacts-retry']").trigger("click");
    await flushPromises();
    expect(names(wrapper)).toEqual(["Contato 1"]);
  });

  it("mostra o estado vazio", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([]);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='contacts-empty']").text()).toContain(t("emergency.contacts.empty"));
  });

  it("filtra, conta e avisa quando o filtro não tem resultado", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      contact(1),
      contact(2, { type: "family", resident_id: 3, phone: "11987654321" }),
    ]);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='filter-family']").text()).toContain("(1)");
    expect(wrapper.find("[data-test='linked-badge']").text()).toBe(t("emergency.contacts.linked"));

    await wrapper.find("[data-test='filter-family']").trigger("click");
    expect(names(wrapper)).toEqual(["Contato 2"]);

    await wrapper.find("[data-test='scope-general']").trigger("click");
    expect(wrapper.find("[data-test='contacts-no-match']").exists()).toBe(true);
  });

  it("mostra os detalhes só quando existem", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      contact(1, { response_time_notes: "15 a 20 minutos" }),
      contact(2),
    ]);
    const wrapper = await mountView();

    expect(wrapper.findAll("[data-test='contact-details']")).toHaveLength(1);
    expect(wrapper.find("[data-test='contact-details']").text()).toContain("15 a 20 minutos");
  });

  it("exclui depois de confirmar", async () => {
    vi.mocked(api.deleteEmergencyContact).mockResolvedValue();
    const wrapper = await mountView();

    await wrapper.find("[data-test='delete-contact']").trigger("click");
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(api.deleteEmergencyContact).toHaveBeenCalledWith(1);
    expect(names(wrapper)).toEqual([]);
    expect(toastPush).toHaveBeenCalledWith(t("emergency.contacts.deleted"), "success");
  });

  it("mantém o contato e traduz o 409", async () => {
    vi.mocked(api.deleteEmergencyContact).mockRejectedValue({
      response: { status: 409, data: { message: "This contact has current or upcoming on-call shifts." } },
    });
    const wrapper = await mountView();

    await wrapper.find("[data-test='delete-contact']").trigger("click");
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(names(wrapper)).toEqual(["Contato 1"]);
    expect(toastPush).toHaveBeenCalledWith(t("emergency.errors.contactScheduled"), "error");
  });
});
