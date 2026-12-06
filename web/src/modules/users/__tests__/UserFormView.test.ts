import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const createUser = vi.fn();
const updateUser = vi.fn();
const fetchUser = vi.fn();
const routeParams: { id?: string } = {};

vi.mock("../api", () => ({
  fetchUsers: vi.fn(),
  createUser: (...args: unknown[]) => createUser(...args),
  updateUser: (...args: unknown[]) => updateUser(...args),
  fetchUser: (...args: unknown[]) => fetchUser(...args),
  updateUserPhoto: vi.fn(),
  deleteUserPhoto: vi.fn(),
}));

vi.mock("@/modules/facilities/api", () => ({
  fetchFacilities: () => Promise.resolve([
    { id: 1, name: "Unidade Centro" },
    { id: 2, name: "Unidade Norte" },
  ]),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: routeParams }),
}));

import UserFormView from "../views/UserFormView.vue";

const admin = { id: 1, name: "Admin", email: "admin@test.com", facility_id: 1, status: "active", roles: ["admin"] };

function mountForm() {
  return mount(UserFormView, {
    global: { stubs: { RouterLink: { template: "<a><slot /></a>", props: ["to"] } } },
  });
}

describe("UserFormView facility", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    routeParams.id = undefined;
    setUser(admin);
  });

  it("shows the employee email conflict in the email field", async () => {
    createUser.mockRejectedValue({ response: { data: { errors: { email: ["An employee with this email already exists."] } } } });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("#name").setValue("Maria Souza");
    await wrapper.get("#email").setValue("maria@test.com");
    await wrapper.get("#password").setValue("senha-segura-123");
    await wrapper.get("#password-confirmation").setValue("senha-segura-123");
    await wrapper.get("input[type='radio'][value='caregiver']").setValue(true);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Já existe um funcionário com este e-mail.");
  });

  it("starts with the admin facility and sends the chosen one on create", async () => {
    createUser.mockResolvedValue({ id: 9, name: "Maria", email: "maria@test.com", facility_id: 2, status: "active", roles: ["caregiver"] });
    const wrapper = mountForm();
    await flushPromises();

    const select = wrapper.get("[data-test='facility-select']");
    expect((select.element as HTMLSelectElement).value).toBe("1");
    await select.setValue("2");

    await wrapper.get("#name").setValue("Maria Souza");
    await wrapper.get("#email").setValue("maria@test.com");
    await wrapper.get("#password").setValue("senha-segura-123");
    await wrapper.get("#password-confirmation").setValue("senha-segura-123");
    await wrapper.get("input[type='radio'][value='caregiver']").setValue(true);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ facility_id: 2 }));
  });

  it.each(["nutritionist", "kitchen"])("creates a user with the %s role", async (role) => {
    createUser.mockResolvedValue({ id: 9, name: "Maria", email: "maria@test.com", facility_id: 1, status: "active", roles: [role] });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("#name").setValue("Maria Souza");
    await wrapper.get("#email").setValue("maria@test.com");
    await wrapper.get("#password").setValue("senha-segura-123");
    await wrapper.get("#password-confirmation").setValue("senha-segura-123");
    await wrapper.get(`input[type='radio'][value='${role}']`).setValue(true);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ role }));
  });

  it.each([
    ["", "Repita a senha para confirmar."],
    ["senha-errada-123", "As senhas não coincidem"],
  ])("refuses a new password with confirmation \"%s\" without calling the API", async (confirmation, message) => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("#name").setValue("Maria Souza");
    await wrapper.get("#email").setValue("maria@test.com");
    await wrapper.get("#password").setValue("senha-segura-123");
    await wrapper.get("#password-confirmation").setValue(confirmation);
    await wrapper.get("input[type='radio'][value='caregiver']").setValue(true);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createUser).not.toHaveBeenCalled();
    expect(wrapper.get("#password-confirmation").attributes("aria-invalid")).toBe("true");
    expect(wrapper.text()).toContain(message);
  });

  it("refuses changing a password on edit with an empty confirmation, and keeps it when both stay empty", async () => {
    routeParams.id = "5";
    fetchUser.mockResolvedValue({ id: 5, name: "Rita", email: "rita@test.com", facility_id: 2, status: "active", roles: ["nurse"] });
    updateUser.mockResolvedValue({ id: 5, name: "Rita", email: "rita@test.com", facility_id: 2, status: "active", roles: ["nurse"] });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("#password").setValue("nova-senha-123");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(updateUser).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Repita a senha para confirmar.");

    await wrapper.get("#password").setValue("");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(updateUser.mock.calls[0][1]).not.toHaveProperty("password");
  });

  it("loads the user facility when editing", async () => {
    routeParams.id = "5";
    fetchUser.mockResolvedValue({ id: 5, name: "Rita", email: "rita@test.com", facility_id: 2, status: "active", roles: ["nurse"] });
    updateUser.mockResolvedValue({ id: 5, name: "Rita", email: "rita@test.com", facility_id: 2, status: "active", roles: ["nurse"] });
    const wrapper = mountForm();
    await flushPromises();

    expect((wrapper.get("[data-test='facility-select']").element as HTMLSelectElement).value).toBe("2");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(updateUser).toHaveBeenCalledWith(5, expect.objectContaining({ facility_id: 2 }));
  });

  it.each([
    [5, "Ao salvar, esta pessoa será desconectada de todos os dispositivos."],
    [admin.id, "Ao salvar, suas outras sessões serão encerradas."],
  ])("warns that the sessions end only while a new password is typed (user %i)", async (id, text) => {
    routeParams.id = String(id);
    fetchUser.mockResolvedValue({ id, name: "Rita", email: "rita@test.com", facility_id: 1, status: "active", roles: ["admin"] });
    const wrapper = mountForm();
    await flushPromises();
    const notice = "[data-test='password-sessions-notice']";

    expect(wrapper.find(notice).exists()).toBe(false);
    await wrapper.get("#password").setValue("nova-senha-123");
    expect(wrapper.get(`${notice} span:last-child`).text()).toBe(text);
    await wrapper.get("#password").setValue("");
    expect(wrapper.find(notice).exists()).toBe(false);
  });

  it("does not warn about sessions when creating a user", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("#password").setValue("nova-senha-123");

    expect(wrapper.find("[data-test='password-sessions-notice']").exists()).toBe(false);
  });
});
