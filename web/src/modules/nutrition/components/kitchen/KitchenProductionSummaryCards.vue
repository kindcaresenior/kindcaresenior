<script setup lang="ts">
import { useLocale } from "@/i18n";
import type { KitchenProductionSummary } from "../../api";

// Consolidado de produção (TASK-308). Read-only e SEM dado clínico sensível:
// mostra apenas contagens por dieta/consistência/via e os lotes de panela.
defineProps<{ summary: KitchenProductionSummary }>();

const { t, n } = useLocale();
</script>

<template>
  <div class="space-y-6" data-test="kitchen-summary">
    <!-- Total de refeições — número grande, alto contraste (KDS). -->
    <article
      class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-primary p-6"
      data-test="kitchen-total-meals"
    >
      <p class="label-sm uppercase tracking-widest text-on-surface-variant mb-1">
        {{ t("nutrition.kitchen.summary.totalMeals") }}
      </p>
      <h2 class="display-lg text-on-surface leading-none">
        {{ n(summary.total_meals) }}
      </h2>
    </article>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
      <!-- Por tipo de dieta -->
      <article
        class="bg-surface-container-lowest rounded-md shadow-sm p-5"
        data-test="kitchen-by-diet"
      >
        <h3 class="title-sm text-on-surface mb-4 flex items-center gap-2">
          <span class="material-symbols-outlined text-primary text-[20px]">restaurant_menu</span>
          {{ t("nutrition.kitchen.summary.byDiet") }}
        </h3>
        <ul class="space-y-2">
          <li
            v-for="(count, key) in summary.by_diet_type"
            :key="key"
            class="flex items-center justify-between gap-3 body-md"
            data-test="kitchen-by-diet-row"
          >
            <span class="text-on-surface-variant truncate">
              {{ t(`nutrition.kitchen.dietTypes.${key}`) }}
            </span>
            <span class="title-sm text-on-surface">{{ n(count ?? 0) }}</span>
          </li>
        </ul>
      </article>

      <!-- Por consistência -->
      <article
        class="bg-surface-container-lowest rounded-md shadow-sm p-5"
        data-test="kitchen-by-thickening"
      >
        <h3 class="title-sm text-on-surface mb-4 flex items-center gap-2">
          <span class="material-symbols-outlined text-tertiary text-[20px]">blender</span>
          {{ t("nutrition.kitchen.summary.byThickening") }}
        </h3>
        <ul class="space-y-2">
          <li
            v-for="(count, key) in summary.by_thickening_level"
            :key="key"
            class="flex items-center justify-between gap-3 body-md"
            data-test="kitchen-by-thickening-row"
          >
            <span class="text-on-surface-variant truncate">
              {{ t(`nutrition.kitchen.thickeningLevels.${key}`) }}
            </span>
            <span class="title-sm text-on-surface">{{ n(count ?? 0) }}</span>
          </li>
        </ul>
      </article>

      <!-- Por via de administração -->
      <article
        class="bg-surface-container-lowest rounded-md shadow-sm p-5"
        data-test="kitchen-by-route"
      >
        <h3 class="title-sm text-on-surface mb-4 flex items-center gap-2">
          <span class="material-symbols-outlined text-secondary text-[20px]">medical_services</span>
          {{ t("nutrition.kitchen.summary.byRoute") }}
        </h3>
        <ul class="space-y-2">
          <li
            v-for="(count, key) in summary.by_route"
            :key="key"
            class="flex items-center justify-between gap-3 body-md"
            data-test="kitchen-by-route-row"
          >
            <span class="text-on-surface-variant truncate">
              {{ t(`nutrition.kitchen.routes.${key}`) }}
            </span>
            <span class="title-sm text-on-surface">{{ n(count ?? 0) }}</span>
          </li>
        </ul>
      </article>
    </div>

    <!-- Lotes de panela: dieta × consistência × via -->
    <article
      class="bg-surface-container-lowest rounded-md shadow-sm p-5 md:p-6"
      data-test="kitchen-groups"
    >
      <h3 class="title-sm text-on-surface mb-4">
        {{ t("nutrition.kitchen.summary.groupsTitle") }}
      </h3>
      <p
        v-if="summary.groups.length === 0"
        class="body-md text-on-surface-variant"
        data-test="kitchen-groups-empty"
      >
        {{ t("nutrition.kitchen.summary.empty") }}
      </p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="label-sm uppercase tracking-wide text-on-surface-variant">
              <th class="py-2 pr-4">{{ t("nutrition.kitchen.summary.byDiet") }}</th>
              <th class="py-2 pr-4">{{ t("nutrition.kitchen.summary.byThickening") }}</th>
              <th class="py-2 pr-4">{{ t("nutrition.kitchen.summary.byRoute") }}</th>
              <th class="py-2 text-right">{{ t("nutrition.kitchen.summary.totalMeals") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(group, index) in summary.groups"
              :key="index"
              class="border-t border-outline-variant/40"
              data-test="kitchen-group-row"
            >
              <td class="py-3 pr-4 body-md text-on-surface">
                {{ t(`nutrition.kitchen.dietTypes.${group.diet_type}`) }}
              </td>
              <td class="py-3 pr-4 body-md text-on-surface-variant">
                {{ t(`nutrition.kitchen.thickeningLevels.${group.thickening_level}`) }}
              </td>
              <td class="py-3 pr-4 body-md text-on-surface-variant">
                {{ t(`nutrition.kitchen.routes.${group.route}`) }}
              </td>
              <td class="py-3 text-right title-sm text-on-surface whitespace-nowrap">
                {{ t("nutrition.kitchen.summary.mealsCount", { total: group.meals_count }) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </div>
</template>
