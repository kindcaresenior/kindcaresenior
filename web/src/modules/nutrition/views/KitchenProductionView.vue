<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useKitchenProductionStore } from "../kitchenStore";
import type { MealType } from "../api";
import KitchenProductionSummaryCards from "../components/kitchen/KitchenProductionSummaryCards.vue";
import KitchenExceptionsList from "../components/kitchen/KitchenExceptionsList.vue";
import TrayLabelsPrinterModal from "../components/kitchen/TrayLabelsPrinterModal.vue";
import { MEAL_TYPES } from "../constants";
import { useLocale } from "@/i18n";

// Cozinha & Produção / KDS (TASK-308). Read-only e SEM dado clínico sensível:
// consolida o que a API (`/api/kitchen/*`) devolve por facility. Duas abas
// (consolidado de panela / mapa de substituições) + impressão de etiquetas.
const { t } = useLocale();
const store = useKitchenProductionStore();

// "" = todas as refeições (a API trata `meal_type` como opcional).
const MEAL_TYPE_FILTER_OPTIONS: Array<MealType | ""> = ["", ...MEAL_TYPES];

type Tab = "summary" | "exceptions";
const activeTab = ref<Tab>("summary");
const labelsOpen = ref(false);

onMounted(() => {
  store.load();
});

function onMealTypeChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value as MealType | "";
  store.setMealType(value);
}
</script>

<template>
  <section class="min-h-screen flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho + ação de impressão -->
      <header class="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p
            class="label-sm uppercase tracking-widest text-primary font-semibold mb-1"
            data-test="module-badge"
          >
            SeniorNutri
          </p>
          <h1 class="headline-lg text-on-surface m-0" data-test="page-title">
            {{ t("nutrition.kitchen.title") }}
          </h1>
          <p class="body-lg text-on-surface-variant mt-2" data-test="page-subtitle">
            {{ t("nutrition.kitchen.subtitle") }}
          </p>
        </div>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="kitchen-open-labels"
          @click="labelsOpen = true"
        >
          <span class="material-symbols-outlined">print</span>
          {{ t("nutrition.kitchen.labels.print") }}
        </button>
      </header>

      <!-- Filtro de refeição -->
      <div
        class="bg-surface-container-lowest rounded-md shadow-sm p-4 md:p-6 mb-6"
        data-test="kitchen-filters"
      >
        <div class="form-group mb-0 max-w-sm">
          <label class="field-label" for="kitchen-meal-type">{{
            t("nutrition.kitchen.mealType.label")
          }}</label>
          <select
            id="kitchen-meal-type"
            :value="store.mealType"
            class="field appearance-none"
            data-test="kitchen-meal-type-filter"
            @change="onMealTypeChange"
          >
            <option
              v-for="option in MEAL_TYPE_FILTER_OPTIONS"
              :key="option"
              :value="option"
            >
              {{
                option
                  ? t(`nutrition.kitchen.mealType.types.${option}`)
                  : t("nutrition.kitchen.mealType.all")
              }}
            </option>
          </select>
        </div>
      </div>

      <!-- Banner de erro com nova tentativa -->
      <div
        v-if="store.error"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="kitchen-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0">error_outline</span>
        <p class="body-md flex-1">{{ store.error }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="kitchen-retry"
          @click="store.load()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.kitchen.retry") }}
        </button>
      </div>

      <!-- Skeleton de carregamento -->
      <div
        v-else-if="store.loading"
        class="space-y-6"
        data-test="kitchen-loading"
        role="status"
        :aria-label="t('nutrition.kitchen.loading')"
      >
        <div class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-outline-variant/40 p-6 space-y-3">
          <div class="h-4 w-32 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-10 w-20 bg-surface-container-highest animate-pulse rounded"></div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <div
            v-for="i in 3"
            :key="i"
            class="bg-surface-container-lowest rounded-md shadow-sm p-5 space-y-3"
          >
            <div class="h-5 w-36 bg-surface-container-highest animate-pulse rounded"></div>
            <div class="h-4 w-full bg-surface-container-highest animate-pulse rounded"></div>
            <div class="h-4 w-3/4 bg-surface-container-highest animate-pulse rounded"></div>
          </div>
        </div>
      </div>

      <!-- Conteúdo carregado -->
      <template v-else-if="store.summary">
        <!-- Abas -->
        <div
          class="flex gap-2 mb-6 border-b border-outline-variant/40"
          role="tablist"
          :aria-label="t('nutrition.kitchen.title')"
        >
          <button
            type="button"
            id="kitchen-tab-summary"
            role="tab"
            aria-controls="kitchen-panel"
            :aria-selected="activeTab === 'summary'"
            class="px-4 py-2 title-sm rounded-t-md transition-colors focus-ring"
            :class="
              activeTab === 'summary'
                ? 'text-primary border-b-2 border-primary -mb-px'
                : 'text-on-surface-variant hover:text-on-surface'
            "
            data-test="kitchen-tab-summary"
            @click="activeTab = 'summary'"
          >
            {{ t("nutrition.kitchen.tabs.summary") }}
          </button>
          <button
            type="button"
            id="kitchen-tab-exceptions"
            role="tab"
            aria-controls="kitchen-panel"
            :aria-selected="activeTab === 'exceptions'"
            class="px-4 py-2 title-sm rounded-t-md transition-colors focus-ring"
            :class="
              activeTab === 'exceptions'
                ? 'text-primary border-b-2 border-primary -mb-px'
                : 'text-on-surface-variant hover:text-on-surface'
            "
            data-test="kitchen-tab-exceptions"
            @click="activeTab = 'exceptions'"
          >
            {{ t("nutrition.kitchen.tabs.exceptions") }}
          </button>
        </div>

        <!-- Um único painel no DOM: `aria-labelledby` aponta para a aba ativa. -->
        <div
          id="kitchen-panel"
          role="tabpanel"
          :aria-labelledby="`kitchen-tab-${activeTab}`"
          tabindex="0"
        >
          <KitchenProductionSummaryCards
            v-if="activeTab === 'summary'"
            :summary="store.summary"
          />
          <KitchenExceptionsList v-else :exceptions="store.exceptions" />
        </div>
      </template>
    </div>

    <TrayLabelsPrinterModal :open="labelsOpen" @close="labelsOpen = false" />
  </section>
</template>
