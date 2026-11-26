import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { setUser } from "@/shared/stores/auth";

const api = vi.hoisted(() => ({
  getResident: vi.fn(),
  listAllergies: vi.fn(),
  addAllergy: vi.fn(),
  removeAllergy: vi.fn(),
  listHealthRecords: vi.fn(),
  listNursingNotes: vi.fn(),
}));
vi.mock("@/modules/residentes/api", async (original) => ({
  ...(await original()),
  getResident: api.getResident,
}));
vi.mock("@/modules/allergies/api", async (original) => ({
  ...(await original()),
  listAllergies: api.listAllergies,
  addAllergy: api.addAllergy,
  removeAllergy: api.removeAllergy,
}));
vi.mock("@/modules/health-records/api", async (original) => ({
  ...(await original()),
  listHealthRecords: api.listHealthRecords,
}));
vi.mock("@/modules/nursing-notes/api", async (original) => ({
  ...(await original()),
  listNursingNotes: api.listNursingNotes,
}));

import ResidentDetailView from "../views/ResidentDetailView.vue";
import { useAllergiesStore } from "@/modules/allergies/store";

function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const resident = (id: number) => ({
  id,
  name: `Residente ${id}`,
  birth_date: "1950-01-01",
  admission_date: "2020-01-01",
  cpf: null,
  discharge_date: null,
  room: "1",
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
});
const allergy = (name: string) => ({
  id: 1,
  name,
  category: "medication",
  severity: "mild",
  notes: null,
  identified_at: null,
});
const record = (id: number, condition: string) => ({
  id,
  resident_id: id,
  author_id: 1,
  condition,
  description: null,
  diagnosed_at: null,
  status: "active",
  created_at: "",
  updated_at: "",
});
const notes = (id: number, note: string) => ({
  items: [
    {
      id,
      resident_id: id,
      author_id: 1,
      note,
      shift: "morning",
      recorded_at: "2026-01-01T10:00:00Z",
      created_at: "",
      updated_at: "",
    },
  ],
  meta: { currentPage: 1, lastPage: 1, total: 1 },
});

async function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "Admin",
    email: "admin@example.test",
    facility_id: 1,
    status: "active",
    roles: ["admin"],
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/residentes/:id", name: "resident-detail", component: ResidentDetailView }],
  });
  await router.push("/residentes/1");
  await router.isReady();
  const wrapper = mount(ResidentDetailView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe("resident detail isolation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getResident.mockImplementation(async (id: number) => resident(id));
    api.listAllergies.mockResolvedValue([]);
    api.listHealthRecords.mockResolvedValue([]);
    api.listNursingNotes.mockResolvedValue({
      items: [],
      meta: { currentPage: 1, lastPage: 1, total: 0 },
    });
  });

  it("keeps A out of B's header and clinical tabs when old requests finish last", async () => {
    const aAllergies = deferred();
    const bAllergies = deferred();
    const aHealth = deferred();
    const aNotes = deferred();
    api.listAllergies.mockImplementation((id: number) =>
      id === 1 ? aAllergies.promise : bAllergies.promise
    );
    api.listHealthRecords.mockImplementation((id: number) =>
      id === 1 ? aHealth.promise : Promise.resolve([record(2, "Diagnóstico B")])
    );
    api.listNursingNotes.mockImplementation((id: number) =>
      id === 1 ? aNotes.promise : Promise.resolve(notes(2, "Evolução B"))
    );
    const { wrapper, router } = await mountView();
    expect(wrapper.text()).toContain("Residente 1");
    expect(wrapper.get("[data-test=allergy-header-loading]").text()).toContain(
      "Verificando alergias"
    );
    await router.push("/residentes/2");
    await flushPromises();
    expect(wrapper.text()).toContain("Residente 2");
    expect(wrapper.text()).not.toContain("Residente 1");
    bAllergies.reject(new Error("unavailable"));
    aAllergies.resolve([allergy("Alergia A")]);
    aHealth.resolve([record(1, "Diagnóstico A")]);
    aNotes.resolve(notes(1, "Evolução A"));
    await flushPromises();
    expect(wrapper.get("[data-test=allergy-header-error]").text()).toContain(
      "Não foi possível verificar as alergias"
    );
    expect(wrapper.text()).not.toContain("Alergia A");
    await wrapper.get("[data-test=tab-health]").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Diagnóstico B");
    expect(wrapper.text()).not.toContain("Diagnóstico A");
    await wrapper.get("[data-test=tab-notes]").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Evolução B");
    expect(wrapper.text()).not.toContain("Evolução A");
    wrapper.unmount();
  });

  it("keeps verified allergies visible during and after a failed write", async () => {
    api.listAllergies.mockResolvedValue([allergy("Penicilina")]);
    const { wrapper } = await mountView();
    expect(wrapper.text()).toContain("Alergias: Penicilina");
    const write = deferred();
    api.addAllergy.mockReturnValue(write.promise);
    const pending = useAllergiesStore()
      .add(1, { name: "Outra", severity: "mild" })
      .catch(() => {});
    await flushPromises();
    expect(wrapper.text()).toContain("Alergias: Penicilina");
    expect(wrapper.find("[data-test=allergy-header-loading]").exists()).toBe(false);
    write.reject({ response: { status: 422, data: {} } });
    await pending;
    await flushPromises();
    expect(wrapper.text()).toContain("Alergias: Penicilina");
    expect(wrapper.find("[data-test=allergy-header-error]").exists()).toBe(false);
    wrapper.unmount();
  });
  it("keeps verified allergies visible while removal fails", async () => {
    api.listAllergies.mockResolvedValue([allergy("Penicilina")]);
    const { wrapper } = await mountView();
    const write = deferred();
    api.removeAllergy.mockReturnValue(write.promise);
    const pending = useAllergiesStore()
      .remove(1, 1)
      .catch(() => {});
    await flushPromises();
    expect(wrapper.text()).toContain("Alergias: Penicilina");
    write.reject(new Error("failure"));
    await pending;
    await flushPromises();
    expect(wrapper.text()).toContain("Alergias: Penicilina");
    expect(wrapper.find("[data-test=allergy-header-error]").exists()).toBe(false);
    wrapper.unmount();
  });
});
