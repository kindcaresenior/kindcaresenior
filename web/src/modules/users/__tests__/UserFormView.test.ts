import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const createUser = vi.fn();
const updateUser = vi.fn();
const fetchUser = vi.fn();
const resendInvitation = vi.fn();
const revokeInvitation = vi.fn();
const routeParams: { id?: string } = {};

vi.mock("../api", () => ({
  fetchUsers: vi.fn(),
  createUser: (...args: unknown[]) => createUser(...args),
  updateUser: (...args: unknown[]) => updateUser(...args),
  fetchUser: (...args: unknown[]) => fetchUser(...args),
  updateUserPhoto: vi.fn(),
  deleteUserPhoto: vi.fn(),
  resendInvitation: (...args: unknown[]) => resendInvitation(...args),
  revokeInvitation: (...args: unknown[]) => revokeInvitation(...args),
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

describe("UserFormView e-mail invitation (TASK-781c)", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    routeParams.id = undefined;
  });

  async function fillIdentity(wrapper: ReturnType<typeof mountForm>) {
    await wrapper.get("#name").setValue("Maria Souza");
    await wrapper.get("#email").setValue("maria@test.com");
    await wrapper.get("input[type='radio'][value='caregiver']").setValue(true);
  }

  it("shows the invitation option disabled, with the reason, while the installation has it off", async () => {
    setUser({ ...admin, features: { invitations: false } });
    const wrapper = mountForm();
    await flushPromises();

    const checkbox = wrapper.get("[data-test='input-send-invitation']");
    expect(checkbox.attributes("disabled")).toBeDefined();
    expect(wrapper.get("[data-test='send-invitation-help']").text()).toContain("não está ativo");
    expect(wrapper.find("#password").exists()).toBe(true);
  });

  it("hides the password fields and sends only the invitation flag when checked", async () => {
    setUser({ ...admin, features: { invitations: true } });
    createUser.mockResolvedValue({ id: 9, name: "Maria", email: "maria@test.com", facility_id: 1, status: "active", roles: ["caregiver"] });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='input-send-invitation']").setValue(true);
    expect(wrapper.find("#password").exists()).toBe(false);
    expect(wrapper.find("#password-confirmation").exists()).toBe(false);

    await fillIdentity(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createUser).toHaveBeenCalledTimes(1);
    const payload = createUser.mock.calls[0][0];
    expect(payload.send_invitation).toBe(true);
    expect(payload).not.toHaveProperty("password");
    expect(payload).not.toHaveProperty("password_confirmation");
  });

  it("still requires a password without the invitation", async () => {
    setUser({ ...admin, features: { invitations: true } });
    const wrapper = mountForm();
    await flushPromises();

    await fillIdentity(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createUser).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Senha é obrigatória.");
  });

  it("translates the API refusal of the invitation", async () => {
    setUser({ ...admin, features: { invitations: true } });
    createUser.mockRejectedValue({ response: { data: { errors: { send_invitation: ["Email invitations are not enabled."] } } } });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='input-send-invitation']").setValue(true);
    await fillIdentity(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("O convite por e-mail não está ativo nesta instalação.");
  });

  it("offers the first invitation on edit for an eligible account without history", async () => {
    setUser({ ...admin, features: { invitations: true } });
    const user = { id: 7, name: "Ana", email: "ana@example.org", roles: ["nurse"], status: "active" as const, facility_id: 1, invitation: null, can_send_invitation: true };
    fetchUser.mockResolvedValue(user);
    resendInvitation.mockResolvedValue({
      ...user, invitation: { status: "pending", expires_at: "2026-12-12T12:00:00Z", sent_at: null },
    });
    routeParams.id = "7";
    const wrapper = mountForm();
    await flushPromises();

    const button = wrapper.get("[data-test='btn-resend-invitation']");
    expect(button.text()).toContain("Enviar convite por e-mail");
    await button.trigger("click");
    await flushPromises();
    expect(resendInvitation).toHaveBeenCalledWith(7);
    expect(wrapper.get("[data-test='invitation-status']").text()).toBe("Convite na fila");
  });

  it("shows the invitation state on edit and resends or cancels it", async () => {
    setUser({ ...admin, features: { invitations: true } });
    routeParams.id = "9";
    const base = { can_send_invitation: true, id: 9, name: "Maria", email: "maria@test.com", facility_id: 1, status: "active", roles: ["caregiver"] };
    fetchUser.mockResolvedValue({ ...base, invitation: { status: "send_failed", expires_at: "2026-12-12T10:00:00Z", sent_at: null } });
    resendInvitation.mockResolvedValue({ ...base, invitation: { status: "pending", expires_at: "2026-12-12T12:00:00Z", sent_at: null } });
    revokeInvitation.mockResolvedValue({ ...base, invitation: { status: "revoked", expires_at: "2026-12-12T12:00:00Z", sent_at: null } });
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.get("[data-test='invitation-status']").text()).toBe("Falha no envio do convite");
    expect(wrapper.find("[data-test='input-send-invitation']").exists()).toBe(false);

    await wrapper.get("[data-test='btn-resend-invitation']").trigger("click");
    await flushPromises();
    expect(resendInvitation).toHaveBeenCalledWith(9);
    expect(wrapper.get("[data-test='invitation-status']").text()).toBe("Convite na fila");

    await wrapper.get("[data-test='btn-revoke-invitation']").trigger("click");
    await flushPromises();
    expect(revokeInvitation).toHaveBeenCalledWith(9);
    expect(wrapper.get("[data-test='invitation-status']").text()).toBe("Convite cancelado");
    expect(wrapper.find("[data-test='btn-revoke-invitation']").exists()).toBe(false);
    expect(wrapper.find("[data-test='btn-resend-invitation']").exists()).toBe(true);
  });

  it("blocks sending while the e-mail change is not saved", async () => {
    setUser({ ...admin, features: { invitations: true } });
    routeParams.id = "9";
    fetchUser.mockResolvedValue({
      id: 9, name: "Maria", email: "maria@test.com", facility_id: 1, status: "active", roles: ["caregiver"],
      can_send_invitation: true, invitation: null,
    });
    const wrapper = mountForm();
    await flushPromises();
    const button = wrapper.get("[data-test='btn-resend-invitation']");
    expect(button.attributes("disabled")).toBeUndefined();

    await wrapper.get("input[type='email']").setValue("outra@test.com");

    expect(button.attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='invitation-save-first']").exists()).toBe(true);
  });

  it("offers no resend while the installation has invitations off", async () => {
    setUser({ ...admin, features: { invitations: false } });
    routeParams.id = "9";
    fetchUser.mockResolvedValue({
      id: 9, name: "Maria", email: "maria@test.com", facility_id: 1, status: "active", roles: ["caregiver"],
      invitation: { status: "expired", expires_at: "2026-12-01T10:00:00Z", sent_at: "2026-11-29T10:00:00Z" },
    });
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.get("[data-test='invitation-status']").text()).toBe("Convite vencido");
    expect(wrapper.find("[data-test='btn-resend-invitation']").exists()).toBe(false);
  });
});
