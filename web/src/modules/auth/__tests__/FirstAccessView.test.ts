import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppTestRouter } from "@/test/appRouter";
import { setUser, useAuthStore } from "@/shared/stores/auth";
import * as settingsApi from "@/modules/settings/api";
import FirstAccessView from "../views/FirstAccessView.vue";

const user = { id: 1, name: "Ana", email: "ana@example.org", facility_id: 1, status: "active", roles: ["nurse"] };

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  setUser({ ...user, pending_actions: ["password_change"] });
});

afterEach(() => vi.restoreAllMocks());

async function setup() {
  const router = createAppTestRouter();
  await router.push({ name: "first-access", query: { redirect: "/reports/resident-evolution?resident_id=3" } });
  const wrapper = mount(FirstAccessView, { global: { plugins: [router] } });
  return { router, wrapper };
}

it("submits only the new password and resumes the protected route", async () => {
  const change = vi.spyOn(settingsApi, "changeOwnPassword").mockResolvedValue();
  const refresh = vi.spyOn(useAuthStore(), "fetchMe").mockResolvedValue(user);
  const { router, wrapper } = await setup();
  try {
    expect(wrapper.find("input[name=current_password]").exists()).toBe(false);
    await wrapper.get("input[name=password]").setValue("frase para o plantão");
    await wrapper.get("input[name=password_confirmation]").setValue("frase para o plantão");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(change).toHaveBeenCalledWith({
      password: "frase para o plantão",
      password_confirmation: "frase para o plantão",
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(router.currentRoute.value.fullPath).toBe("/reports/resident-evolution?resident_id=3");
  } finally {
    wrapper.unmount();
  }
});

it("shows the translated provisional password rejection on the new password field", async () => {
  vi.spyOn(settingsApi, "changeOwnPassword").mockRejectedValue({
    response: { status: 422, data: { errors: { password: ["The new password must be different from the temporary password."] } } },
  });
  const { wrapper } = await setup();
  try {
    await wrapper.get("input[name=password]").setValue("frase para o plantão");
    await wrapper.get("input[name=password_confirmation]").setValue("frase para o plantão");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.get("#first-access-error").text()).toBe("Escolha uma senha diferente da provisória.");
    expect(wrapper.get("input[name=password]").attributes("aria-invalid")).toBe("true");
  } finally {
    wrapper.unmount();
  }
});
