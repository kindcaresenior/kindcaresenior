import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import type { Resident } from "@/modules/residentes/api";
import type { DietType, NutritionalPrescription } from "../api";

const listResidents = vi.fn();
const listNutritionalPrescriptions = vi.fn();
const listAllergyNames = vi.fn();
const getNutritionDashboard = vi.fn();

vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
}));
vi.mock("@/modules/allergies/api", () => ({
  listAllergyNames: (...args: unknown[]) => listAllergyNames(...args),
}));
vi.mock("../api", () => ({
  getNutritionDashboard: () => getNutritionDashboard(),
  listNutritionalPrescriptions: (...args: unknown[]) =>
    listNutritionalPrescriptions(...args),
}));

import ClinicalNutritionView from "../views/ClinicalNutritionView.vue";

function resident(id: number): Resident {
  return {
    id,
    name: `Resident ${id}`,
    birth_date: "1940-05-10",
    cpf: null,
    admission_date: "2025-01-10",
    discharge_date: null,
    room: String(100 + id),
    status: "active",
    care_status: "stable",
    photo_url: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
  };
}

function prescription(residentId: number, diet: DietType): NutritionalPrescription {
  return {
    id: 1000 + residentId,
    facility_id: 1,
    resident_id: residentId,
    dietitian_id: 3,
    diet_type: diet,
    route: "oral",
    thickening_level: "none",
    caloric_target_kcal: 1600,
    hydration_target_ml: 1700,
    valid_from: "2026-10-01T00:00:00.000000Z",
    valid_until: null,
    is_active: true,
    notes: null,
    created_at: "2026-10-01T10:00:00.000000Z",
    resident: { id: residentId, name: `Resident ${residentId}`, room: "1" },
    meals: [],
  };
}

// Serves `count` residents in API pages of 20.
function serveResidents(count: number, lastPageOverride?: number) {
  const all = Array.from({ length: count }, (_, i) => resident(i + 1));
  listResidents.mockImplementation(async (page: number) => ({
    data: all.slice((page - 1) * 20, page * 20),
    total: count,
    per_page: 20,
    last_page: lastPageOverride ?? Math.max(1, Math.ceil(count / 20)),
    current_page: page,
  }));
}

function servePrescriptions(items: NutritionalPrescription[]) {
  listNutritionalPrescriptions.mockResolvedValue({
    items,
    currentPage: 1,
    perPage: 200,
    lastPage: 1,
    total: items.length,
  });
}

function dashboard(
  lowIntake: number[] = [],
  hydration: number[] = [],
) {
  return {
    kpis: {},
    alerts: {
      low_intake: lowIntake.map((id) => ({
        resident_id: id,
        resident_name: null,
        room: null,
        qualifying_records: 2,
      })),
      hydration_risk: hydration.map((id) => ({
        resident_id: id,
        resident_name: null,
        room: null,
        percentage: 40,
      })),
      incidents: [],
    },
  };
}

// Answers every asked id with its list from `lists` (default `[]`); ids in
// `omit` are left out of the answer.
function serveAllergies(lists: Record<number, string[]> = {}, omit: number[] = []) {
  listAllergyNames.mockImplementation(async (ids: number[]) =>
    Object.fromEntries(
      ids
        .filter((id) => !omit.includes(id))
        .map((id) => [
          String(id),
          (lists[id] ?? []).map((name, i) => ({ id: id * 10 + i, name })),
        ]),
    ),
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", component: { template: "<div />" } },
    {
      path: "/nutrition/clinical/residents/:residentId/prescriptions/new",
      name: "nutrition-prescription-create",
      component: { template: "<div />" },
    },
    {
      path: "/nutrition/clinical/residents/:residentId/prescriptions/:prescriptionId(\\d+)?",
      name: "nutrition-prescription-view",
      component: { template: "<div />" },
    },
  ],
});

