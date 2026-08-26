import { describe, expect, it, beforeEach, vi } from "vitest";
import { setUser, logout } from "@/shared/stores/auth";

// Evita carregar o componente real (com store/api) na navegação permitida
vi.mock("@/modules/facilities/views/FacilityListView.vue", () => ({
  default: { template: "<div>facilities</div>" },
}));

import router from "../index";

function loginAs(roles: string[]) {
  setUser({
    id: 1,
    name: "Test User",
    email: "test@test.com",
    facility_id: null,
    status: "active",
    roles,
  });
}

describe("router navigation guards", () => {
  beforeEach(async () => {
    logout();
    await router.push("/login");
  });

  it("redireciona usuário não autenticado de /instituicoes para /login (rota de admin protegida)", async () => {
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona usuário com papel cuidador (não-admin) de /instituicoes para /dashboard", async () => {
    loginAs(["cuidador"]);
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /instituicoes sem redirecionamento", async () => {
    loginAs(["admin"]);
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("facilities");
  });

  it("renderiza LandingView em / para usuário não autenticado, sem redirecionamento", async () => {
    await router.push("/");
    expect(router.currentRoute.value.name).toBe("landing");
  });

  it("redireciona usuário autenticado de / para /dashboard", async () => {
    loginAs(["admin"]);
    await router.push("/");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /dashboard para /login com query.redirect", async () => {
    await router.push("/dashboard");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/dashboard");
  });

  it("redireciona usuário autenticado de /login para /dashboard", async () => {
    await router.push("/");
    loginAs(["admin"]);
    await router.push("/login");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });
});
