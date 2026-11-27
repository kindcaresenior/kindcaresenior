import { ref, computed } from "vue";
import { defineStore } from "pinia";
import {
  createHydration,
  createMealIngestion,
  getHydrationDailyTotal,
  listNutritionalPrescriptions,
  type HydrationLog,
  type HydrationLogPayload,
  type MealIngestionLog,
  type MealIngestionLogPayload,
  type NutritionalPrescription,
} from "./api";
import { listResidents, type Resident } from "@/modules/residentes/api";
import { listAllergyNames, type AllergyName } from "@/modules/allergies/api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

// Mesmo padrão dos demais stores do módulo: sem componente ativo, a tradução
// usa a instância global do vue-i18n.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

// Uma linha da lista do cuidador: residente + prescrição ATIVA (metas/dieta)
// + alergias (tags de segurança do cartão).
export interface CaregiverCard {
  resident: Resident;
  prescription: NutritionalPrescription | null;
  // `false` when the card has no prescription but the list of active
  // prescriptions was cut off: "no active prescription" is not confirmed.
  prescriptionConfirmed: boolean;
  // `[]` only when the API answered this resident with an empty list. `null`
  // means unknown (failed, left out of the answer, or not asked yet): the
  // card must never read as "no allergies" in that case.
  allergies: AllergyName[] | null;
  // The batch with this resident is still on its way.
  allergiesPending: boolean;
}

// Valor sintético do filtro de pavimento para quartos sem prefixo numérico
// (ex.: "Enfermaria B"). "" é o "Todos" do <select>.
export const UNKNOWN_FLOOR = "unknown";

export function floorOfRoom(room: string | null | undefined): string {
  // Pavimento = primeiro dígito do quarto ("101" → "1"); quartos sem prefixo
  // numérico ("Enfermaria B") caem no grupo próprio.
  const match = /^(\d)/.exec(room ?? "");
  return match ? match[1] : UNKNOWN_FLOOR;
}

// A lista de residentes vem paginada (20/página); o cuidador precisa ver a
// casa inteira, então consomemos todas as páginas com um teto defensivo. O
// teto não muda (TASK-727b): quando a carga para nele, a tela avisa.
const MAX_RESIDENT_PAGES = 20;

// `GET /api/allergies` answers up to 100 residents per call.
const ALLERGY_BATCH_SIZE = 100;

interface Paged<T> {
  items: T[];
  // Stopped at the page cap with pages still left.
  truncated: boolean;
}

async function fetchAllResidents(): Promise<Paged<Resident>> {
  const all: Resident[] = [];
  let page = 1;
  for (;;) {
    const result = await listResidents(page);
    all.push(...result.data);
    if (page >= result.last_page) return { items: all, truncated: false };
    if (page >= MAX_RESIDENT_PAGES) return { items: all, truncated: true };
    page++;
  }
}

async function fetchAllActivePrescriptions(): Promise<
  Paged<NutritionalPrescription>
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
    if (page >= result.lastPage) return { items: all, truncated: false };
    if (page >= MAX_RESIDENT_PAGES) return { items: all, truncated: true };
    page++;
  }
}

// A batch that does not answer in time counts as a network failure, so
// "Tentar novamente" can ask it again instead of leaving cards pending.
export const ALLERGY_BATCH_TIMEOUT_MS = 15_000;

interface AllergyBatchResult {
  // Residents the API answered, with their (possibly empty) list.
  names: Map<number, AllergyName[]>;
  // Failed in a way worth retrying as it is (no answer, timeout, 5xx, 429).
  failed: boolean;
  // A resident was left out of the answer, or the batch was refused (4xx):
  // the list itself may be out of date, so retrying the same ids would not help.
  stale: boolean;
}

