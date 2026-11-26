import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "../../../shared/stores/auth";

const createResident = vi.fn();
const updateResident = vi.fn();
const getResident = vi.fn();
const updateResidentPhoto = vi.fn();
const deleteResidentPhoto = vi.fn();

const push = vi.fn();

vi.mock("../api", () => ({
  listResidents: vi.fn(),
  createResident: (...args: unknown[]) => createResident(...args),
  updateResident: (...args: unknown[]) => updateResident(...args),
  getResident: (...args: unknown[]) => getResident(...args),
  deleteResident: vi.fn(),
  updateResidentPhoto: (...args: unknown[]) => updateResidentPhoto(...args),
  deleteResidentPhoto: (...args: unknown[]) => deleteResidentPhoto(...args),
}));

const listWings = vi.fn();
vi.mock("@/modules/wings/api", () => ({
  listWings: (...args: unknown[]) => listWings(...args),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ params: routeParams }),
}));

const routeParams: { id?: string } = {};

import ResidentFormView from "../views/ResidentFormView.vue";

describe("ResidentFormView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    routeParams.id = undefined;
    listWings.mockResolvedValue([]);
  });

  describe("wing field", () => {
    const wings = [
      { id: 1, name: "Ala A", floor: "Térreo", type: "wing", status: "active" },
      { id: 2, name: "Ala Velha", floor: null, type: "wing", status: "inactive" },
      { id: 3, name: "Posto Central", floor: null, type: "care_station", status: "active" },
    ];
    const apiResident = {
      id: 1,
      name: "Laís",
      birth_date: "1940-01-01",
      cpf: null,
      admission_date: "2020-01-01",
      discharge_date: null,
      room: "12",
      status: "active",
      care_status: "stable",
      photo_url: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
    };

    beforeEach(() => {
      setUser({ id: 1, name: "Enf", email: "e@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
      listWings.mockResolvedValue(wings);
    });

    const options = (wrapper: ReturnType<typeof mount>) =>
      wrapper.findAll("[data-test='input-wing'] option").map((option) => option.text());

    it("offers the active wings and no wing, and sends the chosen one", async () => {
      createResident.mockResolvedValue({ id: 5, name: "Laís" });
      const wrapper = mount(ResidentFormView, { global: { plugins: [pinia] } });
      await flushPromises();

      expect(options(wrapper)).toEqual(["Sem ala", "Ala A", "Posto Central"]);
      await wrapper.find("#nome").setValue("Laís");
      await wrapper.find("#data-nascimento").setValue("1940-01-01");
      await wrapper.find("#data-admissao").setValue("2020-01-01");
      await wrapper.get("[data-test='input-wing']").setValue("3");
      await wrapper.find("form").trigger("submit");
      await flushPromises();

      expect(createResident).toHaveBeenCalledWith(expect.objectContaining({ wing_id: 3 }));
    });

    it("keeps an inactive current wing visible and can remove the wing", async () => {
      routeParams.id = "1";
      getResident.mockResolvedValue({ ...apiResident, wing: { id: 2, name: "Ala Velha", type: "wing", floor: null } });
      updateResident.mockResolvedValue({ id: 1 });
      const wrapper = mount(ResidentFormView, { global: { plugins: [pinia] } });
      await flushPromises();

      expect(options(wrapper)).toEqual(["Sem ala", "Ala Velha (inativa)", "Ala A", "Posto Central"]);
      expect((wrapper.get("[data-test='input-wing']").element as HTMLSelectElement).value).toBe("2");

      await wrapper.get("[data-test='input-wing']").setValue("");
      await wrapper.find("form").trigger("submit");
      await flushPromises();

      expect(updateResident).toHaveBeenCalledWith(1, expect.objectContaining({ wing_id: null }));
    });

    it("shows a retry when the wings fail to load", async () => {
      listWings.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(wings);
      const wrapper = mount(ResidentFormView, { global: { plugins: [pinia] } });
      await flushPromises();

      await wrapper.get("[data-test='wing-load-error'] button").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='wing-load-error']").exists()).toBe(false);
      expect(options(wrapper)).toContain("Ala A");
    });
  });

  it("calls create with the expected payload and redirects on success", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    createResident.mockResolvedValue({ id: 1, name: "Maria" });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#nome").setValue("Maria Costa");
    await wrapper.find("#data-nascimento").setValue("1985-08-20");
    await wrapper.find("#data-admissao").setValue("2020-01-01");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createResident).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Maria Costa", status: "active" }),
    );
    expect(push).toHaveBeenCalledWith({ name: "resident-list" });
  });

  it("shows the API validation error when the request fails", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    createResident.mockRejectedValue({
      response: {
        data: {
          message: "The given data was invalid.",
          errors: { name: ["The name field is required."] },
        },
      },
    });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#nome").setValue("Maria Costa");
    await wrapper.find("#data-nascimento").setValue("1985-08-20");
    await wrapper.find("#data-admissao").setValue("2020-01-01");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("O campo Nome é obrigatório.");
    expect(push).not.toHaveBeenCalled();
  });

  it("calls update with the expected payload when editing", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    routeParams.id = "1";
    getResident.mockResolvedValue({
      id: 1,
      name: "Antigo",
      birth_date: "1970-01-01",
      cpf: null,
      admission_date: "2000-01-01",
      discharge_date: null,
      room: "1",
      status: "active",
      care_status: "special_care",
      photo_url: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });
    updateResident.mockResolvedValue({ id: 1, name: "Novo" });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    await wrapper.find("#nome").setValue("Novo Nome");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(
      (wrapper.find("#care_status").element as HTMLSelectElement).value,
    ).toBe("special_care");
    expect(updateResident).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ name: "Novo Nome", care_status: "special_care" }),
    );
    expect(push).toHaveBeenCalledWith({ name: "resident-list" });
  });

  it("opens a legacy discharge date empty, names it in the notice and validates a new one", async () => {
    setUser({ id: 1, name: "Admin", email: "admin@test.com", facility_id: 1, status: "active", roles: ["admin"] });
    routeParams.id = "17";
    const resident = {
      id: 17, name: "Residente", birth_date: "1950-01-01", cpf: null,
      admission_date: "2023-07-16", discharge_date: "2013-09-05T00:00:00.000000Z",
      room: "12", status: "active", care_status: "stable", photo_url: null,
      emergency_contact_name: null, emergency_contact_phone: null,
    };
    getResident.mockResolvedValue(resident);
    updateResident.mockResolvedValue(resident);
    const wrapper = mount(ResidentFormView, { global: { plugins: [pinia] } });
    await flushPromises();

    const discharge = wrapper.get<HTMLInputElement>("#data-alta");
    expect(discharge.element.value).toBe("");
    expect(wrapper.get("#alta-validacao").text()).toBe("A alta cadastrada \"05/09/2013\" não é posterior à admissão! Preencher corretamente!");
    expect(discharge.attributes("min")).toBe("2023-07-17");
    await wrapper.get("#quarto").setValue("13");

    for (const invalid of ["2023-07-15", "2023-07-16"]) {
      await discharge.setValue(invalid);
      expect(wrapper.get("#alta-validacao").text()).toContain("posterior a Data de admissão");
      await wrapper.get("form").trigger("submit");
      expect(updateResident).not.toHaveBeenCalled();
    }

    await discharge.setValue("2023-07-20");
    expect(wrapper.find("#alta-validacao").exists()).toBe(false);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(updateResident).toHaveBeenLastCalledWith(17, expect.objectContaining({ room: "13", discharge_date: "2023-07-20" }));
    expect(updateResident.mock.lastCall?.[1]).not.toHaveProperty("admission_date");

    await discharge.setValue("");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(updateResident).toHaveBeenLastCalledWith(17, expect.objectContaining({ discharge_date: null }));
  });

  it("normalizes ISO date fields to YYYY-MM-DD when editing", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    routeParams.id = "1";
    getResident.mockResolvedValue({
      id: 1,
      name: "Antigo",
      birth_date: "1970-01-01T00:00:00.000000Z",
      cpf: null,
      admission_date: "2000-01-01T00:00:00.000000Z",
      discharge_date: null,
      room: "12",
      status: "active",
      care_status: "stable",
      photo_url: null,
      emergency_contact_name: "Contato",
      emergency_contact_phone: "(11) 99999-9999",
    });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect((wrapper.find("#data-nascimento").element as HTMLInputElement).value).toBe(
      "1970-01-01",
    );
    expect((wrapper.find("#data-admissao").element as HTMLInputElement).value).toBe(
      "2000-01-01",
    );
    expect((wrapper.find("#quarto").element as HTMLInputElement).value).toBe("12");
    expect((wrapper.find("#contato-nome").element as HTMLInputElement).value).toBe(
      "Contato",
    );
    expect((wrapper.find("#contato-telefone").element as HTMLInputElement).value).toBe(
      "(11) 99999-9999",
    );
  });

  it("does not carry over a previous edit's discharge_date when creating", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });

    // Primeiro: edita um residente que possui discharge_date preenchido.
    routeParams.id = "1";
    getResident.mockResolvedValue({
      id: 1,
      name: "Antigo",
      birth_date: "1970-01-01T00:00:00.000000Z",
      cpf: null,
      admission_date: "2000-01-01T00:00:00.000000Z",
      discharge_date: "2024-01-01T00:00:00.000000Z",
      room: "1",
      status: "discharged",
      care_status: "stable",
      photo_url: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });

    await mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    // Depois: navega para o formulário de novo cadastro (rota sem id).
    routeParams.id = undefined;
    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#nome").setValue("Nova Maria");
    await wrapper.find("#data-nascimento").setValue("1985-08-20");
    await wrapper.find("#data-admissao").setValue("2020-01-01");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createResident).toHaveBeenCalledWith(
      expect.objectContaining({ discharge_date: null }),
    );
  });

  it("masks CPF and phone fields via imask", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    createResident.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#nome").setValue("Maria Costa");
    await wrapper.find("#data-nascimento").setValue("1985-08-20");
    await wrapper.find("#data-admissao").setValue("2020-01-01");
    await wrapper.find("#cpf").setValue("12345678900");
    await wrapper.find("#contato-telefone").setValue("11999999999");

    expect(
      (wrapper.find("#cpf").element as HTMLInputElement).value,
    ).toBe("123.456.789-00");
    expect(
      (wrapper.find("#contato-telefone").element as HTMLInputElement).value,
    ).toBe("(11) 99999-9999");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createResident).toHaveBeenCalledWith(
      expect.objectContaining({
        cpf: "12345678900",
        emergency_contact_phone: "11999999999",
      }),
    );
  });

  it("masks a landline phone (10 digits)", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#contato-telefone").setValue("1133334444");

    expect(
      (wrapper.find("#contato-telefone").element as HTMLInputElement).value,
    ).toBe("(11) 3333-4444");
  });

