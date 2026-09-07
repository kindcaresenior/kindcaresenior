import { describe, expect, it, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { setUser, logout } from "@/shared/stores/auth";

// Evita carregar o componente real (com store/api) na navegação permitida
vi.mock("@/modules/facilities/views/FacilityListView.vue", () => ({
  default: { template: "<div>facilities</div>" },
}));

// Evita carregar o componente real (com store/api) na navegação ao /medicamentos
vi.mock("@/modules/medications/views/MedicationsHubView.vue", () => ({
  default: { template: "<div>medications-hub</div>" },
}));

// Agenda diária permanece na rota de agenda
vi.mock("@/modules/medications/views/MedicationsView.vue", () => ({
  default: { template: "<div>medications</div>" },
}));

// Evita carregar o componente real ao navegar para /medicamentos/novo
vi.mock("@/modules/medications/views/MedicationCreateView.vue", () => ({
  default: { template: "<div>medication-create</div>" },
}));

// Evita carregar o componente real ao navegar para /medicamentos/agendamento/novo
vi.mock("@/modules/medications/views/ScheduleCreateView.vue", () => ({
  default: { template: "<div>schedule-create</div>" },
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
    setActivePinia(createPinia());
    logout();
    await router.push("/login");
  });

  it("redireciona usuário não autenticado de /instituicoes para /login (rota de admin protegida)", async () => {
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("permite navegação de caregiver (não-admin) para /instituicoes", async () => {
    loginAs(["caregiver"]);
    await router.push("/instituicoes");
    expect(router.currentRoute.value.name).toBe("facilities");
  });

  it("permite navegação de admin para /instituicoes", async () => {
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

  it("redireciona usuário não autenticado de /medicamentos para /login", async () => {
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("permite navegação de caregiver para /medicamentos", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("permite navegação de nurse para /medicamentos", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("redireciona familiar de /medicamentos para /dashboard (papel não permitido)", async () => {
    loginAs(["familiar"]);
    await router.push("/medicamentos");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("redireciona usuário não autenticado de /medicamentos/novo para /login", async () => {
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona caregiver de /medicamentos/novo para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /medicamentos/novo", async () => {
    loginAs(["admin"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("medication-new");
  });

  it("permite navegação de nurse para /medicamentos/novo", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos/novo");
    expect(router.currentRoute.value.name).toBe("medication-new");
  });

  it("redireciona usuário não autenticado de /medicamentos/agendamento/novo para /login", async () => {
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redireciona caregiver de /medicamentos/agendamento/novo para /dashboard (papel não permitido)", async () => {
    loginAs(["caregiver"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("permite navegação de admin para /medicamentos/agendamento/novo", async () => {
    loginAs(["admin"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("medication-schedule-new");
  });

  it("permite navegação de nurse para /medicamentos/agendamento/novo", async () => {
    loginAs(["nurse"]);
    await router.push("/medicamentos/agendamento/novo");
    expect(router.currentRoute.value.name).toBe("medication-schedule-new");
  });
});
