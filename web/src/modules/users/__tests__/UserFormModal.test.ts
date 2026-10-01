import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";

const createUser = vi.fn();
const updateUser = vi.fn();
const fetchUser = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("../api", () => ({
  createUser: (...args: unknown[]) => createUser(...args),
  updateUser: (...args: unknown[]) => updateUser(...args),
  fetchUser: (...args: unknown[]) => fetchUser(...args),
}));

import UserFormModal from "../components/UserFormModal.vue";
import { AVAILABLE_ROLES } from "../../../shared/composables/usePermission";

describe("UserFormModal", () => {
  beforeEach(() => {
    createUser.mockReset();
    updateUser.mockReset();
    fetchUser.mockReset();
    createUser.mockResolvedValue({
      id: 1,
      name: "Maria",
      email: "maria@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
    updateUser.mockResolvedValue({
      id: 1,
      name: "Maria",
      email: "maria@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
  });

  it("shows role cards with the 4 fixed roles", () => {
    const wrapper = mount(UserFormModal, {
      props: { open: true, userId: null },
      global: { plugins: [createPinia()] },
    });

    const radios = wrapper.findAll("[data-test='role-option']");
    const values = radios.map((radio) => radio.element.getAttribute("value")).filter(Boolean);

    expect(values.sort()).toEqual([...AVAILABLE_ROLES].sort());
    expect(values).toEqual(
      expect.arrayContaining(["admin", "nurse", "caregiver", "familiar"]),
    );
  });

  it("submits the form with the correct payload on create", async () => {
    const wrapper = mount(UserFormModal, {
      props: { open: true, userId: null },
      global: { plugins: [createPinia()] },
    });

    await wrapper.find("input[name='name']").setValue("Maria Souza");
    await wrapper.find("input[name='email']").setValue("maria@saolucas.com.br");
    await wrapper.find("input[name='password']").setValue("senha-segura-123");
    await wrapper.find("input[name='password_confirmation']").setValue("senha-segura-123");
    await wrapper.find("input[value='caregiver']").setValue();

    await wrapper.find("[data-test='user-form']").trigger("submit");
    await flushPromises();

    expect(createUser).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalledWith({
      name: "Maria Souza",
      email: "maria@saolucas.com.br",
      role: "caregiver",
      status: "active",
      password: "senha-segura-123",
      password_confirmation: "senha-segura-123",
    });
    expect(wrapper.emitted("saved")).toBeTruthy();
  });

  it("loads and populates the form when editing", async () => {
    fetchUser.mockResolvedValue({
      id: 2,
      name: "João Ramos",
      email: "joao@test.com",
      facility_id: 1,
      status: "inactive",
      roles: ["nurse"],
    });

    const wrapper = mount(UserFormModal, {
      props: { open: true, userId: 2 },
      global: { plugins: [createPinia()] },
    });

    await flushPromises();

    expect((wrapper.find("input[name='name']").element as HTMLInputElement).value).toBe("João Ramos");
    expect((wrapper.find("input[name='email']").element as HTMLInputElement).value).toBe("joao@test.com");
    const checked = wrapper.find("input[value='nurse']").element as HTMLInputElement;
    expect(checked.checked).toBe(true);
  });

  it("traduz os erros 422 do Laravel por campo", async () => {
    // Regressão da TASK-600: a tela mostrava o texto cru em inglês
    // ("The email has already been taken.").
    createUser.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: {
            email: ["The email has already been taken."],
            name: ["The name field must not be greater than 255 characters."],
          },
        },
      },
    });

    const wrapper = mount(UserFormModal, {
      props: { open: true, userId: null },
      global: { plugins: [createPinia()] },
    });

    await wrapper.find("input[name='name']").setValue("Maria Souza");
    await wrapper.find("input[name='email']").setValue("maria@saolucas.com.br");
    await wrapper.find("input[name='password']").setValue("senha-segura-123");
    await wrapper.find("input[name='password_confirmation']").setValue("senha-segura-123");
    await wrapper.find("input[value='caregiver']").setValue();

    await wrapper.find("[data-test='user-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Já existe outro cadastro com este E-mail.");
    expect(wrapper.text()).toContain("O campo Nome deve ter no máximo 255 caracteres.");
    expect(wrapper.text()).not.toContain("already been taken");
    expect(wrapper.text()).not.toContain("greater than");
    expect(wrapper.emitted("saved")).toBeFalsy();
  });
});
