import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { createPinia, setActivePinia } from "pinia";
import api from "@/shared/http";
import * as authApi from "@/modules/auth/api";
import { setUser, useAuthStore } from "@/shared/stores/auth";

const user = { id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] };

/** Adapter that refuses every request with the given status. */
function refuseWith(status: number, data = {}) {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const response = { status, data, headers: {}, config, statusText: "" } as AxiosResponse;
    throw new AxiosError("refused", undefined, config, null, response);
  };
}

describe("401 interceptor", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    useAuthStore();
    localStorage.setItem("token", "1|secret");
    setUser(user);
  });

  it("marks a pending password change while keeping the current session", async () => {
    refuseWith(403, { code: "password_change_required" });
    await expect(api.get("/residents")).rejects.toThrow();
    expect(useAuthStore().needsPasswordChange).toBe(true);
    expect(localStorage.getItem("token")).toBe("1|secret");
  });

  it("marks a pending Terms acceptance while keeping the current session", async () => {
    refuseWith(403, { code: "terms_acceptance_required" });
    await expect(api.get("/residents")).rejects.toThrow();
    expect(useAuthStore().needsTermsAcceptance).toBe(true);
    expect(useAuthStore().needsPasswordChange).toBe(false);
    expect(localStorage.getItem("token")).toBe("1|secret");
  });

  it("clears a session when the temporary password expires", async () => {
    refuseWith(403, { code: "temporary_password_expired" });
    await expect(api.get("/me")).rejects.toThrow();
    expect(useAuthStore().expiredTemporaryPassword).toBe(true);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("marks the session as expired and drops the token", async () => {
    refuseWith(401);
    await expect(api.get("/residents")).rejects.toThrow();

    expect(useAuthStore().sessionExpired).toBe(true);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("says nothing when the person was already signing out", async () => {
    refuseWith(401);
    await useAuthStore().logout();

    expect(useAuthStore().sessionExpired).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
  });

  /** Starts a request with the current token and returns how to refuse it later. */
  async function pending(send: () => Promise<unknown>) {
    let refuse: (() => void) | undefined;
    api.defaults.adapter = (config: InternalAxiosRequestConfig) =>
      new Promise((_, reject) => {
        const response = { status: 401, data: {}, headers: {}, config, statusText: "" } as AxiosResponse;
        refuse = () => reject(new AxiosError("refused", undefined, config, null, response));
      });
    const request = send().catch(() => undefined);
    await vi.waitFor(() => expect(refuse).toBeDefined());
    return async () => {
      refuse?.();
      await request;
    };
  }

  it("keeps a newer login when the 401 of the old token arrives late", async () => {
    const refuseLate = await pending(() => api.get("/residents"));
    localStorage.setItem("token", "2|newer");
    setUser(user);
    await refuseLate();

    expect(localStorage.getItem("token")).toBe("2|newer");
    expect(useAuthStore().isAuthenticated).toBe(true);
    expect(useAuthStore().sessionExpired).toBe(false);
  });

  it("does not send a request with a token from a different session", async () => {
    const adapter = vi.fn();
    api.defaults.adapter = adapter;
    localStorage.setItem("token", "2|newer");

    await expect(api.post("/residents", {})).rejects.toMatchObject({ code: "ERR_CANCELED" });
    expect(adapter).not.toHaveBeenCalled();
  });

  it("validates the other tab's session before submitting credentials", async () => {
    useAuthStore().resetAuthState();
    localStorage.setItem("token", "2|newer");
    const fetchMe = vi.spyOn(authApi, "fetchMe").mockResolvedValue(user);
    const login = vi.spyOn(authApi, "login");
    try {
      await expect(useAuthStore().login({ email: user.email, password: "password" }))
        .resolves.toMatchObject({ success: true, existingSession: true });
      expect(fetchMe).toHaveBeenCalledOnce();
      expect(login).not.toHaveBeenCalled();
    } finally {
      fetchMe.mockRestore();
      login.mockRestore();
    }
  });

  it("expires this tab when another tab already removed the refused token", async () => {
    setUser(user);
    const refuseLate = await pending(() => api.get("/residents"));
    localStorage.removeItem("token");
    await refuseLate();

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(useAuthStore().sessionExpired).toBe(true);
  });

  it("does not warn about a late 401 after signing out", async () => {
    const refuseLate = await pending(() => api.get("/residents"));
    useAuthStore().resetAuthState();
    await refuseLate();

    expect(useAuthStore().sessionExpired).toBe(false);
  });

  it("keeps a login made in another tab while this one was still loading", async () => {
    const refuseLate = await pending(() => useAuthStore().fetchMe());
    localStorage.setItem("token", "2|newer");
    await refuseLate();

    expect(localStorage.getItem("token")).toBe("2|newer");
  });

  it("expires this tab when the request already left without the removed token", async () => {
    localStorage.removeItem("token");
    refuseWith(401);
    await expect(api.get("/residents")).rejects.toThrow();

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(useAuthStore().sessionExpired).toBe(true);
  });

  it("ignores a 401 of a signed-out visitor and any other status", async () => {
    refuseWith(403);
    await expect(api.get("/residents")).rejects.toThrow();
    expect(localStorage.getItem("token")).toBe("1|secret");

    useAuthStore().resetAuthState();
    refuseWith(401);
    await expect(api.get("/residents")).rejects.toThrow();
    expect(useAuthStore().sessionExpired).toBe(false);
  });
});
