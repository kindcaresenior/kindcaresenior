import { ref } from "vue";
import { defineStore } from "pinia";
import {
  getKitchenExceptions,
  getKitchenProductionSummary,
  getKitchenTrayLabels,
  type KitchenException,
  type KitchenProductionSummary,
  type KitchenTrayLabel,
  type MealType,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

// Store não pode chamar `useTranslator()` (exige componente ativo); a instância
// global do vue-i18n é a mesma usada dentro do componente. Arrow functions
// porque `i18n.global.t` depende do `this` do composer.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

// Produção da Cozinha (TASK-308). Read-only: consolida o que a API
// (`/api/kitchen/*`) devolve para a facility do usuário, sempre filtrando por
// `mealType` ("" = todas as refeições). As etiquetas são carregadas sob demanda
// (só quando o modal de impressão abre) para não pesar o carregamento da tela.
export const useKitchenProductionStore = defineStore(
  "kitchenProduction",
  () => {
    const mealType = ref<MealType | "">("");
    const summary = ref<KitchenProductionSummary | null>(null);
    const exceptions = ref<KitchenException[]>([]);
    const labels = ref<KitchenTrayLabel[]>([]);
    // Inicia `true`: o `onMounted` da view chama `load()` na primeira pintura.
    const loading = ref(true);
    const error = ref<string | null>(null);
    const labelsLoading = ref(false);
    const labelsError = ref<string | null>(null);

    // Tokens de sequência: em conexão lenta, trocar a refeição dispara uma
    // busca antes da anterior responder. Sem a guarda, a resposta VELHA
    // (ex.: café da manhã) sobrescreveria a tabela enquanto o <select> mostra
    // "Almoço". Apenas o último request em andamento escreve no state.
    let loadSeq = 0;
    let labelsSeq = 0;

    const load = async () => {
      const seq = ++loadSeq;
      loading.value = true;
      error.value = null;
      try {
        const type = mealType.value === "" ? null : mealType.value;
        const [summaryData, exceptionsData] = await Promise.all([
          getKitchenProductionSummary(type),
          getKitchenExceptions(type),
        ]);
        if (seq !== loadSeq) return;
        summary.value = summaryData;
        exceptions.value = exceptionsData;
      } catch (e) {
        if (seq !== loadSeq) return;
        // Sem dados não há painel: limpa para o banner de erro não conviver
        // com números velhos. O retry chama `load()` de novo.
        summary.value = null;
        exceptions.value = [];
        error.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.kitchen.loadError",
        );
      } finally {
        // Uma busca obsoleta não pode desligar o skeleton da vigente.
        if (seq === loadSeq) loading.value = false;
      }
    };

    // Troca a refeição e recarrega. Igualar o valor não dispara nova busca.
    function setMealType(value: MealType | "") {
      if (mealType.value === value) return;
      mealType.value = value;
      void load();
    }

    const loadLabels = async () => {
      const seq = ++labelsSeq;
      labelsLoading.value = true;
      labelsError.value = null;
      try {
        const type = mealType.value === "" ? null : mealType.value;
        const labelsData = await getKitchenTrayLabels(type);
        if (seq !== labelsSeq) return;
        labels.value = labelsData;
      } catch (e) {
        if (seq !== labelsSeq) return;
        labels.value = [];
        labelsError.value = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.kitchen.labels.loadError",
        );
      } finally {
        if (seq === labelsSeq) labelsLoading.value = false;
      }
    };

    return {
      mealType,
      summary,
      exceptions,
      labels,
      loading,
      error,
      labelsLoading,
      labelsError,
      load,
      setMealType,
      loadLabels,
    };
  },
);
