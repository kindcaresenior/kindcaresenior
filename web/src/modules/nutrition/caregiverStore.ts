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
import { listAllergies, type Allergy } from "@/modules/allergies/api";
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
  allergies: Allergy[];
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
// casa inteira, então consomemos todas as páginas com um teto defensivo.
const MAX_RESIDENT_PAGES = 20;

// Alergias não têm endpoint em lote: uma chamada por residente. Teto para não
// disparar centenas de requests num cadastro grande — acima disso, o cartão
// fica sem tag (a prescrição/dieta continua vindo em lote).
const MAX_ALLERGY_FETCH = 100;
const ALLERGY_CHUNK_SIZE = 8;

async function fetchAllResidents(): Promise<Resident[]> {
  const all: Resident[] = [];
  let page = 1;
  for (;;) {
    const result = await listResidents(page);
    all.push(...result.data);
    if (page >= result.last_page || page >= MAX_RESIDENT_PAGES) break;
    page++;
  }
  return all;
}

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
    if (page >= result.lastPage || page >= MAX_RESIDENT_PAGES) break;
    page++;
  }
  return all;
}

async function fetchAllergies(
  residentIds: number[],
): Promise<Map<number, Allergy[]>> {
  const map = new Map<number, Allergy[]>();
  const ids = residentIds.slice(0, MAX_ALLERGY_FETCH);
  for (let i = 0; i < ids.length; i += ALLERGY_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + ALLERGY_CHUNK_SIZE);
    // Falha isolada (ex.: papel sem leitura de alergia) degrada para "sem
    // tags" em vez de quebrar a lista inteira.
    const results = await Promise.all(
      chunk.map((id) => listAllergies(id).catch(() => [] as Allergy[])),
    );
    chunk.forEach((id, index) => map.set(id, results[index]));
  }
  return map;
}

export const useCaregiverNutritionStore = defineStore(
  "caregiverNutrition",
  () => {
    const residents = ref<Resident[]>([]);
    const activePrescriptions = ref<NutritionalPrescription[]>([]);
    const allergiesByResident = ref<Record<number, Allergy[]>>({});
    // Total do dia por residente; só é buscado quando o modal de hidratação
    // abre (uma chamada por residente) e atualizado após cada registro.
    const dailyTotals = ref<Record<number, number>>({});
    // Inicia `true`: o `onMounted` da view chama `load()` na primeira pintura.
    const loading = ref(true);
    const error = ref<string | null>(null);

    // Filtros rápidos da visão mobile. A "ala" do prompt virou PAVIMENTO,
    // derivado do prefixo numérico do quarto — a tabela `residents` não tem
    // vínculo com `wings` (só funcionários têm).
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
      residents.value.map((resident) => ({
        resident,
        prescription: prescriptionByResident.value.get(resident.id) ?? null,
        allergies: allergiesByResident.value[resident.id] ?? [],
      })),
    );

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
      loading.value = true;
      error.value = null;
      try {
        const [residentList, prescriptions] = await Promise.all([
          fetchAllResidents(),
          fetchAllActivePrescriptions(),
        ]);
        residents.value = residentList;
        activePrescriptions.value = prescriptions;
        allergiesByResident.value = Object.fromEntries(
          await fetchAllergies(residentList.map((resident) => resident.id)),
        );
      } catch (e) {
        residents.value = [];
        activePrescriptions.value = [];
        allergiesByResident.value = {};
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.caregiver.loadError",
        );
      } finally {
        loading.value = false;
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
      dailyTotals,
      loading,
      error,
      search,
      floorFilter,
      floors,
      cards,
      filteredCards,
      load,
      loadDailyTotal,
      submitMealIngestion,
      submitHydration,
    };
  },
);
