<script setup lang="ts">
import { onMounted } from "vue";
import { useNutritionDashboardStore } from "../store";
import NutritionKpiCards from "./components/NutritionKpiCards.vue";
import NutritionAlertsPanel from "./components/NutritionAlertsPanel.vue";
import NutritionQuickActions from "./components/NutritionQuickActions.vue";
import { useLocale } from "@/i18n";

const { t } = useLocale();
const store = useNutritionDashboardStore();

onMounted(() => {
  store.load();
});
</script>

<template>
  <section class="min-h-screen flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho da página -->
      <header class="mb-8">
        <p
          class="label-sm uppercase tracking-widest text-primary font-semibold mb-1"
          data-test="module-badge"
        >
          SeniorNutri
        </p>
        <h1 class="headline-lg text-on-surface m-0" data-test="page-title">
          {{ t("nutrition.dashboard.title") }}
        </h1>
        <p class="body-lg text-on-surface-variant mt-2" data-test="page-subtitle">
          {{ t("nutrition.dashboard.subtitle") }}
        </p>
      </header>

      <!-- Banner de erro com nova tentativa -->
      <div
        v-if="store.error"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="dashboard-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0">error_outline</span>
        <p class="body-md flex-1">{{ store.error }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="dashboard-retry"
          @click="store.load()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.dashboard.retry") }}
        </button>
      </div>

      <!-- Skeleton de carregamento: cards + painel -->
      <div
        v-else-if="store.loading"
        class="space-y-6"
        data-test="dashboard-loading"
        role="status"
        :aria-label="t('nutrition.dashboard.loading')"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <div
            v-for="i in 4"
            :key="i"
            class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-outline-variant/40 p-6 space-y-3"
          >
            <div class="h-11 w-11 rounded-lg bg-surface-container-highest animate-pulse"></div>
            <div class="h-9 w-16 bg-surface-container-highest animate-pulse rounded"></div>
            <div class="h-4 w-36 bg-surface-container-highest animate-pulse rounded"></div>
          </div>
        </div>
        <div class="bg-surface-container-lowest rounded-md shadow-sm p-6 space-y-3">
          <div class="h-5 w-40 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-24 w-full bg-surface-container-highest animate-pulse rounded"></div>
        </div>
      </div>

      <!-- Conteúdo carregado -->
      <template v-else-if="store.kpis">
        <NutritionKpiCards class="mb-6 md:mb-8" :kpis="store.kpis" />

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <NutritionAlertsPanel
            class="lg:col-span-2"
            :low-intake="store.lowIntake"
            :hydration-risk="store.hydrationRisk"
            :incidents="store.incidents"
          />
          <NutritionQuickActions />
        </div>
      </template>
    </div>
  </section>
</template>
