import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { testI18n } from "@/test/i18n";
import type { EmergencyContact, OnCallShift } from "../types";

const toastPush = vi.fn();

vi.mock("../api", () => ({
  createOnCallShifts: vi.fn(),
  deleteEmergencyContact: vi.fn(),
  deleteOnCallShift: vi.fn(),
  fetchCurrentOnCallShift: vi.fn(),
  fetchEmergencyContacts: vi.fn(),
  fetchOnCallShifts: vi.fn(),
  updateOnCallShift: vi.fn(),
}));

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import * as api from "../api";
import OnCallListView from "../views/OnCallListView.vue";

const t = (key: string) => testI18n.global.t(key);

const doctor = (id: number, name: string): EmergencyContact => ({
  id,
  facility_id: 1,
  type: "on_call_doctor",
  name,
  crm: `${id}23.456/SP`,
  medical_specialty: null,
  phone: "11987654321",
  whatsapp: null,
  same_as_phone: false,
  resident_id: null,
  sos_priority: 1,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: null,
});

const shift = (id: number, starts_at: string, ends_at: string, overrides: Partial<OnCallShift> = {}): OnCallShift => ({
  id,
  facility_id: 1,
  emergency_contact_id: 1,
  user_id: null,
  contact_name: "Dra. Lívia",
  crm: "123.456/SP",
  specialty: null,
  phone: "11987654321",
  whatsapp: null,
  starts_at,
  ends_at,
  ...overrides,
});

const page = (data: OnCallShift[], lastPage = 1) => ({
  data,
  meta: { current_page: 1, last_page: lastPage, per_page: 20, total: data.length },
});

let pinia: ReturnType<typeof createPinia>;

