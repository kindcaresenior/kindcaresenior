<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { useClinicalNutritionStore } from "../clinicalStore";
import { NUTRITION_ROUTES } from "../constants";
import type { DietType } from "../api";
import type { Resident } from "@/modules/residentes/api";
import { useTranslator } from "@/i18n";

// Visão Clínica (TASK-307): lista de residentes cruzada com as prescrições
// ATIVAS. A criação da prescrição acontece na página própria da TASK-725c.
const { t } = useTranslator();
const router = useRouter();
const store = useClinicalNutritionStore();

const DIET_FILTER_OPTIONS: Array<DietType | ""> = [
  "",
  "general",
  "soft",
  "pureed",
  "liquid",
  "enteral",
];

onMounted(() => {
  store.load();
});

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function prescribe(resident: Resident) {
  void router.push({
    name: NUTRITION_ROUTES.prescriptionCreate,
    params: { residentId: resident.id },
  });
}
</script>

<template>
  <section class="flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <header class="mb-8">
        <p
          class="label-sm uppercase tracking-widest text-primary font-semibold mb-1"
          data-test="module-badge"
        >
          SeniorNutri
        </p>
        <h1 class="headline-lg text-on-surface m-0" data-test="page-title">
          {{ t("nutrition.clinical.title") }}
        </h1>
        <p
          class="body-lg text-on-surface-variant mt-2"
          data-test="page-subtitle"
        >
          {{ t("nutrition.clinical.subtitle") }}
        </p>
      </header>

      <!-- Filtros rápidos -->
      <div
        class="bg-surface-container-lowest rounded-md shadow-sm p-4 md:p-6 mb-6"
        data-test="clinical-filters"
      >
        <h2 class="title-sm text-on-surface mb-4">
          {{ t("nutrition.clinical.filters.sectionTitle") }}
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div class="form-group mb-0">
            <label class="field-label" for="filter-diet">{{
              t("nutrition.clinical.filters.dietType")
            }}</label>
            <select
              id="filter-diet"
              v-model="store.dietFilter"
              class="field appearance-none"
              data-test="filter-diet-type"
            >
              <option
                v-for="option in DIET_FILTER_OPTIONS"
                :key="option"
                :value="option"
              >
                {{
                  option
                    ? t(`nutrition.clinical.dietTypes.${option}`)
                    : t("nutrition.clinical.filters.allDiets")
                }}
              </option>
            </select>
          </div>
          <label
            class="flex items-end gap-2 body-md text-on-surface cursor-pointer pb-2"
            for="filter-only-active"
          >
            <input
              id="filter-only-active"
              v-model="store.onlyActive"
              type="checkbox"
              class="w-4 h-4 accent-primary"
              data-test="filter-only-active"
            />
            {{ t("nutrition.clinical.filters.onlyActive") }}
          </label>
        </div>
      </div>

      <!-- Banner de erro -->
      <div
        v-if="store.error"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="clinical-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0"
          >error_outline</span
        >
        <p class="body-md flex-1">{{ store.error }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="clinical-retry"
          @click="store.load()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.clinical.retry") }}
        </button>
      </div>

      <!-- Skeleton -->
      <div
        v-else-if="store.loading"
        class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6"
        data-test="clinical-loading"
        role="status"
        :aria-label="t('nutrition.clinical.loading')"
      >
        <div
          v-for="i in 6"
          :key="i"
          class="bg-surface-container-lowest rounded-md shadow-sm p-6 space-y-3"
        >
          <div class="h-12 w-12 rounded-full bg-surface-container-highest animate-pulse"></div>
          <div class="h-5 w-40 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-4 w-28 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-9 w-full bg-surface-container-highest animate-pulse rounded"></div>
        </div>
      </div>

      <!-- Lista -->
      <template v-else>
        <p
          v-if="store.filteredRows.length === 0"
          class="body-md text-on-surface-variant bg-surface-container-lowest rounded-md shadow-sm p-8 text-center"
          data-test="clinical-empty"
        >
          {{ t("nutrition.clinical.empty") }}
        </p>

        <div
          v-else
          class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6"
          data-test="clinical-list"
        >
          <article
            v-for="row in store.filteredRows"
            :key="row.resident.id"
            class="bg-surface-container-lowest rounded-md shadow-sm p-5 flex flex-col gap-3"
            data-test="resident-row"
          >
            <div class="flex items-center gap-3">
              <img
                v-if="row.resident.photo_url"
                :src="row.resident.photo_url"
                :alt="row.resident.name"
                class="w-12 h-12 rounded-full object-cover flex-shrink-0"
              />
              <span
                v-else
                class="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center title-sm flex-shrink-0"
                aria-hidden="true"
                >{{ initials(row.resident.name) }}</span
              >
              <div class="min-w-0">
                <h3 class="title-sm text-on-surface truncate">
                  {{ row.resident.name }}
                </h3>
                <p
                  v-if="row.resident.room"
                  class="body-sm text-on-surface-variant"
                >
                  {{ t("nutrition.clinical.room", { room: row.resident.room }) }}
                </p>
              </div>
              <span
                class="ml-auto label-sm whitespace-nowrap"
                :class="
                  row.prescription ? 'badge-success' : 'badge-warning'
                "
                data-test="row-status"
              >
                {{
                  row.prescription
                    ? t("nutrition.clinical.status.active")
                    : t("nutrition.clinical.status.pending")
                }}
              </span>
            </div>

            <dl class="space-y-1.5 body-sm">
              <div class="flex justify-between gap-3">
                <dt class="text-on-surface-variant">
                  {{ t("nutrition.clinical.filters.dietType") }}
                </dt>
                <dd class="text-on-surface font-medium text-right" data-test="row-diet">
                  {{
                    row.prescription
                      ? t(`nutrition.clinical.dietTypes.${row.prescription.diet_type}`)
                      : t("nutrition.clinical.noActivePrescription")
                  }}
                </dd>
              </div>
              <div class="flex justify-between gap-3">
                <dt class="text-on-surface-variant">
                  {{ t("nutrition.clinical.wizard.fields.thickeningLevel") }}
                </dt>
                <dd class="text-on-surface font-medium text-right" data-test="row-thickening">
                  {{
                    row.prescription
                      ? t(
                          `nutrition.clinical.thickeningLevels.${row.prescription.thickening_level}`,
                        )
                      : "—"
                  }}
                </dd>
              </div>
            </dl>

            <div class="mt-auto grid gap-2">
              <RouterLink
                :to="{ name: NUTRITION_ROUTES.prescriptionView, params: { residentId: row.resident.id } }"
                class="btn-secondary w-full"
                data-test="row-view-prescription"
              >
                {{ t("nutrition.clinical.row.viewPrescription") }}
              </RouterLink>
              <button
                type="button"
                class="btn-primary w-full"
                data-test="row-prescribe"
                @click="prescribe(row.resident)"
              >
                <span class="material-symbols-outlined text-lg">note_add</span>
                {{ t("nutrition.clinical.row.prescribe") }}
              </button>
            </div>
          </article>
        </div>

        <!-- Paginação -->
        <div
          v-if="store.lastPage > 1"
          class="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3"
          data-test="clinical-pagination"
        >
          <p class="body-sm text-on-surface-variant">
            {{
              t("nutrition.clinical.pagination", {
                page: store.currentPage,
                lastPage: store.lastPage,
                total: store.total,
              })
            }}
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              class="btn-secondary"
              data-test="page-prev"
              :disabled="store.currentPage <= 1"
              @click="store.load(store.currentPage - 1)"
            >
              {{ t("nutrition.clinical.previousPage") }}
            </button>
            <button
              type="button"
              class="btn-secondary"
              data-test="page-next"
              :disabled="store.currentPage >= store.lastPage"
              @click="store.load(store.currentPage + 1)"
            >
              {{ t("nutrition.clinical.nextPage") }}
            </button>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
