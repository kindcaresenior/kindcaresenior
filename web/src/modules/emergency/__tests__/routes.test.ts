import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

vi.mock("@/modules/home/views/Home.vue", () => ({ default: { template: "<div />" } }));
vi.mock("../views/EmergencySosView.vue", () => ({ default: { template: "<div />" } }));
vi.mock("../views/EmergencyContactsView.vue", () => ({ default: { template: "<div />" } }));
vi.mock("../views/EmergencyContactFormView.vue", () => ({ default: { template: "<div />" } }));
vi.mock("../views/OnCallListView.vue", () => ({ default: { template: "<div />" } }));

import router from "@/router";

const READ_PATHS = ["/sos", "/sos/contatos", "/sos/plantoes"];
const WRITE_PATHS = ["/sos/contatos/novo", "/sos/contatos/3/editar"];

async function visit(path: string, roles: string[]) {
  setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles });
  await router.push(path);
  return router.currentRoute.value.path;
}

describe("rotas de emergência", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: ["admin"] });
    await router.push("/dashboard");
  });

  it.each([[["admin"]], [["head_nurse", "nurse"]]])("%j consulta e gerencia", async (roles) => {
    for (const path of [...READ_PATHS, ...WRITE_PATHS]) expect(await visit(path, roles)).toBe(path);
  });

  it.each(["nurse", "caregiver", "doctor"])("%s só consulta", async (role) => {
    for (const path of READ_PATHS) expect(await visit(path, [role])).toBe(path);
    for (const path of WRITE_PATHS) expect(await visit(path, [role])).toBe("/dashboard");
  });

  it.each(["nutritionist", "kitchen", "familiar"])("%s não acessa", async (role) => {
    for (const path of [...READ_PATHS, ...WRITE_PATHS]) expect(await visit(path, [role])).toBe("/dashboard");
  });
});
