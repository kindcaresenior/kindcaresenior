import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";
import type { User } from "@/modules/users/api";

// Critério da TASK-605: as máscaras manuais (`formatPhone`) foram trocadas pela
// diretiva `v-mask`. O input exibe a máscara, o model continua com dígitos crus
// (o mesmo contrato de `ResidentFormView`/`EmployeeFormView`) e o payload à API
// não muda.
//
// O formulário de usuário é uma página (`UserFormView`), não mais um modal - o
// modal (`UserFormModal`) foi removido como código morto (nunca importado fora
// de testes).

const push = vi.fn();
const createUser = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/modules/users/store", () => ({
  useUsersStore: () => ({
    create: (...args: unknown[]) => createUser(...args),
  }),
}));

vi.mock("@/shared/composables/usePermission", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/composables/usePermission")>();
  return {
    ...actual,
    usePermission: () => ({ isAdmin: { value: true } }),
  };
});

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: vi.fn() }),
}));

import UserFormView from "@/modules/users/views/UserFormView.vue";

const mountForm = () =>
  mount(UserFormView, {
    global: { plugins: [createPinia()] },
  });

const inputValue = (wrapper: ReturnType<typeof mountForm>, selector = "#phone") =>
  (wrapper.find(selector).element as HTMLInputElement).value;

async function submitWith(wrapper: ReturnType<typeof mountForm>, phone: string) {
  await wrapper.find("#name").setValue("Maria Souza");
  await wrapper.find("#email").setValue("maria@test.com");
  await wrapper.find("#password").setValue("senha1234");
  await wrapper.find("#password-confirmation").setValue("senha1234");
  await wrapper.find("#phone").setValue(phone);
  await wrapper.find("[data-test=\"role-option\"][value=\"caregiver\"]").setValue(true);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

describe("máscara de telefone no formulário de usuário (v-mask via UserFormView)", () => {
  beforeEach(() => {
    createUser.mockReset();
    push.mockReset();
    createUser.mockResolvedValue({
      id: 1,
      name: "Maria Souza",
      email: "maria@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    } as User);
  });

  it("formata um celular de 11 dígitos", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("#phone").setValue("11987654321");

    expect(inputValue(wrapper)).toBe("(11) 98765-4321");
  });

  it("formata um telefone fixo de 10 dígitos", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("#phone").setValue("1133334444");

    expect(inputValue(wrapper)).toBe("(11) 3333-4444");
  });

  it("mantém o payload com dígitos crus, como antes da diretiva", async () => {
    const wrapper = mountForm();
    await submitWith(wrapper, "11987654321");

    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "11987654321" }),
    );
  });

  it("não envia phone quando o campo fica vazio", async () => {
    const wrapper = mountForm();
    await submitWith(wrapper, "");

    const payload = createUser.mock.calls[0][0];
    expect(payload.phone).toBeUndefined();
  });
});
