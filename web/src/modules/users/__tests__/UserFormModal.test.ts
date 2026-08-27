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

  it("shows a role select with the 4 fixed roles", () => {
    const wrapper = mount(UserFormModal, {
      props: { open: true, userId: null },
      global: { plugins: [createPinia()] },
    });

    const select = wrapper.find("[data-test='role-select']");
    expect(select.exists()).toBe(true);

    const options = select.findAll("option");
    const values = options.map((option) => option.element.value).filter(Boolean);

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
    await wrapper.find("[data-test='role-select']").setValue("caregiver");

    await wrapper.find("[data-test='user-form']").trigger("submit");
    await flushPromises();

    expect(createUser).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalledWith({
      name: "Maria Souza",
      email: "maria@saolucas.com.br",
      password: "senha-segura-123",
      role: "caregiver",
      status: "active",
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
    expect((wrapper.find("[data-test='role-select']").element as HTMLSelectElement).value).toBe("nurse");
  });
});
