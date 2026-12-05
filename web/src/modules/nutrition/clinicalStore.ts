import { ref, computed, watch } from "vue";
import { defineStore } from "pinia";
import {
  getNutritionDashboard,
  listNutritionalPrescriptions,
  type DietType,
  type NutritionalPrescription,
} from "./api";
import type { Resident } from "@/modules/residentes/api";
import type { AllergyName } from "@/modules/allergies/api";
import { normalizeSearch } from "@/shared/utils/text";
import {
  fetchAllResidents,
  fetchAllergyBatch,
  toBatches,
} from "./residentLoaders";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

// Mesmo padrão do `store.ts` do dashboard: stores não podem chamar
// `useTranslator()` (exige componente ativo), então a tradução usa a
// instância global do vue-i18n.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

// Uma linha da tabela clínica: o residente cruzado com a prescrição ATIVA
// dele. `prescription === null` => status "Pendente" (sem prescrição vigente).
export type AttentionReason = "low_intake" | "hydration_risk";

export interface ClinicalRow {
  resident: Resident;
  prescription: NutritionalPrescription | null;
  // `[]` only when the API answered this resident with an empty list; `null`
  // means unknown (pending, failed or left out of the answer).
  allergies: AllergyName[] | null;
  allergiesPending: boolean;
  // Dashboard alerts this resident appears in (empty when none or unknown).
  attention: AttentionReason[];
}

export type AlertsStatus = "pending" | "ready" | "failed";

// Clinical list is paginated in the browser, over the whole loaded house.
export const CLINICAL_PAGE_SIZE = 20;

// Residentes vêm paginados (20/página). As prescrições ATIVAS são poucas
// (no máximo uma por residente), mas podem ultrapassar uma página: o fetch
// precisa consumir TODAS — uma ativa invisível deixaria a linha "Pendente" e
// faria o submit pular a confirmação de encerramento (o backend encerra a
// anterior mesmo assim).
const MAX_ACTIVE_PRESCRIPTION_PAGES = 50;

async function fetchAllActivePrescriptions(): Promise<
  NutritionalPrescription[]
> {
  const all: NutritionalPrescription[] = [];
  let page = 1;
  for (;;) {
    const result = await listNutritionalPrescriptions({
      is_active: true,
      per_page: 200,
      page,
    });
    all.push(...result.items);
    // Cap defensivo contra um `last_page` incoerente do backend: 50 páginas
    // de 200 = 10 mil prescrições ativas, mais do que qualquer facility.
    if (page >= result.lastPage || page >= MAX_ACTIVE_PRESCRIPTION_PAGES) {
      break;
    }
    page++;
  }
  return all;
}