function isTransient(error: unknown): boolean {
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === undefined || status >= 500 || status === 429;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function toBatches(residentIds: number[]): number[][] {
  const batches: number[][] = [];
  for (let i = 0; i < residentIds.length; i += ALLERGY_BATCH_SIZE) {
    batches.push(residentIds.slice(i, i + ALLERGY_BATCH_SIZE));
  }
  return batches;
}

async function fetchAllergyBatch(batch: number[]): Promise<AllergyBatchResult> {
  const result: AllergyBatchResult = { names: new Map(), failed: false, stale: false };
  let data: Record<string, AllergyName[]>;
  try {
    data = await withTimeout(listAllergyNames(batch), ALLERGY_BATCH_TIMEOUT_MS);
  } catch (error) {
    if (isTransient(error)) result.failed = true;
    else result.stale = true;
    return result;
  }
  for (const id of batch) {
    const list = Object.prototype.hasOwnProperty.call(data, String(id))
      ? data[String(id)]
      : undefined;
    // Only an explicit list for this id means "checked".
    if (Array.isArray(list)) result.names.set(id, list);
    else result.stale = true;
  }
  return result;
}

export const useCaregiverNutritionStore = defineStore(
  "caregiverNutrition",
  () => {
    const residents = ref<Resident[]>([]);
    const activePrescriptions = ref<NutritionalPrescription[]>([]);
    // Only residents the API answered: absence means "unknown", never "none".
    const allergiesByResident = ref<Record<number, AllergyName[]>>({});
    const failedAllergyBatches = ref<number[][]>([]);
    const allergiesStale = ref(false);
    const retryingAllergies = ref(false);
    // Residents whose batch is still on its way: their cards say "checking",
    // not "unavailable".
    const pendingAllergyIds = ref<Set<number>>(new Set());
    // Each `load()` gets a number. The store outlives the screen (Pinia), so
    // leaving and coming back starts a new load while an older load or retry
    // may still answer: only answers of the current load are applied.
    let generation = 0;
    const residentsTruncated = ref(false);
    const prescriptionsTruncated = ref(false);
    // Total do dia por residente; só é buscado quando o modal de hidratação
    // abre (uma chamada por residente) e atualizado após cada registro.
    const dailyTotals = ref<Record<number, number>>({});
    // Inicia `true`: o `onMounted` da view chama `load()` na primeira pintura.
    const loading = ref(true);
    const error = ref<string | null>(null);

    // Filtros rápidos da visão mobile. A "ala" do prompt virou PAVIMENTO,
    // derivado do prefixo numérico do quarto. A ala do residente (TASK-711) é
    // opcional e não é usada neste filtro.
    const search = ref("");
    const floorFilter = ref("");

    const prescriptionByResident = computed(() => {
      const map = new Map<number, NutritionalPrescription>();
      for (const prescription of activePrescriptions.value) {
        map.set(prescription.resident_id, prescription);
      }
      return map;
    });

    // Pavimentos presentes no cadastro, em ordem numérica. `unknown` entra por
    // último só se houver algum quarto sem prefixo numérico.
    const floors = computed<string[]>(() => {
      const found = new Set<string>();
      for (const resident of residents.value) {
        found.add(floorOfRoom(resident.room));
      }
      const numeric = [...found]
        .filter((floor) => floor !== UNKNOWN_FLOOR)
        .sort((a, b) => Number(a) - Number(b));
      return found.has(UNKNOWN_FLOOR)
        ? [...numeric, UNKNOWN_FLOOR]
        : numeric;
    });

    const cards = computed<CaregiverCard[]>(() =>
      residents.value.map((resident) => {
        const prescription = prescriptionByResident.value.get(resident.id) ?? null;
        return {
          resident,
          prescription,
          prescriptionConfirmed: prescription !== null || !prescriptionsTruncated.value,
          allergies: allergiesByResident.value[resident.id] ?? null,
          allergiesPending: pendingAllergyIds.value.has(resident.id),
        };
      }),
    );

    // Some card shows "Alergias indisponíveis": the warning stays until every
    // resident has a valid answer.
    const allergiesUnavailable = computed(() =>
      residents.value.some(
        (resident) =>
          !(resident.id in allergiesByResident.value) &&
          !pendingAllergyIds.value.has(resident.id),
      ),
    );

    // Asks the batches in parallel and applies each one as it arrives, so a
    // slow batch never holds back the cards of the others.
    function runAllergyBatches(residentIds: number[], loadGeneration: number) {
      pendingAllergyIds.value = new Set([...pendingAllergyIds.value, ...residentIds]);
      return Promise.all(
        toBatches(residentIds).map(async (batch) => {
          const result = await fetchAllergyBatch(batch);
          if (loadGeneration !== generation) return;
          allergiesByResident.value = {
            ...allergiesByResident.value,
            ...Object.fromEntries(result.names),
          };
          if (result.failed) failedAllergyBatches.value = [...failedAllergyBatches.value, batch];
          if (result.stale) allergiesStale.value = true;
          const pending = new Set(pendingAllergyIds.value);
          batch.forEach((id) => pending.delete(id));
          pendingAllergyIds.value = pending;
        }),
      );
    }

    const filteredCards = computed<CaregiverCard[]>(() => {
      const query = search.value.trim().toLowerCase();
      return cards.value.filter((card) => {
        if (
          floorFilter.value &&
          floorOfRoom(card.resident.room) !== floorFilter.value
        ) {
          return false;
        }
        if (!query) return true;
        return (
          card.resident.name.toLowerCase().includes(query) ||
          (card.resident.room ?? "").toLowerCase().includes(query)
        );
      });
    });

    const load = async () => {
      const loadGeneration = ++generation;
      loading.value = true;
      error.value = null;
      allergiesByResident.value = {};
      failedAllergyBatches.value = [];
      allergiesStale.value = false;
      pendingAllergyIds.value = new Set();
      retryingAllergies.value = false;
      try {
        const [residentPage, prescriptionPage] = await Promise.all([
          fetchAllResidents(),
          fetchAllActivePrescriptions(),
        ]);
        if (loadGeneration !== generation) return;
        residents.value = residentPage.items;
        residentsTruncated.value = residentPage.truncated;
        activePrescriptions.value = prescriptionPage.items;
        prescriptionsTruncated.value = prescriptionPage.truncated;
        // The list shows now; allergies arrive per batch. Their failures never
        // fail the list: they mark cards as unknown.
        loading.value = false;
        void runAllergyBatches(
          residentPage.items.map((resident) => resident.id),
          loadGeneration,
        );
      } catch (e) {
        if (loadGeneration !== generation) return;
        residents.value = [];
        activePrescriptions.value = [];
        residentsTruncated.value = false;
        prescriptionsTruncated.value = false;
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.caregiver.loadError",
        );
      } finally {
        if (loadGeneration === generation) loading.value = false;
      }
    };

    // "Tentar novamente" of the allergy warning. A transient failure retries
    // only the batches that failed. A resident left out of an answer (or a
    // refused batch) means the list may be out of date (resident deleted or
    // transferred): reload the whole screen instead of asking the same ids.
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

    const loadDailyTotal = async (residentId: number) => {
      try {
        const total = await getHydrationDailyTotal(residentId);
        dailyTotals.value = {
          ...dailyTotals.value,
          [residentId]: total.total_ml,
        };
      } catch {
        // Meta/histórico é apoio visual: sem ele o modal segue operável.
      }
    };

    const submitMealIngestion = async (payload: MealIngestionLogPayload) => {
      try {
        const log: MealIngestionLog = await createMealIngestion(payload);
        return log;
      } catch (e) {
        throw extractApiErrorLocalized(
          translator,
          e,
          "nutrition.caregiver.meal.saveError",
        );
      }
    };

    const submitHydration = async (residentId: number, amountMl: number) => {
      const payload: HydrationLogPayload = {
        resident_id: residentId,
        amount_ml: amountMl,
      };
      try {
        const log: HydrationLog = await createHydration(payload);
        // Recarrega o total do dia em vez de somar localmente: outro cuidador
        // pode ter registado o mesmo residente nesse meio-tempo.
        await loadDailyTotal(residentId);
        return log;
      } catch (e) {
        throw extractApiErrorLocalized(
          translator,
          e,
          "nutrition.caregiver.hydration.saveError",
        );
      }
    };

    return {
      residents,
      activePrescriptions,
      allergiesByResident,
      allergiesUnavailable,
      retryingAllergies,
      residentsTruncated,
      prescriptionsTruncated,
      dailyTotals,
      loading,
      error,
      search,
      floorFilter,
      floors,
      cards,
      filteredCards,
      load,
      retryAllergies,
      loadDailyTotal,
      submitMealIngestion,
      submitHydration,
    };
  },
);