it("masks a mobile phone (11 digits)", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#contato-telefone").setValue("11987654321");

    expect(
      (wrapper.find("#contato-telefone").element as HTMLInputElement).value,
    ).toBe("(11) 98765-4321");
  });

  it("previews a selected photo and uploads it after creating the resident", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    createResident.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    await wrapper.find("#nome").setValue("Maria Costa");
    await wrapper.find("#data-nascimento").setValue("1985-08-20");
    await wrapper.find("#data-admissao").setValue("2020-01-01");

    const file = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    Object.defineProperty(wrapper.find("#photoFileInput").element, "files", {
      value: [file],
    });
    await wrapper.find("#photoFileInput").trigger("change");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(updateResidentPhoto).toHaveBeenCalledWith(10, file);
    expect(push).toHaveBeenCalledWith({ name: "resident-list" });
  });

  it("rejects an unsupported photo format and keeps the placeholder", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    createResident.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });

    const file = new File(["x"], "foto.gif", { type: "image/gif" });
    Object.defineProperty(wrapper.find("#photoFileInput").element, "files", {
      value: [file],
    });
    await wrapper.find("#photoFileInput").trigger("change");

    expect(updateResidentPhoto).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Foto de Perfil");
  });

  it("uploads the photo immediately when editing and updates the preview", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    routeParams.id = "1";
    getResident.mockResolvedValue({
      id: 1,
      name: "Antigo",
      birth_date: "1970-01-01",
      cpf: null,
      admission_date: "2000-01-01",
      discharge_date: null,
      room: "1",
      status: "active",
      care_status: "stable",
      photo_url: "https://example.com/old.jpg",
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });
    updateResidentPhoto.mockResolvedValue("https://example.com/new.jpg");

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    const file = new File(["x"], "nova.jpg", { type: "image/jpeg" });
    Object.defineProperty(wrapper.find("#photoFileInput").element, "files", {
      value: [file],
    });
    await wrapper.find("#photoFileInput").trigger("change");
    await flushPromises();

    expect(updateResidentPhoto).toHaveBeenCalledWith(1, file);
    expect(
      wrapper.find("img").attributes("src"),
    ).toBe("https://example.com/new.jpg");
  });

  it("removes the photo when editing and falls back to the placeholder", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    routeParams.id = "1";
    getResident.mockResolvedValue({
      id: 1,
      name: "Antigo",
      birth_date: "1970-01-01",
      cpf: null,
      admission_date: "2000-01-01",
      discharge_date: null,
      room: "1",
      status: "active",
      care_status: "stable",
      photo_url: "https://example.com/old.jpg",
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });
    deleteResidentPhoto.mockResolvedValue(undefined);

    const wrapper = mount(ResidentFormView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    const removeBtn = wrapper
      .findAll("button")
      .find((b) => b.text() === "Remover");
    expect(removeBtn).toBeDefined();
    await removeBtn!.trigger("click");
    await flushPromises();

    expect(deleteResidentPhoto).toHaveBeenCalledWith(1);
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.text()).toContain("Foto de Perfil");
  });
});
