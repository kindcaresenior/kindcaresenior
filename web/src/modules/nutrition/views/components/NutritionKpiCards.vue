<script setup lang="ts">
import { useLocale } from "@/i18n";
import type { NutritionKpis } from "../../api";

defineProps<{ kpis: NutritionKpis }>();

const { t, n } = useLocale();
</script>

<template>
  <!-- 4 indicadores do dia — estilo dos cards do dashboard home (Home.vue). -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6" data-test="kpi-cards">
    <article
      class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-primary relative overflow-hidden group"
      data-test="kpi-active-residents"
    >
      <div class="absolute -right-4 -top-4 w-24 h-24 bg-primary-container/10 rounded-full group-hover:scale-110 transition-transform"></div>
      <div class="p-6 relative z-10">
        <div class="p-3 w-fit bg-primary-container/20 rounded-lg text-primary mb-4">
          <span class="material-symbols-outlined fill-icon text-3xl">groups</span>
        </div>
        <h2 class="display-lg text-on-surface mb-1">{{ n(kpis.total_active_residents) }}</h2>
        <p class="body-md text-on-surface-variant font-medium">
          {{ t("nutrition.dashboard.kpis.activeResidents") }}
        </p>
      </div>
    </article>

    <article
      class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-tertiary-container relative overflow-hidden group"
      data-test="kpi-active-prescriptions"
    >
      <div class="absolute -right-4 -top-4 w-24 h-24 bg-tertiary-container/10 rounded-full group-hover:scale-110 transition-transform"></div>
      <div class="p-6 relative z-10">
        <div class="p-3 w-fit bg-tertiary-container/20 rounded-lg text-tertiary-container mb-4">
          <span class="material-symbols-outlined fill-icon text-3xl">assignment</span>
        </div>
        <h2 class="display-lg text-on-surface mb-1">{{ n(kpis.prescriptions_active_count) }}</h2>
        <p class="body-md text-on-surface-variant font-medium">
          {{ t("nutrition.dashboard.kpis.activePrescriptions") }}
        </p>
      </div>
    </article>

    <article
      class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-secondary relative overflow-hidden group"
      data-test="kpi-meals-served"
    >
      <div class="absolute -right-4 -top-4 w-24 h-24 bg-secondary/10 rounded-full group-hover:scale-110 transition-transform"></div>
      <div class="p-6 relative z-10">
        <div class="p-3 w-fit bg-secondary/20 rounded-lg text-secondary mb-4">
          <span class="material-symbols-outlined fill-icon text-3xl">restaurant</span>
        </div>
        <h2 class="display-lg text-on-surface mb-1">{{ n(kpis.meals_served_today) }}</h2>
        <p class="body-md text-on-surface-variant font-medium">
          {{ t("nutrition.dashboard.kpis.mealsServed") }}
        </p>
      </div>
    </article>

    <article
      class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-tertiary relative overflow-hidden group"
      data-test="kpi-average-acceptance"
    >
      <div class="absolute -right-4 -top-4 w-24 h-24 bg-tertiary/10 rounded-full group-hover:scale-110 transition-transform"></div>
      <div class="p-6 relative z-10">
        <div class="p-3 w-fit bg-tertiary/20 rounded-lg text-tertiary mb-4">
          <span class="material-symbols-outlined fill-icon text-3xl">percent</span>
        </div>
        <h2 class="display-lg text-on-surface mb-1">
          {{ n(kpis.average_acceptance_percentage) }}%
        </h2>
        <p class="body-md text-on-surface-variant font-medium">
          {{ t("nutrition.dashboard.kpis.averageAcceptance") }}
        </p>
      </div>
    </article>
  </div>
</template>
