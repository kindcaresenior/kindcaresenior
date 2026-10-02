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

// Critério da TASK-605: as máscaras manuais (`formatPhone`) foram trocadas pela
// diretiva `v-mask`. O input exibe a máscara, o model continua com dígitos crus
// (o mesmo contrato de `ResidentFormView`) e o payload à API não muda.
const mountModal = () =>
  mount(UserFormModal, {
    props: { open: true, userId: null },
    global: { plugins: [createPinia()] },
  });

const inputValue = (wrapper: ReturnType<typeof mountModal>, selector = "#phone") =>
  (wrapper.find(selector).element as HTMLInputElement).value;

async function submitWith(wrapper: ReturnType<typeof mountModal>, phone: string) {
  await wrapper.find("#name").setValue("Maria Souza");
  await wrapper.find("#email").setValue("maria@test.com");
  await wrapper.find("#password").setValue("senha1234");
  await wrapper.find("#phone").setValue(phone);
  await wrapper.find("[data-test='role-option'][value='caregiver']").setValue(true);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

describe("máscara de telefone no formulário de usuário (v-mask)", () => {
  beforeEach(() => {
    createUser.mockReset();
    updateUser.mockReset();
    fetchUser.mockReset();
    createUser.mockResolvedValue({
      id: 1,
      name: "Maria Souza",
      email: "maria@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
  });

  it("formata um celular de 11 dígitos", async () => {
    const wrapper = mountModal();
    await wrapper.find("#phone").setValue("11987654321");

    expect(inputValue(wrapper)).toBe("(11) 98765-4321");
  });

  it("formata um telefone fixo de 10 dígitos", async () => {
    const wrapper = mountModal();
    await wrapper.find("#phone").setValue("1133334444");

    expect(inputValue(wrapper)).toBe("(11) 3333-4444");
  });

  it("mantém o payload com dígitos crus, como antes da diretiva", async () => {
    const wrapper = mountModal();
    await submitWith(wrapper, "11987654321");

    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "11987654321" }),
    );
  });
});