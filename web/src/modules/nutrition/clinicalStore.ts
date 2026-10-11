import { ref, computed } from "vue";
import { defineStore } from "pinia";
import {
  listNutritionalPrescriptions,
  type DietType,
  type NutritionalPrescription,
} from "./api";
import { listResidents, type Resident } from "@/modules/residentes/api";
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
export interface ClinicalRow {
  resident: Resident;
  prescription: NutritionalPrescription | null;
}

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
    const activePrescriptions = ref<NutritionalPrescription[]>([]);
    const loading = ref(true);
    const error = ref<string | null>(null);
    const currentPage = ref(1);
    const lastPage = ref(1);
    const total = ref(0);

    // Filtros rápidos exigidos pela TASK-307.
    const dietFilter = ref<DietType | "">("");
    const onlyActive = ref(false);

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
      })),
    );

    const filteredRows = computed<ClinicalRow[]>(() => {
      let result = rows.value;
      if (onlyActive.value) {
        result = result.filter((row) => row.prescription !== null);
      }
      if (dietFilter.value) {
        // Filtrar por dieta só faz sentido para quem tem prescrição: quem está
        // "Pendente" não tem tipo de dieta para casar.
        result = result.filter(
          (row) => row.prescription?.diet_type === dietFilter.value,
        );
      }
      return result;
    });

    const load = async (page = 1) => {
      loading.value = true;
      error.value = null;
      try {
        const [residentPage, prescriptions] = await Promise.all([
          listResidents(page),
          // A lista é da visão clínica: só a prescrição VIGENTE interessa
          // (dieta "atual" + status Ativa). Encerradas ficam de fora.
          fetchAllActivePrescriptions(),
        ]);
        residents.value = residentPage.data;
        // fetchAllActivePrescriptions devolve array PLANO (todas as páginas).
        activePrescriptions.value = prescriptions;
        currentPage.value = residentPage.current_page;
        lastPage.value = residentPage.last_page;
        total.value = residentPage.total;
      } catch (e) {
        residents.value = [];
        activePrescriptions.value = [];
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.clinical.loadError",
        );
      } finally {
        loading.value = false;
      }
    };

    return {
      residents,
      activePrescriptions,
      loading,
      error,
      currentPage,
      lastPage,
      total,
      dietFilter,
      onlyActive,
      rows,
      filteredRows,
      load,
    };
  },
);