describe("ClinicalNutritionView filters (TASK-728a)", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    listResidents.mockReset();
    listNutritionalPrescriptions.mockReset();
    listAllergyNames.mockReset();
    getNutritionDashboard.mockReset().mockResolvedValue(dashboard());
    servePrescriptions([]);
    serveAllergies();
    serveResidents(3);
  });

  async function mountView(attachTo?: HTMLElement) {
    const wrapper = mount(ClinicalNutritionView, {
      attachTo,
      global: { plugins: [pinia, router] },
    });
    await flushPromises();
    return wrapper;
  }

  const names = (w: Awaited<ReturnType<typeof mountView>>) =>
    w.findAll("[data-test='resident-row'] h3").map((h) => h.text());

  it("busca por nome em todas as páginas e limpa a busca e os demais filtros", async () => {
    const all = Array.from({ length: 45 }, (_, i) => resident(i + 1));
    all[44].name = "João da Silva";
    listResidents.mockImplementation(async (page: number) => ({
      data: all.slice((page - 1) * 20, page * 20),
      total: all.length,
      per_page: 20,
      last_page: 3,
      current_page: page,
    }));
    servePrescriptions([prescription(45, "soft")]);
    serveAllergies({ 45: ["Lactose"] });
    getNutritionDashboard.mockResolvedValue(dashboard([45]));
    const wrapper = await mountView();
    const search = wrapper.get<HTMLInputElement>("[data-test='filter-resident-search']");
    const diet = wrapper.get<HTMLSelectElement>("[data-test='filter-diet-type']");
    const chips = ["only-active", "allergies", "attention"].map((filter) =>
      wrapper.get<HTMLInputElement>(`[data-test='filter-${filter}']`),
    );

    await wrapper.get("[data-test='page-next']").trigger("click");
    expect(wrapper.text()).toContain("Página 2 de 3");
    await search.setValue("J");
    expect(wrapper.text()).toContain("Página 2 de 3");
    await search.setValue("  JO  ");
    expect(wrapper.text()).toContain("Página 2 de 3");
    await search.setValue("JO-");
    expect(wrapper.text()).toContain("Página 2 de 3");
    await search.setValue("  JOA  ");
    expect(names(wrapper)).toEqual(["João da Silva"]);
    await search.setValue("JO");
    expect(wrapper.text()).toContain("Página 1 de 3");
    await wrapper.get("[data-test='page-next']").trigger("click");
    await search.setValue("Resident");
    expect(wrapper.text()).toContain("Página 1 de 3");
    await search.setValue("  JOAO  ");
    expect(names(wrapper)).toEqual(["João da Silva"]);

    await diet.setValue("general");
    expect(names(wrapper)).toEqual([]);
    await diet.setValue("soft");
    for (const chip of chips) await chip.setValue(true);
    expect(names(wrapper)).toEqual(["João da Silva"]);

    await wrapper.get("[data-test='clear-clinical-filters']").trigger("click");
    expect(search.element.value).toBe("");
    expect(diet.element.value).toBe("");
    expect(chips.every((chip) => !chip.element.checked)).toBe(true);
    expect(wrapper.text()).toContain("Página 1 de 3");
    expect(names(wrapper)).toHaveLength(20);
    expect(listResidents).toHaveBeenCalledTimes(3);
  });

  it("filters by diet over the whole list and paginates the filtered result", async () => {
    serveResidents(45);
    // 25 soft residents: 21..45 (ids on API pages 2 and 3), the rest general.
    servePrescriptions(
      Array.from({ length: 45 }, (_, i) =>
        prescription(i + 1, i + 1 >= 21 ? "soft" : "general"),
      ),
    );
    const wrapper = await mountView();
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(20);
    expect(wrapper.text()).toContain("Página 1 de 3");

    await wrapper.find("[data-test='page-next']").trigger("click");
    expect(wrapper.text()).toContain("Página 2 de 3");

    await wrapper.find("[data-test='filter-diet-type']").setValue("soft");
    await flushPromises();
    // Back to page 1; 25 soft residents -> 2 pages, ids from API page 2 and 3.
    expect(wrapper.text()).toContain("Página 1 de 2");
    expect(names(wrapper)[0]).toBe("Resident 21");
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(20);
    await wrapper.find("[data-test='page-next']").trigger("click");
    expect(names(wrapper)).toEqual([
      "Resident 41",
      "Resident 42",
      "Resident 43",
      "Resident 44",
      "Resident 45",
    ]);
    expect(wrapper.text()).toContain("Página 2 de 2");
    expect(
      wrapper.find("[data-test='page-next']").attributes("disabled"),
    ).toBeDefined();
  });

  it("allergy filter keeps only confirmed allergies; [] and missing keys do not count", async () => {
    serveAllergies({ 1: ["Lactose", "Glúten", "Amendoim"], 2: [] }, [3]);
    const wrapper = await mountView();

    // Row tags: two tags then "+1"; confirmed empty shows nothing; missing key
    // says unavailable.
    const rows = wrapper.findAll("[data-test='resident-row']");
    expect(rows[0].findAll("[data-test='row-allergy']")).toHaveLength(2);
    expect(rows[0].find("[data-test='row-allergies-more']").text()).toBe("+1");
    expect(rows[1].find("[data-test='row-tags']").text()).toBe("");
    expect(
      rows[2].find("[data-test='row-allergies-unavailable']").text(),
    ).toBe("Alergias indisponíveis");

    await wrapper.find("[data-test='filter-allergies']").setValue(true);
    await flushPromises();
    expect(names(wrapper)).toEqual(["Resident 1"]);
    expect(
      wrapper.find("[data-test='clinical-allergies-warning']").text(),
    ).toContain("Alergias de 1 residente não puderam ser verificadas");
    expect(
      wrapper.find("[data-test='clinical-allergies-retry']").exists(),
    ).toBe(true);
  });

  it("retries only the failed batch after a transient failure and clears the warning", async () => {
    serveResidents(120);
    servePrescriptions([]);
    let firstBatchFails = true;
    listAllergyNames.mockImplementation(async (ids: number[]) => {
      if (ids[0] === 101 && firstBatchFails) {
        throw { response: { status: 503 } };
      }
      return Object.fromEntries(
        ids.map((id) => [
          String(id),
          id === 110 ? [{ id: 1, name: "Lactose" }] : [],
        ]),
      );
    });
    const wrapper = await mountView();
    expect(listAllergyNames).toHaveBeenCalledTimes(2);
    expect(
      wrapper.find("[data-test='clinical-allergies-warning']").text(),
    ).toContain("Alergias de 20 residentes");

    await wrapper.find("[data-test='filter-allergies']").setValue(true);
    await flushPromises();
    expect(names(wrapper)).toEqual([]);

    firstBatchFails = false;
    listAllergyNames.mockClear();
    await wrapper.find("[data-test='clinical-allergies-retry']").trigger("click");
    await flushPromises();

    expect(listAllergyNames).toHaveBeenCalledTimes(1);
    expect((listAllergyNames.mock.calls[0][0] as number[])[0]).toBe(101);
    expect(
      wrapper.find("[data-test='clinical-allergies-warning']").exists(),
    ).toBe(false);
    expect(names(wrapper)).toEqual(["Resident 110"]);
  });

  it("reloads the list when a key is missing and settles on the last page that exists, keeping the filters", async () => {
    serveResidents(45);
    const allIds = Array.from({ length: 45 }, (_, i) => i + 1);
    const everyone = Object.fromEntries(allIds.map((id) => [id, ["Lactose"]]));
    // Resident 45's key is missing: 44 confirmed allergies -> 3 pages (20/20/4).
    serveAllergies(everyone, [45]);
    getNutritionDashboard.mockResolvedValue(dashboard(allIds));
    const wrapper = await mountView();
    await wrapper.find("[data-test='filter-allergies']").setValue(true);
    await wrapper.find("[data-test='filter-attention']").setValue(true);
    await flushPromises();
    await wrapper.find("[data-test='page-next']").trigger("click");
    await wrapper.find("[data-test='page-next']").trigger("click");
    expect(wrapper.text()).toContain("Página 3 de 3");
    expect(names(wrapper)).toEqual([
      "Resident 41",
      "Resident 42",
      "Resident 43",
      "Resident 44",
    ]);
    expect(wrapper.find("[data-test='clinical-allergies-warning']").exists()).toBe(true);

    // Five residents left the house: 40 remain, all with allergy and alert ->
    // 2 pages. The reload clears confirmed allergies before the new answers
    // arrive; the page must still settle on 2, not fall back to 1.
    serveResidents(40);
    serveAllergies(everyone);
    getNutritionDashboard.mockResolvedValue(dashboard(allIds.slice(0, 40)));
    listResidents.mockClear();
    listAllergyNames.mockClear();
    await wrapper.find("[data-test='clinical-allergies-retry']").trigger("click");
    await flushPromises();

    expect(listResidents).toHaveBeenCalled();
    const asked = listAllergyNames.mock.calls.flatMap((c) => c[0]) as number[];
    expect(asked).toHaveLength(40);
    expect(asked).not.toContain(45);
    expect(wrapper.text()).toContain("Página 2 de 2");
    expect(names(wrapper)[0]).toBe("Resident 21");
    expect(names(wrapper)).toHaveLength(20);
    const attention = wrapper.find("[data-test='filter-attention']");
    expect((attention.element as HTMLInputElement).checked).toBe(true);
    expect(attention.attributes("disabled")).toBeUndefined();
    expect(
      (wrapper.find("[data-test='filter-allergies']").element as HTMLInputElement).checked,
    ).toBe(true);
    expect(wrapper.find("[data-test='clinical-allergies-warning']").exists()).toBe(false);
  });

  it("drops a resident repeated across API pages from the rows and the allergy batch", async () => {
    // An admission shifted resident 20 from the end of page 1 to the start of page 2.
    const page1 = Array.from({ length: 20 }, (_, i) => resident(i + 1));
    const page2 = Array.from({ length: 20 }, (_, i) => resident(i + 20));
    listResidents.mockImplementation(async (page: number) => ({
      data: page === 1 ? page1 : page2,
      total: 40,
      per_page: 20,
      last_page: 2,
      current_page: page,
    }));
    const wrapper = await mountView();

    const asked = listAllergyNames.mock.calls.flatMap((c) => c[0]) as number[];
    expect(asked).toHaveLength(39);
    expect(new Set(asked).size).toBe(39);
    await wrapper.find("[data-test='page-next']").trigger("click");
    expect(wrapper.text()).toContain("Página 2 de 2");
    expect(names(wrapper)).toHaveLength(19);
    expect(names(wrapper).filter((n) => n === "Resident 20")).toHaveLength(0);
    expect(names(wrapper)[names(wrapper).length - 1]).toBe("Resident 39");
  });

  it("shows attention reasons, one entry for a resident in both groups", async () => {
    getNutritionDashboard.mockResolvedValue(dashboard([1, 2], [2]));
    const wrapper = await mountView(document.body);

    const rows = wrapper.findAll("[data-test='resident-row']");
    expect(rows[0].find("[data-test='row-attention-low_intake']").text()).toBe("Baixa ingestão");
    expect(rows[0].find("[data-test='row-attention-hydration_risk']").exists()).toBe(false);
    expect(rows[1].find("[data-test='row-attention-low_intake']").exists()).toBe(true);
    expect(
      rows[1].find("[data-test='row-attention-hydration_risk']").text(),
    ).toBe("Hidratação abaixo da meta");
    expect(rows[2].find("[data-test='row-attention']").exists()).toBe(false);

    await wrapper.find("[data-test='filter-attention']").setValue(true);
    expect(names(wrapper)).toEqual(["Resident 1", "Resident 2"]);
    const info = wrapper.get("[data-test='filter-attention-info']");
    const details = wrapper.get("[data-test='filter-attention-details']");
    expect(details.isVisible()).toBe(false);
    await info.trigger("click");
    expect(details.isVisible()).toBe(true);
    expect(details.text()).toContain("dia local");
    expect(details.text()).toContain("15h");
    await info.trigger("click");
    expect(details.isVisible()).toBe(false);
    wrapper.unmount();
  });

  it("an empty successful dashboard enables the filter", async () => {
    const wrapper = await mountView();
    const box = wrapper.find("[data-test='filter-attention']");
    expect(box.attributes("disabled")).toBeUndefined();
    await box.setValue(true);
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(0);
    expect(wrapper.find("[data-test='clinical-empty']").exists()).toBe(true);
  });

  it("a dashboard failure keeps the filter disabled with a message and the list usable", async () => {
    getNutritionDashboard.mockRejectedValue(new Error("boom"));
    const wrapper = await mountView();
    expect(
      wrapper.find("[data-test='filter-attention']").attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.find("[data-test='attention-error']").text()).toContain(
      "Não foi possível carregar os alertas",
    );
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(3);
  });

  it("combines diet, allergy and attention filters", async () => {
    serveResidents(4);
    servePrescriptions([
      prescription(1, "soft"),
      prescription(2, "soft"),
      prescription(3, "general"),
      prescription(4, "soft"),
    ]);
    // Resident 4 passes diet and allergy but has no alert: only "Em atenção"
    // can drop it.
    serveAllergies({ 1: ["Lactose"], 3: ["Glúten"], 4: ["Amendoim"] });
    getNutritionDashboard.mockResolvedValue(dashboard([1, 2, 3]));
    const wrapper = await mountView();

    await wrapper.find("[data-test='filter-diet-type']").setValue("soft");
    await flushPromises();
    expect(names(wrapper)).toEqual(["Resident 1", "Resident 2", "Resident 4"]);
    await wrapper.find("[data-test='filter-allergies']").setValue(true);
    await flushPromises();
    expect(names(wrapper)).toEqual(["Resident 1", "Resident 4"]);
    await wrapper.find("[data-test='filter-attention']").setValue(true);
    await flushPromises();
    expect(names(wrapper)).toEqual(["Resident 1"]);
  });

  it("warns when the resident load stops at the page cap", async () => {
    serveResidents(20, 30);
    listResidents.mockImplementation(async (page: number) => ({
      data: [resident(page)],
      total: 600,
      per_page: 20,
      last_page: 30,
      current_page: page,
    }));
    const wrapper = await mountView();
    expect(listResidents).toHaveBeenCalledTimes(20);
    expect(
      wrapper.find("[data-test='clinical-residents-truncated']").text(),
    ).toContain("20");
  });

  it("ignores late allergy and alert answers from a previous load", async () => {
    const oldAllergies = deferred<Record<string, never[]>>();
    const oldAlerts = deferred<ReturnType<typeof dashboard>>();
    listAllergyNames.mockReset().mockReturnValueOnce(oldAllergies.promise);
    getNutritionDashboard.mockReset().mockReturnValueOnce(oldAlerts.promise);
    const wrapper = await mountView();

    // Second load (retry of a failed list is the simplest way to reload).
    serveAllergies({ 1: ["Lactose"] });
    getNutritionDashboard.mockResolvedValue(dashboard([2]));
    const { useClinicalNutritionStore } = await import("../clinicalStore");
    await useClinicalNutritionStore(pinia).load();
    await flushPromises();

    // Old answers arrive late: they must not change anything.
    oldAllergies.resolve({ "1": [], "2": [], "3": [] });
    oldAlerts.resolve(dashboard([3]));
    await flushPromises();

    const rows = wrapper.findAll("[data-test='resident-row']");
    expect(rows[0].find("[data-test='row-allergy']").exists()).toBe(true);
    expect(rows[2].find("[data-test='row-attention']").exists()).toBe(false);
    expect(rows[1].find("[data-test='row-attention']").exists()).toBe(true);
  });

  it("shows the list before allergies and alerts arrive and reports checking state", async () => {
    const allergies = deferred<Record<string, never[]>>();
    const alerts = deferred<ReturnType<typeof dashboard>>();
    listAllergyNames.mockReset().mockReturnValue(allergies.promise);
    getNutritionDashboard.mockReset().mockReturnValue(alerts.promise);
    const wrapper = await mountView();

    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(3);
    expect(wrapper.find("[data-test='row-allergies-pending']").text()).toBe(
      "Verificando alergias…",
    );
    expect(
      wrapper.find("[data-test='filter-attention']").attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.find("[data-test='attention-loading']").exists()).toBe(true);
    // Pending is not "unavailable": no warning, no retry.
    expect(wrapper.find("[data-test='clinical-allergies-warning']").exists()).toBe(false);

    await wrapper.find("[data-test='filter-allergies']").setValue(true);
    expect(wrapper.find("[data-test='allergies-checking']").exists()).toBe(true);
    expect(wrapper.find("[data-test='clinical-checking']").exists()).toBe(true);
    expect(wrapper.find("[data-test='clinical-empty']").exists()).toBe(false);

    allergies.resolve({ "1": [], "2": [], "3": [] });
    alerts.resolve(dashboard());
    await flushPromises();
    expect(wrapper.find("[data-test='clinical-checking']").exists()).toBe(false);
    expect(wrapper.find("[data-test='clinical-empty']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='filter-attention']").attributes("disabled"),
    ).toBeUndefined();
  });
});
