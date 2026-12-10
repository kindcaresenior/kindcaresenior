import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppTestRouter } from "@/test/appRouter";
import { setTestLocale } from "@/test/i18n";
import { setUser, useAuthStore } from "@/shared/stores/auth";
import * as settingsApi from "@/modules/settings/api";
import * as legalApi from "@/modules/legal/api";
import { TERMS_REVISION } from "@/modules/legal/constants";
import { termsContentHash } from "@/modules/legal/hash";
import FirstAccessView from "../views/FirstAccessView.vue";

const user = { id: 1, name: "Ana", email: "ana@example.org", facility_id: 1, status: "active", roles: ["nurse"] };

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  setUser({ ...user, pending_actions: ["password_change"] });
  vi.spyOn(legalApi, "fetchPublishedTerms").mockResolvedValue({ revision: TERMS_REVISION, final: true });
  vi.spyOn(legalApi, "acceptTerms").mockResolvedValue();
});

afterEach(() => vi.restoreAllMocks());

async function setup() {
  const router = createAppTestRouter();
  await router.push({ name: "first-access", query: { redirect: "/reports/resident-evolution?resident_id=3" } });
  const wrapper = mount(FirstAccessView, { global: { plugins: [router] } });
  await flushPromises();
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

describe("Terms of Use acceptance (TASK-781b)", () => {
  it("hides the Terms section while only the password is pending", async () => {
    const { wrapper } = await setup();
    try {
      expect(wrapper.find("[data-test='first-access-terms-checkbox']").exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it("accepts the revision that was read and resumes the protected route", async () => {
    setUser({ ...user, pending_actions: ["terms_acceptance"] });
    const refresh = vi.spyOn(useAuthStore(), "fetchMe").mockResolvedValue(user);
    const { router, wrapper } = await setup();
    try {
      await wrapper.get("[data-test='first-access-terms-checkbox']").setValue(true);
      await wrapper.get("form").trigger("submit");
      await flushPromises();

      await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/reports/resident-evolution?resident_id=3"));
      expect(legalApi.acceptTerms).toHaveBeenCalledWith({
        revision: TERMS_REVISION,
        locale: "pt-BR",
        content_hash: await termsContentHash("pt-BR"),
      });
      expect(refresh).toHaveBeenCalledOnce();
    } finally {
      wrapper.unmount();
    }
  });

  it("completes the password before presenting the Terms", async () => {
    setUser({ ...user, pending_actions: ["password_change", "terms_acceptance"] });
    const change = vi.spyOn(settingsApi, "changeOwnPassword").mockResolvedValue();
    const termsPending = { ...user, pending_actions: ["terms_acceptance"] };
    vi.spyOn(useAuthStore(), "fetchMe").mockImplementationOnce(async () => {
      setUser(termsPending);
      return termsPending;
    }).mockResolvedValue(user);
    const { router, wrapper } = await setup();
    try {
      expect(wrapper.find("[data-test='first-access-terms-checkbox']").exists()).toBe(false);
      await wrapper.get("input[name=password]").setValue("frase para o plantão");
      await wrapper.get("input[name=password_confirmation]").setValue("frase para o plantão");
      await wrapper.get("form").trigger("submit");
      await flushPromises();

      expect(change).toHaveBeenCalledOnce();
      expect(legalApi.acceptTerms).not.toHaveBeenCalled();
      expect(wrapper.find("input[name=password]").exists()).toBe(false);
      expect(router.currentRoute.value.name).toBe("first-access");

      await wrapper.get("[data-test='first-access-terms-checkbox']").setValue(true);
      await wrapper.get("form").trigger("submit");
      await flushPromises();

      await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/reports/resident-evolution?resident_id=3"));
      expect(change).toHaveBeenCalledOnce();
      expect(legalApi.acceptTerms).toHaveBeenCalledOnce();
    } finally {
      wrapper.unmount();
    }
  });

  it("asks again and accepts the language read after another tab switches it", async () => {
    setUser({ ...user, pending_actions: ["terms_acceptance"] });
    vi.spyOn(useAuthStore(), "fetchMe").mockResolvedValue(user);
    const { wrapper } = await setup();
    try {
      const checkbox = wrapper.get<HTMLInputElement>("[data-test='first-access-terms-checkbox']");
      await checkbox.setValue(true);

      // What the storage listener of installI18n does when the Terms tab
      // switches to English.
      setTestLocale("en");
      await flushPromises();
      expect(checkbox.element.checked).toBe(false);

      await checkbox.setValue(true);
      await wrapper.get("form").trigger("submit");
      await flushPromises();

      await vi.waitFor(() => expect(legalApi.acceptTerms).toHaveBeenCalledWith({
        revision: TERMS_REVISION,
        locale: "en",
        content_hash: expect.any(String),
      }));
      expect(vi.mocked(legalApi.acceptTerms).mock.calls[0][0].content_hash).toBe(await termsContentHash("en"));
    } finally {
      wrapper.unmount();
    }
  });

  it("requires the checkbox before recording the acceptance", async () => {
    setUser({ ...user, pending_actions: ["terms_acceptance"] });
    const { wrapper } = await setup();
    try {
      expect(wrapper.get("button[type=submit]").attributes("disabled")).toBeDefined();
      await wrapper.get("form").trigger("submit");
      expect(legalApi.acceptTerms).not.toHaveBeenCalled();
    } finally {
      wrapper.unmount();
    }
  });

  it("blocks acceptance up front when the bundled revision is stale", async () => {
    setUser({ ...user, pending_actions: ["terms_acceptance"] });
    vi.mocked(legalApi.fetchPublishedTerms).mockResolvedValue({ revision: "2030-01-01", final: true });
    const { wrapper } = await setup();
    try {
      expect(wrapper.get("button[type=submit]").attributes("disabled")).toBeDefined();
      expect(wrapper.get("[data-test='first-access-terms-error']").text()).toContain("Recarregue");
      await wrapper.get("form").trigger("submit");
      expect(legalApi.acceptTerms).not.toHaveBeenCalled();
    } finally {
      wrapper.unmount();
    }
  });

  it("blocks further attempts after the API rejects the displayed text", async () => {
    setUser({ ...user, pending_actions: ["terms_acceptance"] });
    vi.mocked(legalApi.acceptTerms).mockRejectedValue({
      response: { status: 422, data: { code: "terms_revision_mismatch" } },
    });
    const { wrapper } = await setup();
    try {
      const checkbox = wrapper.get<HTMLInputElement>("input[type=checkbox]");
      await checkbox.setValue(true);
      await wrapper.get("form").trigger("submit");
      await flushPromises();

      await vi.waitFor(() => expect(wrapper.get("[data-test='first-access-terms-error']").text()).toContain("Recarregue"));
      expect(legalApi.acceptTerms).toHaveBeenCalledOnce();
      expect(checkbox.element.checked).toBe(false);
      expect(checkbox.element.disabled).toBe(true);
    } finally {
      wrapper.unmount();
    }
  });
});
