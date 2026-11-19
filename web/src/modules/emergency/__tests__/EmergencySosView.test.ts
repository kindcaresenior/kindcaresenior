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
  fetchResidentEmergencyContacts: vi.fn(),
}));

vi.mock("@/modules/facilities/api", () => ({ fetchFacility: vi.fn() }));

import { fetchFacility, type Facility } from "@/modules/facilities/api";
import { useToast } from "@/shared/composables/useToast";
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

const facility: Facility = {
  id: 1,
  name: "Casa",
  cnpj: null,
  address: "Rua das Flores, 123",
  address_complement: "Bloco B",
  neighborhood: "Centro",
  city: "São Paulo",
  state: "SP",
  zip: "01310100",
  phone: null,
  email: null,
  status: "active",
};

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
    vi.mocked(fetchFacility).mockResolvedValue(facility);
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(current);
    vi.mocked(api.fetchResidentEmergencyContacts).mockResolvedValue([]);
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([contact(1, 2), contact(2, 1)]);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 },
    });
  });

  it("destaca o plantão e a ambulância sem repetir contatos", async () => {
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='current-name']").text()).toBe("Dra. Lívia");
    expect(wrapper.find("[data-test='primary-ambulance']").text()).toContain("Contato 2");
    expect(wrapper.findAll("[data-test='sos-contact']")).toHaveLength(0);
    expect(wrapper.find("[data-test='public-192']").attributes("href")).toBe("tel:192");
  });
  it("mantém números públicos durante a carga e com falhas", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockRejectedValue(new Error("offline"));
    vi.mocked(api.fetchCurrentOnCallShift).mockRejectedValue(new Error("offline"));
    const wrapper = mount(EmergencySosView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    expect(wrapper.find("[data-test='public-192']").exists()).toBe(true);
    await flushPromises();
    expect(wrapper.find("[data-test='public-193']").exists()).toBe(true);
    expect(wrapper.find("[data-test='public-199']").exists()).toBe(true);
    expect(wrapper.find("[data-test='on-call-error']").exists()).toBe(true);
    expect(wrapper.text()).toContain(t("emergency.contacts.loadError"));
  });
  it("oculta o médico ausente e oferece o SAMU sem ambulância", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([]);
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(null);
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='no-current-shift']").exists()).toBe(false);
    expect(wrapper.text()).toContain(t("emergency.sos.noAmbulance"));
  });

  it("exibe apenas os contatos do residente selecionado", async () => {
    vi.mocked(api.fetchResidentEmergencyContacts).mockResolvedValue([
      { id: 8, name: "João Lima", room: "12", age: 82, emergency_contact_name: "Marina Lima", emergency_contact_phone: "(11) 98765-4321" },
      { id: 9, name: "Rita Souza", room: null, age: null, emergency_contact_name: "Joana Souza", emergency_contact_phone: "11911112222" },
    ]);
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      { ...contact(2, 2), name: "Paulo Lima", type: "family", resident_id: 8 },
      { ...contact(3, 3), name: "Marina Lima", type: "family", resident_id: 8, phone: "11987654321", whatsapp: "11987654321" },
    ]);

    const wrapper = await mountView();
    const cards = () => wrapper.findAll("[data-test='sos-contact']");
    expect(cards()).toHaveLength(0);
    const search = wrapper.get("[role='combobox']");
    await search.setValue("jo");
    expect(search.attributes("aria-expanded")).toBe("false");
    await search.setValue("joa");
    await vi.waitFor(() => expect(wrapper.get("[role='option']").text()).toContain("João Lima"));
    expect(wrapper.get("[data-test='resident-option-details']").text()).toBe("Quarto 12 · 82 anos");
    expect(cards()).toHaveLength(0);
    await wrapper.get("[role='option']").trigger("mousedown");
    expect(cards()).toHaveLength(2);
    expect(cards()[0].text()).toContain("Contato principal da ficha");
    expect(cards()[0].find("a[href='https://wa.me/5511987654321']").exists()).toBe(true);
    expect(cards()[1].text()).toContain("Paulo Lima");

    await search.setValue("rita");
    expect(cards()).toHaveLength(0);
    wrapper.unmount();
  });
  it("mostra e copia o endereço da unidade", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const wrapper = await mountView();
    expect(fetchFacility).toHaveBeenCalledWith(1);
    const address = wrapper.get("[data-test='facility-address']");
    expect(address.text()).toContain("CEP 01310-100");
    expect(address.text()).toContain("Bloco B");
    expect(address.text()).toContain("Centro");

    await wrapper.get("[data-test='copy-address']").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("Rua das Flores, 123, Bloco B, Centro, São Paulo - SP, CEP 01310-100");
    expect(useToast().toasts.value.at(-1)?.message).toBe(t("emergency.sos.addressCopied"));
  });

  it("oculta o endereço quando a unidade não tem endereço ou o usuário não tem unidade", async () => {
    vi.mocked(fetchFacility).mockResolvedValue({ ...facility, address: null });
    expect((await mountView()).find("[data-test='facility-address']").exists()).toBe(false);

    vi.mocked(fetchFacility).mockClear();
    setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: null, status: "active", roles: ["admin"] });
    expect((await mountView()).find("[data-test='facility-address']").exists()).toBe(false);
    expect(fetchFacility).not.toHaveBeenCalled();
  });

  it("isola a falha do endereço e permite tentar novamente", async () => {
    vi.mocked(fetchFacility).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();
    expect(wrapper.get("[data-test='facility-address']").text()).toContain(t("emergency.sos.facilityAddressError"));
    expect(wrapper.find("[data-test='primary-ambulance']").text()).toContain("Contato 2");

    await wrapper.get("[data-test='facility-address-retry']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='copy-address']").exists()).toBe(true);
  });

  it("busca residentes só durante a digitação e permite repetir após falha", async () => {
    vi.mocked(api.fetchResidentEmergencyContacts).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();
    expect(api.fetchResidentEmergencyContacts).not.toHaveBeenCalled();

    await wrapper.get("[role='combobox']").setValue("joa");
    await vi.waitFor(() => expect(wrapper.find("[data-test='resident-search-error']").exists()).toBe(true));
    expect(api.fetchResidentEmergencyContacts).toHaveBeenCalledWith("joa");

    await wrapper.get("[data-test='resident-search-error'] button").trigger("click");
    await flushPromises();
    expect(api.fetchResidentEmergencyContacts).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[data-test='resident-search-error']").exists()).toBe(false);
  });

  it("não conta o título nas iniciais do médico", async () => {
    const wrapper = await mountView();
    expect(wrapper.get("[data-test='doctor-avatar']").text()).toBe("L");
  });

  it("mostra contatos vinculados só no residente correspondente", async () => {
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(null);
    vi.mocked(api.fetchResidentEmergencyContacts).mockResolvedValue([
      { id: 8, name: "João Lima", room: null, age: null, emergency_contact_name: null, emergency_contact_phone: null },
    ]);
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      { ...contact(1, 1), name: "Ambulância geral" },
      { ...contact(2, 2), name: "Hospital geral", type: "hospital" },
      { ...contact(3, 1), name: "Hospital do João", type: "hospital", resident_id: 8 },
      { ...contact(4, 1), name: "Dr. Particular", type: "on_call_doctor", resident_id: 8 },
      { ...contact(5, 1), name: "Hospital da Rita", type: "hospital", resident_id: 9 },
    ]);

    const wrapper = await mountView();
    const cards = () => wrapper.findAll("[data-test='sos-contact']").map((card) => card.text());
    expect(cards()).toHaveLength(1);
    expect(cards()[0]).toContain("Hospital geral");

    await wrapper.get("[role='combobox']").setValue("joa");
    await vi.waitFor(() => expect(wrapper.find("[role='option']").exists()).toBe(true));
    await wrapper.get("[role='option']").trigger("mousedown");

    expect(cards()).toHaveLength(3);
    expect(cards().join()).toContain("Hospital do João");
    expect(cards().join()).toContain("Médico particular");
    expect(cards().join()).not.toContain("Hospital da Rita");
  });

  it("diferencia lista vazia de filtro sem resultado", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([contact(2, 1)]);
    const wrapper = await mountView();
    expect(wrapper.get("[data-test='other-contacts-empty']").text()).toBe(t("emergency.sos.noOtherContacts"));
  });

  it.each(["admin", "head_nurse", "nurse", "caregiver", "doctor"])("não oferece ações de gestão para %s", async (role) => {
    setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: [role] });
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='contact-manage']").exists()).toBe(false);
    expect(wrapper.find("form").exists()).toBe(false);
  });
});
