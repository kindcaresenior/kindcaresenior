import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";

const createUser = vi.fn();
const pushMock = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: pushMock }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("../api", () => ({
  createUser: (...args: unknown[]) => createUser(...args),
  fetchUser: vi.fn(),
}));

import UserFormView from "../views/UserFormView.vue";
import { AVAILABLE_ROLES } from "../../../shared/composables/usePermission";

describe("UserFormView", () => {
  beforeEach(() => {
    createUser.mockReset();
    pushMock.mockReset();
    createUser.mockResolvedValue({
      id: 1,
      name: "Maria",
      email: "maria@test.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
  });

  it("shows a role select with the 4 fixed roles", () => {
    const wrapper = mount(UserFormView, {
      global: { plugins: [createPinia()] },
    });

    const select = wrapper.find("[data-test=\"role-select\"]");
    expect(select.exists()).toBe(true);

    const options = select.findAll("option");
    const values = options.map((option) => option.element.value).filter(Boolean);

    expect(values.sort()).toEqual([...AVAILABLE_ROLES].sort());
    expect(values).toEqual(
      expect.arrayContaining(["admin", "nurse", "caregiver", "familiar"])
    );
  });

  it("submits the form with the correct payload", async () => {
    const wrapper = mount(UserFormView, {
      global: { plugins: [createPinia()] },
    });

    await wrapper.find("input[name=\"name\"]").setValue("Maria Souza");
    await wrapper.find("input[name=\"email\"]").setValue("maria@saolucas.com.br");
    await wrapper.find("input[name=\"password\"]").setValue("senha-segura-123");
    await wrapper.find("[data-test=\"role-select\"]").setValue("caregiver");

    await wrapper.find("[data-test=\"user-form\"]").trigger("submit");
    await flushPromises();

    expect(createUser).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalledWith({
      name: "Maria Souza",
      email: "maria@saolucas.com.br",
      password: "senha-segura-123",
      role: "caregiver",
      status: "active",
    });
    expect(pushMock).toHaveBeenCalledWith("/usuarios");
  });
});