export const useClinicalNutritionStore = defineStore(
  "clinicalNutrition",
  () => {
    const residents = ref<Resident[]>([]);
    const residentsTruncated = ref(false);
    const activePrescriptions = ref<NutritionalPrescription[]>([]);
    const loading = ref(true);
    const error = ref<string | null>(null);

    // Allergy state (same rules as the caregiver screen, TASK-727b): only
    // residents the API answered are in the map; absence is "unknown".
    const allergiesByResident = ref<Record<number, AllergyName[]>>({});
    const failedAllergyBatches = ref<number[][]>([]);
    const allergiesStale = ref(false);
    const retryingAllergies = ref(false);
    const pendingAllergyIds = ref<Set<number>>(new Set());

    // Dashboard alerts (low intake / hydration), per resident.
    const alertsStatus = ref<AlertsStatus>("pending");
    const attentionByResident = ref<Record<number, AttentionReason[]>>({});

    // Answers of an older load (store outlives the screen) are discarded.
    let generation = 0;

    // Filters (all combine with AND).
    const residentSearch = ref("");
    const residentSearchQuery = computed(() => {
      const query = normalizeSearch(residentSearch.value);
      const letters = query.match(/\p{L}/gu)?.length ?? 0;
      return letters >= 3 ? query : "";
    });
    const dietFilter = ref<DietType | "">("");
    const onlyActive = ref(false);
    const allergyFilter = ref(false);
    const attentionFilter = ref(false);

    const requestedPage = ref(1);

    const prescriptionByResident = computed(() => {
      const map = new Map<number, NutritionalPrescription>();
      for (const prescription of activePrescriptions.value) {
        map.set(prescription.resident_id, prescription);
      }
      return map;
    });

    const rows = computed<ClinicalRow[]>(() =>
      residents.value.map((resident) => ({
        resident,
        prescription: prescriptionByResident.value.get(resident.id) ?? null,
        allergies: allergiesByResident.value[resident.id] ?? null,
        allergiesPending: pendingAllergyIds.value.has(resident.id),
        attention: attentionByResident.value[resident.id] ?? [],
      })),
    );

    const filteredRows = computed<ClinicalRow[]>(() => {
      let result = rows.value;
      const query = residentSearchQuery.value;
      if (query) {
        result = result.filter(({ resident }) =>
          normalizeSearch(resident.name).includes(query),
        );
      }
      if (onlyActive.value) {
        result = result.filter((row) => row.prescription !== null);
      }
      if (dietFilter.value) {
        // Residents without a prescription have no diet type to match.
        result = result.filter(
          (row) => row.prescription?.diet_type === dietFilter.value,
        );
      }
      if (allergyFilter.value) {
        // Only a confirmed, non-empty list counts.
        result = result.filter((row) => (row.allergies?.length ?? 0) > 0);
      }
      if (attentionFilter.value && alertsStatus.value === "ready") {
        result = result.filter((row) => row.attention.length > 0);
      }
      return result;
    });

    const lastPage = computed(() =>
      Math.max(1, Math.ceil(filteredRows.value.length / CLINICAL_PAGE_SIZE)),
    );
    // Always a page that exists: results may shrink under the current page.
    const currentPage = computed(() =>
      Math.min(Math.max(1, requestedPage.value), lastPage.value),
    );
    const total = computed(() => filteredRows.value.length);
    const pagedRows = computed(() => {
      const start = (currentPage.value - 1) * CLINICAL_PAGE_SIZE;
      return filteredRows.value.slice(start, start + CLINICAL_PAGE_SIZE);
    });

    const goToPage = (page: number) => {
      requestedPage.value = Math.min(Math.max(1, page), lastPage.value);
    };

    // A filter change restarts at page 1.
    watch(
      [residentSearchQuery, dietFilter, onlyActive, allergyFilter, attentionFilter],
      () => {
        requestedPage.value = 1;
      },
    );

    function clearFilters() {
      residentSearch.value = "";
      dietFilter.value = "";
      onlyActive.value = false;
      allergyFilter.value = false;
      attentionFilter.value = false;
      requestedPage.value = 1;
    }
    // Allergies or alerts still arriving can shrink the results for a moment
    // (a reload clears confirmed allergies first). `currentPage` already clamps
    // what is shown; the requested page is only rewritten once the data has
    // settled, so a reload lands on the last page that really exists.
    const settled = computed(
      () =>
        !loading.value &&
        pendingAllergyIds.value.size === 0 &&
        alertsStatus.value !== "pending",
    );
    watch([lastPage, settled], () => {
      if (settled.value) requestedPage.value = currentPage.value;
    });

    // Residents whose allergy query ended without confirmation.
    const unavailableAllergyCount = computed(
      () =>
        residents.value.filter(
          (resident) =>
            !(resident.id in allergiesByResident.value) &&
            !pendingAllergyIds.value.has(resident.id),
        ).length,
    );
    const allergiesChecking = computed(() => pendingAllergyIds.value.size > 0);

    const attentionAvailable = computed(() => alertsStatus.value === "ready");

    // Applies each batch as it arrives, so a slow batch never holds back others.
    function runAllergyBatches(residentIds: number[], loadGeneration: number) {
      pendingAllergyIds.value = new Set([
        ...pendingAllergyIds.value,
        ...residentIds,
      ]);
      return Promise.all(
        toBatches(residentIds).map(async (batch) => {
          const result = await fetchAllergyBatch(batch);
          if (loadGeneration !== generation) return;
          allergiesByResident.value = {
            ...allergiesByResident.value,
            ...Object.fromEntries(result.names),
          };
          if (result.failed) {
            failedAllergyBatches.value = [...failedAllergyBatches.value, batch];
          }
          if (result.stale) allergiesStale.value = true;
          const pending = new Set(pendingAllergyIds.value);
          batch.forEach((id) => pending.delete(id));
          pendingAllergyIds.value = pending;
        }),
      );
    }

    async function loadAlerts(loadGeneration: number) {
      try {
        const dashboard = await getNutritionDashboard();
        if (loadGeneration !== generation) return;
        const map: Record<number, AttentionReason[]> = {};
        const add = (id: number, reason: AttentionReason) => {
          const list = map[id] ?? (map[id] = []);
          if (!list.includes(reason)) list.push(reason);
        };
        for (const alert of dashboard.alerts.low_intake) {
          add(alert.resident_id, "low_intake");
        }
        for (const alert of dashboard.alerts.hydration_risk) {
          add(alert.resident_id, "hydration_risk");
        }
        attentionByResident.value = map;
        alertsStatus.value = "ready";
      } catch {
        if (loadGeneration !== generation) return;
        attentionByResident.value = {};
        alertsStatus.value = "failed";
        // The filter cannot apply without alerts: do not leave it checked.
        attentionFilter.value = false;
      }
    }

    const load = async () => {
      const loadGeneration = ++generation;
      loading.value = true;
      error.value = null;
      allergiesByResident.value = {};
      failedAllergyBatches.value = [];
      allergiesStale.value = false;
      pendingAllergyIds.value = new Set();
      retryingAllergies.value = false;
      // "Em atenção" keeps its choice: while the new alerts are pending the
      // filter is disabled and `filteredRows` does not apply it.
      alertsStatus.value = "pending";
      attentionByResident.value = {};
      try {
        const [residentResult, prescriptions] = await Promise.all([
          fetchAllResidents(),
          // Only the CURRENT prescription matters here; closed ones are out.
          fetchAllActivePrescriptions(),
        ]);
        if (loadGeneration !== generation) return;
        residents.value = residentResult.items;
        residentsTruncated.value = residentResult.truncated;
        activePrescriptions.value = prescriptions;
        // The list shows now; allergies and alerts arrive later and never
        // block it or fail it.
        loading.value = false;
        void runAllergyBatches(
          residentResult.items.map((resident) => resident.id),
          loadGeneration,
        );
        void loadAlerts(loadGeneration);
      } catch (e) {
        if (loadGeneration !== generation) return;
        residents.value = [];
        residentsTruncated.value = false;
        activePrescriptions.value = [];
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.clinical.loadError",
        );
      } finally {
        if (loadGeneration === generation) loading.value = false;
      }
    };

    // Transient failure: retry only the failed batches. A resident left out of
    // an answer (or a refused batch) means the list may be stale: reload it.
    const retryAllergies = async () => {
      if (retryingAllergies.value) return;
      if (allergiesStale.value) {
        await load();
        return;
      }
      const loadGeneration = generation;
      const residentIds = failedAllergyBatches.value.flat();
      failedAllergyBatches.value = [];
      retryingAllergies.value = true;
      try {
        await runAllergyBatches(residentIds, loadGeneration);
      } finally {
        if (loadGeneration === generation) retryingAllergies.value = false;
      }
    };

    return {
      residents,
      residentsTruncated,
      activePrescriptions,
      loading,
      error,
      currentPage,
      lastPage,
      total,
      residentSearch,
      dietFilter,
      onlyActive,
      allergyFilter,
      attentionFilter,
      rows,
      filteredRows,
      pagedRows,
      alertsStatus,
      attentionAvailable,
      allergiesChecking,
      unavailableAllergyCount,
      retryingAllergies,
      goToPage,
      clearFilters,
      load,
      retryAllergies,
    };
  },
);
