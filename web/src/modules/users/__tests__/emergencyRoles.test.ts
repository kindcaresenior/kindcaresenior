import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { AVAILABLE_ROLES, roleLabelKey } from "@/shared/composables/usePermission";
import { setTestLocale, testI18n } from "@/test/i18n";

const loadOne = vi.fn();
const update = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: { id: "5" } }),
}));

vi.mock("@/modules/users/store", () => ({
  useUsersStore: () => ({ loadOne, update }),
}));

vi.mock("@/shared/composables/usePermission", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/composables/usePermission")>();
  return { ...actual, usePermission: () => ({ isAdmin: { value: true } }) };
});

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: vi.fn() }),
}));

import UserFormView from "../views/UserFormView.vue";

describe("papéis de emergência em usuários", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["head_nurse", "Enfermeira chefe", "Head nurse"],
    ["doctor", "Médico", "Doctor"],
    ["nutritionist", "Nutricionista", "Nutritionist"],
    ["kitchen", "Cozinha", "Kitchen"],
  ])("%s pode ser atribuído e tem rótulo e descrição", (role, ptBR, en) => {
    expect(AVAILABLE_ROLES).toContain(role);
    expect(testI18n.global.t(roleLabelKey(role))).toBe(ptBR);
    expect(testI18n.global.te(`users.form.roleDescriptions.${role}`)).toBe(true);

    setTestLocale("en");
    expect(testI18n.global.t(`common.roles.${role}`)).toBe(en);
    expect(testI18n.global.te(`users.form.roleDescriptions.${role}`)).toBe(true);
  });

  it("mantém enfermeira chefe selecionada na edição", async () => {
    loadOne.mockResolvedValue({
      id: 5,
      name: "Helena",
      email: "h@test.com",
      phone: null,
      photo_url: null,
      facility_id: 1,
      status: "active",
      roles: ["head_nurse", "nurse"],
    });
    const wrapper = mount(UserFormView, { global: { plugins: [createPinia()] } });
    await flushPromises();

    const selected = wrapper.find<HTMLInputElement>("[data-test='role-option'][value='head_nurse']");
    expect(selected.element.checked).toBe(true);
  });
});