async function mountView() {
  const wrapper = mount(OnCallListView, {
    global: { plugins: [pinia], stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof mountView>>;

const asRole = (...roles: string[]) =>
  setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles });

async function fillRow(wrapper: Wrapper, index: number, doctorId: number, start: string, end: string) {
  const row = wrapper.findAll("[data-test='draft-row']")[index];
  await row.find("[data-test='draft-doctor']").setValue(String(doctorId));
  await row.find("[data-test='draft-start']").setValue(start);
  await row.find("[data-test='draft-end']").setValue(end);
}

describe("OnCallListView", () => {
  it("oferece só médicos sem vínculo e mantém o atual na edição", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      doctor(1, "Dra. Lívia"),
      { ...doctor(3, "Dr. Particular"), resident_id: 8 },
    ]);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(
      page([shift(5, "2026-11-21 07:00", "2026-11-21 13:00", { emergency_contact_id: 3, contact_name: "Dr. Particular" })]),
    );
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='draft-doctor']").text()).not.toContain("Dr. Particular");

    await wrapper.find("[data-test='edit-shift']").trigger("click");
    expect(wrapper.find("[data-test='edit-doctor']").text()).toContain("Dr. Particular");
  });

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    asRole("admin");
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(null);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([]));
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([doctor(1, "Dra. Lívia"), doctor(2, "Dr. Paulo")]);
    vi.mocked(api.createOnCallShifts).mockResolvedValue([]);
  });

  it("salva dois médicos no mesmo dia em um único envio", async () => {
    const wrapper = await mountView();
    await fillRow(wrapper, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");
    await wrapper.find("[data-test='add-draft']").trigger("click");

    const second = wrapper.findAll("[data-test='draft-row']")[1];
    expect((second.find("[data-test='draft-start']").element as HTMLInputElement).value).toBe("2026-11-21T13:00");

    await second.find("[data-test='draft-doctor']").setValue("2");
    await second.find("[data-test='draft-end']").setValue("2026-11-21T19:00");
    expect(second.find("[data-test='draft-duration']").text()).toBe("6 h");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.createOnCallShifts).toHaveBeenCalledTimes(1);
    expect(api.createOnCallShifts).toHaveBeenCalledWith([
      { emergency_contact_id: 1, starts_at: "2026-11-21 07:00", ends_at: "2026-11-21 13:00" },
      { emergency_contact_id: 2, starts_at: "2026-11-21 13:00", ends_at: "2026-11-21 19:00" },
    ]);
    expect(toastPush).toHaveBeenCalledWith(t("emergency.onCall.saved"));
  });

  it("desabilita a edição enquanto a lista é salva", async () => {
    vi.mocked(api.createOnCallShifts).mockReturnValue(new Promise(() => {}));
    const wrapper = await mountView();
    await fillRow(wrapper, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='draft-fields']").attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='draft-end']").element.matches(":disabled")).toBe(true);
    expect(wrapper.find("[data-test='add-draft']").element.matches(":disabled")).toBe(true);
  });

  it("valida período longo e sobreposição antes de enviar", async () => {
    const wrapper = await mountView();
    await fillRow(wrapper, 0, 1, "2026-11-21T07:00", "2026-11-29T07:00");

    expect(wrapper.find("[data-test='draft-error-end']").text()).toBe(t("emergency.errors.tooLong"));

    await wrapper.find("[data-test='draft-end']").setValue("2026-11-21T13:00");
    await wrapper.find("[data-test='add-draft']").trigger("click");
    await fillRow(wrapper, 1, 2, "2026-11-21T12:00", "2026-11-21T14:00");

    expect(wrapper.findAll("[data-test='draft-error-start']")).toHaveLength(2);

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.createOnCallShifts).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='drafts-error']").text()).toBe(t("emergency.onCall.fixDrafts"));
  });

  it("mostra o erro da API na linha e preserva o rascunho", async () => {
    vi.mocked(api.createOnCallShifts).mockRejectedValue({
      response: { status: 422, data: { errors: { "shifts.0.starts_at": ["This period overlaps another on-call shift."] } } },
    });
    const wrapper = await mountView();
    await fillRow(wrapper, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='draft-error-start']").text()).toBe(t("emergency.errors.overlap"));
    expect((wrapper.find("[data-test='draft-end']").element as HTMLInputElement).value).toBe("2026-11-21T13:00");
  });

  it("avisa sobre intervalo sem médico sem bloquear o envio", async () => {
    const wrapper = await mountView();
    await fillRow(wrapper, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");
    await wrapper.find("[data-test='add-draft']").trigger("click");
    await fillRow(wrapper, 1, 2, "2026-11-22T07:00", "2026-11-22T13:00");

    expect(wrapper.findAll("[data-test='coverage-gap']")).toHaveLength(1);

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.createOnCallShifts).toHaveBeenCalled();
  });

  it("orienta o cadastro quando não há médicos", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([]);
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='no-doctors']").text()).toContain(t("emergency.onCall.noDoctors"));
    expect(wrapper.find("[data-test='draft-row']").exists()).toBe(false);
  });

  it.each(["nurse", "caregiver", "doctor"])("mostra a lista a %s somente para leitura", async (role) => {
    asRole(role);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='shift-row']").exists()).toBe(true);
    expect(wrapper.find("[data-test='draft-builder']").exists()).toBe(false);
    expect(wrapper.find("[data-test='shift-manage']").exists()).toBe(false);
    expect(api.fetchEmergencyContacts).not.toHaveBeenCalled();
  });

  it("agrupa por dia e marca o plantão vigente", async () => {
    const current = shift(1, "2026-11-21 07:00", "2026-11-21 13:00");
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(current);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(
      page([current, shift(2, "2026-11-21 13:00", "2026-11-21 19:00"), shift(3, "2026-11-22 07:00", "2026-11-27 07:00")]),
    );
    const wrapper = await mountView();

    expect(wrapper.findAll("[data-test='shift-day']")).toHaveLength(2);
    expect(wrapper.findAll("[data-test='now-badge']")).toHaveLength(1);
    expect(wrapper.findAll("[data-test='shift-duration']")[2].text()).toBe("5 dias");
  });

  it("filtra por data e recusa intervalo invertido", async () => {
    const wrapper = await mountView();
    vi.mocked(api.fetchOnCallShifts).mockClear();

    await wrapper.find("[data-test='filter-from']").setValue("2026-11-21");
    await wrapper.find("[data-test='filter-from']").trigger("change");
    expect(api.fetchOnCallShifts).toHaveBeenCalledWith(expect.objectContaining({ from: "2026-11-21", page: 1 }));

    vi.mocked(api.fetchOnCallShifts).mockClear();
    await wrapper.find("[data-test='filter-to']").setValue("2026-11-20");
    await wrapper.find("[data-test='filter-to']").trigger("change");

    expect(wrapper.find("[data-test='range-error']").exists()).toBe(true);
    expect(api.fetchOnCallShifts).not.toHaveBeenCalled();
  });

  it("edita enviando só o que mudou", async () => {
    vi.mocked(api.updateOnCallShift).mockResolvedValue(shift(1, "2026-11-21 07:00", "2026-11-21 12:00"));
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    const wrapper = await mountView();

    await wrapper.find("[data-test='edit-shift']").trigger("click");
    await wrapper.find("[data-test='edit-end']").setValue("2026-11-21T12:00");
    await wrapper.find("#on-call-edit-form").trigger("submit");
    await flushPromises();

    expect(api.updateOnCallShift).toHaveBeenCalledWith(1, { ends_at: "2026-11-21 12:00" });
    expect(wrapper.find("#on-call-edit-form").exists()).toBe(false);
  });

  it("mantém a edição aberta com o erro da API", async () => {
    vi.mocked(api.updateOnCallShift).mockRejectedValue({
      response: { status: 422, data: { errors: { starts_at: ["This period overlaps another on-call shift."] } } },
    });
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    const wrapper = await mountView();

    await wrapper.find("[data-test='edit-shift']").trigger("click");
    await wrapper.find("[data-test='edit-end']").setValue("2026-11-21T12:00");
    await wrapper.find("#on-call-edit-form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='edit-error-start']").text()).toBe(t("emergency.errors.overlap"));
  });

  it("exclui depois de confirmar", async () => {
    vi.mocked(api.deleteOnCallShift).mockResolvedValue();
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    const wrapper = await mountView();

    await wrapper.find("[data-test='delete-shift']").trigger("click");
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(api.deleteOnCallShift).toHaveBeenCalledWith(1);
    expect(toastPush).toHaveBeenCalledWith(t("emergency.onCall.deleted"), "success");
  });

  it("mostra erro de carga e tenta de novo", async () => {
    vi.mocked(api.fetchOnCallShifts).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='shifts-error']").text()).toContain(t("emergency.onCall.loadError"));

    await wrapper.find("[data-test='shifts-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='shifts-empty']").exists()).toBe(true);
  });
});
