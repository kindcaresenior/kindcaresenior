import { ref, computed } from "vue";
import { defineStore } from "pinia";
import {
  getNutritionDashboard,
  type NutritionDashboardAlerts,
  type NutritionKpis,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

// Store não pode chamar `useTranslator()` (exige componente ativo); a instância
// global do vue-i18n é a mesma que `useI18n()` devolve dentro do componente, então
// o texto sai já traduzido para o `ref`.
// Arrow functions: `i18n.global.t` depende do `this` do composer, então não
// pode ser desreferenciado e guardado direto.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

export const useNutritionDashboardStore = defineStore(
  "nutritionDashboard",
  () => {
    const kpis = ref<NutritionKpis | null>(null);
    const alerts = ref<NutritionDashboardAlerts | null>(null);
    // Inicia `true`: o `onMounted` da view dispara o `load()` na primeira
    // pintura — assim o skeleton cobre o frame inicial em vez de um vazio.
    const loading = ref(true);
    const error = ref<string | null>(null);

    const lowIntake = computed(() => alerts.value?.low_intake ?? []);
    const hydrationRisk = computed(() => alerts.value?.hydration_risk ?? []);
    const incidents = computed(() => alerts.value?.incidents ?? []);

    const load = async () => {
      loading.value = true;
      error.value = null;
      try {
        const data = await getNutritionDashboard();
        kpis.value = data.kpis;
        alerts.value = data.alerts;
      } catch (e) {
        // Sem dados não há dashboard: limpa para o banner de erro não
        // conviver com números velhos. O retry chama `load()` de novo.
        kpis.value = null;
        alerts.value = null;
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.dashboard.loadError",
        );
      } finally {
        loading.value = false;
      }
    };

    return { kpis, alerts, loading, error, lowIntake, hydrationRisk, incidents, load };
  },
);
