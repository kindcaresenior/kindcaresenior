import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const listAllergies = vi.fn();
const addAllergy = vi.fn();
const removeAllergy = vi.fn();

vi.mock("../api", () => ({
  listAllergies: (...args: unknown[]) => listAllergies(...args),
  addAllergy: (...args: unknown[]) => addAllergy(...args),
  removeAllergy: (...args: unknown[]) => removeAllergy(...args),
}));

import { useAllergiesStore } from "../store";

describe("useAllergiesStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listAllergies.mockReset();
    addAllergy.mockReset();
    removeAllergy.mockReset();
  });

  it("loadAll populates allergies from API", async () => {
    const store = useAllergiesStore();
    listAllergies.mockResolvedValue([
      { id: 1, name: "Dipirona", category: "medication", severity: "mild", notes: null },
    ]);

    await store.loadAll(1);
    expect(store.allergies).toHaveLength(1);
    expect(store.allergies[0].name).toBe("Dipirona");
    expect(store.loading).toBe(false);
  });

  it("add pushes new allergy to state", async () => {
    const store = useAllergiesStore();
    addAllergy.mockResolvedValue({
      id: 2,
      name: "Amendoim",
      category: "Alimento",
      severity: "severe",
      notes: "Risco anafilático",
    });

    await store.add(1, { name: "Amendoim", severity: "severe", notes: "Risco anafilático" });
    expect(store.allergies).toHaveLength(1);
    expect(store.allergies[0].name).toBe("Amendoim");
  });

  it("remove filters out the allergy", async () => {
    const store = useAllergiesStore();
    store.allergies = [
      { id: 1, name: "Dipirona", category: "medication", severity: "mild", notes: null, identified_at: null },
    ];
    removeAllergy.mockResolvedValue(undefined);

    await store.remove(1, 1);
    expect(store.allergies).toHaveLength(0);
  });
});