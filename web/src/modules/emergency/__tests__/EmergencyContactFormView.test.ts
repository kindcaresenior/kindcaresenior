import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { testI18n } from "@/test/i18n";
import type { EmergencyContact } from "../types";

const push = vi.fn();
const toastPush = vi.fn();
const route = { params: {} as Record<string, string> };

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
  useRoute: () => route,
}));

vi.mock("../api", () => ({
  createEmergencyContact: vi.fn(),
  fetchEmergencyContact: vi.fn(),
  updateEmergencyContact: vi.fn(),
}));

vi.mock("@/modules/residentes/api", () => ({
  getResident: vi.fn(),
  listResidents: vi.fn(),
}));

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import { getResident, listResidents } from "@/modules/residentes/api";
import * as api from "../api";
import EmergencyContactFormView from "../views/EmergencyContactFormView.vue";

const t = (key: string) => testI18n.global.t(key);

const contact: EmergencyContact = {
  id: 4,
  facility_id: 1,
  type: "family",
  name: "Marina Costa",
  crm: null,
  medical_specialty: null,
  phone: "11987654321",
  whatsapp: null,
  same_as_phone: false,
  resident_id: 7,
  sos_priority: 2,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: "Ligar após as 8h",
};

async function mountForm() {
  const wrapper = mount(EmergencyContactFormView, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof mountForm>>;

async function fillDoctor(wrapper: Wrapper) {
  await wrapper.find("[data-test='input-crm']").setValue("142.890/sp");
  await wrapper.find("[data-test='input-name']").setValue("Dra. Lívia");
  await wrapper.find("[data-test='input-phone']").setValue("(11) 98765-4321");
}

async function submit(wrapper: Wrapper) {
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

const selectResident = async (wrapper: Wrapper) => {
  wrapper.findComponent(AutocompleteInput).vm.$emit("select", { id: 7, name: "Helena Moreira" });
  await wrapper.vm.$nextTick();
};

describe("EmergencyContactFormView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    route.params = {};
    vi.mocked(api.createEmergencyContact).mockResolvedValue(contact);
    vi.mocked(api.updateEmergencyContact).mockResolvedValue(contact);
    vi.mocked(api.fetchEmergencyContact).mockResolvedValue(contact);
    vi.mocked(getResident).mockResolvedValue({ id: 7, name: "Helena Moreira" } as never);
  });

  it("mostra CRM e especialidade só para médico", async () => {
    const wrapper = await mountForm();
    expect(wrapper.find("[data-test='doctor-fields']").exists()).toBe(true);

    await wrapper.find("[data-test='type-hospital']").setValue(true);

    expect(wrapper.find("[data-test='doctor-fields']").exists()).toBe(false);
  });

  it("mostra os exemplos de CRM e telefone vindos do catálogo", async () => {
    const wrapper = await mountForm();
    const placeholder = (field: string) => wrapper.get(`[data-test='${field}']`).attributes("placeholder");

    expect(placeholder("input-crm")).toBe("142.890/SP");
    expect(placeholder("input-phone")).toBe("(11) 90000-0000");
    expect(placeholder("input-whatsapp")).toBe("(11) 90000-0000");
  });

  it.each(["input-phone", "input-whatsapp"])("aplica a máscara certa em %s", async (field) => {
    const wrapper = await mountForm();
    const input = wrapper.find(`[data-test='${field}']`);
    const shown = async (value: string) => {
      await input.setValue(value);
      await flushPromises();
      return (input.element as HTMLInputElement).value;
    };

    expect(await shown("11987654321")).toBe("(11) 98765-4321");
    expect(await shown("1133334444")).toBe("(11) 3333-4444");
    expect(await shown("192")).toBe("192");
    expect(await shown("08001234567")).toBe("0800 123 4567");
    expect(await shown("03001234567")).toBe("0300 123 4567");
    expect(await shown("40040001")).toBe("4004-0001");
    expect(await shown("5511987654321")).toBe("5511987654321");
    expect(await shown("11abc98765")).toBe("(11) 9876-5");
  });

  it("não salva telefone inválido", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);
    await wrapper.find("[data-test='input-phone']").setValue("19256568888888");
    await flushPromises();

    await submit(wrapper);

    expect(wrapper.find("[data-test='error-phone']").text()).toBe(t("emergency.errors.phoneDigits"));
    expect(api.createEmergencyContact).not.toHaveBeenCalled();
  });

  it("mostra com máscara o contato carregado e salva só os dígitos", async () => {
    route.params = { id: "1" };
    const wrapper = await mountForm();
    const phone = wrapper.find("[data-test='input-phone']");
    expect((phone.element as HTMLInputElement).value).toBe("(11) 98765-4321");

    await phone.setValue("08001234567");
    await flushPromises();
    await submit(wrapper);

    expect(api.updateEmergencyContact).toHaveBeenCalledWith(1, expect.objectContaining({ phone: "08001234567" }));
  });

  it("cria o contato com os dados normalizados", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);
    await wrapper.find("[data-test='priority-2']").setValue(true);

    await submit(wrapper);

    expect(api.createEmergencyContact).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "on_call_doctor",
        crm: "142.890/SP",
        phone: "11987654321",
        resident_id: null,
        sos_priority: 2,
      }),
    );
    expect(toastPush).toHaveBeenCalledWith(t("emergency.form.created"));
    expect(push).toHaveBeenCalledWith({ name: "emergency-contacts" });
  });

  it("bloqueia envio duplo", async () => {
    vi.mocked(api.createEmergencyContact).mockReturnValue(new Promise(() => {}));
    const wrapper = await mountForm();
    await fillDoctor(wrapper);

    await wrapper.find("form").trigger("submit");
    await wrapper.find("form").trigger("submit");

    expect(api.createEmergencyContact).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test='save-contact']").attributes("disabled")).toBeDefined();
  });

  it("copia o telefone para o WhatsApp e desabilita o campo", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);

    await wrapper.find("[data-test='same-as-phone']").setValue(true);

    const whatsapp = wrapper.find("[data-test='input-whatsapp']");
    expect((whatsapp.element as HTMLInputElement).value).toBe("(11) 98765-4321");
    expect(whatsapp.attributes("disabled")).toBeDefined();

    await submit(wrapper);
    expect(api.createEmergencyContact).toHaveBeenCalledWith(
      expect.objectContaining({ same_as_phone: true, whatsapp: "11987654321" }),
    );
  });

  it("recusa mesmo número quando o telefone é curto", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);
    await wrapper.find("[data-test='input-phone']").setValue("192");
    await wrapper.find("[data-test='same-as-phone']").setValue(true);

    await submit(wrapper);

    expect(wrapper.find("[data-test='error-whatsapp']").text()).toBe(t("emergency.errors.whatsappDigits"));
    expect(api.createEmergencyContact).not.toHaveBeenCalled();
  });

  it("exige residente para familiar e aceita o escolhido na busca", async () => {
    const wrapper = await mountForm();
    await wrapper.find("[data-test='type-family']").setValue(true);
    await wrapper.find("[data-test='input-name']").setValue("Marina");
    await wrapper.find("[data-test='input-phone']").setValue("11987654321");
    expect(wrapper.find("[data-test='all-residents']").exists()).toBe(false);

    await submit(wrapper);
    expect(wrapper.find("[data-test='error-resident']").text()).toBe(t("emergency.errors.residentRequired"));

    await selectResident(wrapper);
    await submit(wrapper);
    expect(api.createEmergencyContact).toHaveBeenCalledWith(expect.objectContaining({ type: "family", resident_id: 7 }));
  });

  it("busca residentes pelo termo digitado", async () => {
    vi.mocked(listResidents).mockResolvedValue({ data: [{ id: 7, name: "Helena" }] } as never);
    const wrapper = await mountForm();

    const search = wrapper.findComponent(AutocompleteInput).props("search") as (term: string) => Promise<unknown[]>;

    await expect(search("hel")).resolves.toEqual([{ id: 7, name: "Helena" }]);
    expect(listResidents).toHaveBeenCalledWith(1, { search: "hel" });
  });

  it("não salva como geral um residente digitado e não escolhido", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);
    wrapper.findComponent(AutocompleteInput).vm.$emit("update:modelValue", "Hel");

    await submit(wrapper);

    expect(wrapper.find("[data-test='error-resident']").text()).toBe(t("emergency.errors.residentSelect"));
    expect(api.createEmergencyContact).not.toHaveBeenCalled();
  });

  it("permite voltar para todos os residentes", async () => {
    const wrapper = await mountForm();
    await fillDoctor(wrapper);
    await selectResident(wrapper);

    await wrapper.find("[data-test='use-all-residents']").trigger("click");
    await submit(wrapper);

    expect(api.createEmergencyContact).toHaveBeenCalledWith(expect.objectContaining({ resident_id: null }));
  });

  it("carrega a edição com o nome do residente e salva por PUT", async () => {
    route.params = { id: "4" };
    const wrapper = await mountForm();

    expect((wrapper.find("[data-test='input-name']").element as HTMLInputElement).value).toBe("Marina Costa");
    expect(wrapper.findComponent(AutocompleteInput).props("modelValue")).toBe("Helena Moreira");
    expect(wrapper.find("[data-test='form-details']").attributes("open")).toBeDefined();

    await submit(wrapper);

    expect(api.updateEmergencyContact).toHaveBeenCalledWith(4, expect.objectContaining({ resident_id: 7 }));
    expect(toastPush).toHaveBeenCalledWith(t("emergency.form.updated"));
  });

  it("envia CRM nulo ao trocar médico por outro tipo", async () => {
    route.params = { id: "4" };
    vi.mocked(api.fetchEmergencyContact).mockResolvedValue({
      ...contact,
      type: "on_call_doctor",
      crm: "142.890/SP",
      medical_specialty: "Geriatria",
      resident_id: null,
    });
    const wrapper = await mountForm();

    await wrapper.find("[data-test='type-hospital']").setValue(true);
    await submit(wrapper);

    expect(api.updateEmergencyContact).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ type: "hospital", crm: null, medical_specialty: null }),
    );
  });

  it("mostra os erros 422 traduzidos em cada campo", async () => {
    vi.mocked(api.createEmergencyContact).mockRejectedValue({
      response: {
        status: 422,
        data: {
          errors: {
            sos_priority: ["Another contact already has this SOS priority."],
            crm: ["The CRM must follow the format 142.890/SP."],
          },
        },
      },
    });
    const wrapper = await mountForm();
    await fillDoctor(wrapper);

    await submit(wrapper);

    expect(wrapper.find("[data-test='error-priority']").text()).toBe(t("emergency.errors.priorityTaken"));
    expect(wrapper.find("[data-test='error-crm']").text()).toBe(t("emergency.errors.crmFormat"));
    expect(push).not.toHaveBeenCalled();
  });

  it("mostra erro ao carregar e tenta de novo", async () => {
    route.params = { id: "4" };
    vi.mocked(api.fetchEmergencyContact).mockRejectedValueOnce(new Error("offline"));
    const wrapper = await mountForm();

    expect(wrapper.find("[data-test='form-load-error']").text()).toContain(t("emergency.form.loadError"));

    await wrapper.find("[data-test='form-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("form").exists()).toBe(true);
  });
});
