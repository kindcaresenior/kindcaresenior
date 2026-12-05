<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/vue";
import { useClinicalNutritionStore, type ClinicalRow } from "../clinicalStore";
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

const MAX_VISIBLE_ALLERGIES = 2;
const filterChipClasses = [
  "inline-flex min-h-10 items-center gap-2 rounded-field border px-3 py-2",
  "bg-surface-container-low text-sm font-semibold text-on-surface-variant transition-colors",
  "border-outline-variant/60",
  "peer-enabled:hover:bg-surface-container",
  "peer-checked:border-primary",
  "peer-checked:bg-primary/10",
  "peer-checked:text-primary",
  "peer-focus-visible:outline-2",
  "peer-focus-visible:outline-offset-2",
  "peer-focus-visible:outline-primary",
  "peer-disabled:opacity-60",
];

function visibleAllergies(allergies: ClinicalRow["allergies"]) {
  return (allergies ?? []).slice(0, MAX_VISIBLE_ALLERGIES);
}

function extraAllergies(allergies: ClinicalRow["allergies"]): number {
  return (allergies?.length ?? 0) - MAX_VISIBLE_ALLERGIES;
}

// "Verificando alergias…" replaces the empty message while the allergy filter
// has nothing confirmed yet but batches are still on their way.
const checkingAllergies = computed(
  () => store.allergyFilter && store.allergiesChecking,
);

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

      <section
        aria-labelledby="clinical-filters-title"
        class="relative mb-6 rounded-lg border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-sm sm:p-5"
        data-test="clinical-filters"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/30 pb-3">
          <h2 id="clinical-filters-title" class="title-sm flex items-center gap-2 text-on-surface">
            <span
              class="material-symbols-outlined grid size-8 place-items-center rounded-field bg-primary/10 text-lg leading-none text-primary"
              aria-hidden="true"
            >filter_list</span>
            {{ t("nutrition.clinical.filters.sectionTitle") }}
          </h2>
          <button
            type="button"
            class="rounded-sm px-1 py-2 text-sm font-semibold text-on-surface-variant hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            data-test="clear-clinical-filters"
            @click="store.clearFilters()"
          >
            {{ t("nutrition.clinical.filters.clear") }}
          </button>
        </div>

        <div class="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(10rem,1fr)_minmax(9rem,1fr)_minmax(0,auto)]">
          <div class="min-w-0">
            <label class="field-label" for="filter-resident-search">
              {{ t("nutrition.clinical.filters.searchResident") }}
            </label>
            <div class="relative">
              <span class="material-symbols-outlined form-icon text-lg" aria-hidden="true">search</span>
              <input
                id="filter-resident-search"
                v-model="store.residentSearch"
                type="search"
                class="field form-field-icon min-h-10"
                :placeholder="t('nutrition.clinical.filters.searchPlaceholder')"
                data-test="filter-resident-search"
              />
            </div>
          </div>
          <div class="min-w-0">
            <label class="field-label" for="filter-diet">
              {{ t("nutrition.clinical.filters.dietType") }}
            </label>
            <select
              id="filter-diet"
              v-model="store.dietFilter"
              class="field form-field-select min-h-10"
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

          <div class="flex min-w-0 flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1">
            <label class="cursor-pointer">
              <input
                v-model="store.onlyActive"
                type="checkbox"
                class="peer sr-only"
                data-test="filter-only-active"
              />
              <span :class="filterChipClasses">
                <span class="size-2 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true"></span>
                {{ t("nutrition.clinical.filters.onlyActive") }}
              </span>
            </label>
            <label class="cursor-pointer">
              <input
                v-model="store.allergyFilter"
                type="checkbox"
                class="peer sr-only"
                data-test="filter-allergies"
              />
              <span :class="filterChipClasses">
                <span class="size-2 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true"></span>
                {{ t("nutrition.clinical.filters.allergies") }}
              </span>
            </label>
            <div class="inline-flex items-center gap-1">
              <label :class="store.attentionAvailable ? 'cursor-pointer' : 'cursor-not-allowed'">
                <input
                  v-model="store.attentionFilter"
                  type="checkbox"
                  class="peer sr-only"
                  :disabled="!store.attentionAvailable"
                  aria-describedby="filter-attention-hint"
                  data-test="filter-attention"
                />
                <span :class="filterChipClasses">
                  <span class="size-2 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true"></span>
                  {{ t("nutrition.clinical.filters.attention") }}
                </span>
              </label>

              <Popover class="xl:relative">
                <PopoverButton
                  class="grid size-8 place-items-center rounded-full text-on-surface-variant hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  :aria-label="t('nutrition.clinical.filters.attentionCriteria')"
                  data-test="filter-attention-info"
                >
                  <span class="material-symbols-outlined text-lg leading-none" aria-hidden="true">info</span>
                </PopoverButton>
                <PopoverPanel
                  :unmount="false"
                  class="absolute inset-x-4 top-full z-20 mt-2 rounded-field bg-inverse-surface p-3 text-sm text-inverse-on-surface shadow-md xl:inset-x-auto xl:right-0 xl:w-72"
                  data-test="filter-attention-details"
                >
                  <p class="mb-1 font-semibold">{{ t("nutrition.clinical.filters.attentionCriteria") }}</p>
                  <p id="filter-attention-hint" data-test="filter-attention-hint">
                    {{ t("nutrition.clinical.filters.attentionHint") }}
                  </p>
                </PopoverPanel>
              </Popover>
            </div>
          </div>
        </div>

        <p
          v-if="checkingAllergies"
          class="mt-3 body-sm text-on-surface-variant"
          data-test="allergies-checking"
          role="status"
        >
          {{ t("nutrition.clinical.allergies.checking") }}
        </p>
        <p
          v-if="store.alertsStatus === 'pending' && !store.loading && !store.error"
          class="mt-3 body-sm text-on-surface-variant"
          data-test="attention-loading"
          role="status"
        >
          {{ t("nutrition.clinical.filters.attentionLoading") }}
        </p>
        <p
          v-else-if="store.alertsStatus === 'failed'"
          class="mt-3 body-sm text-error"
          data-test="attention-error"
          role="alert"
        >
          {{ t("nutrition.clinical.filters.attentionError") }}
        </p>
      </section>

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
        <div
          v-if="store.unavailableAllergyCount > 0"
          class="mb-4 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
          data-test="clinical-allergies-warning"
          role="alert"
        >
          <span class="material-symbols-outlined text-[22px] flex-shrink-0">warning</span>
          <p class="body-md flex-1">
            {{
              t(
                "nutrition.clinical.allergies.warning",
                { count: store.unavailableAllergyCount },
                store.unavailableAllergyCount,
              )
            }}
          </p>
          <button
            type="button"
            class="btn-secondary self-start md:self-auto"
            :disabled="store.retryingAllergies"
            data-test="clinical-allergies-retry"
            @click="store.retryAllergies()"
          >
            <span class="material-symbols-outlined">refresh</span>
            {{ t("nutrition.clinical.retry") }}
          </button>
        </div>
        <p
          v-if="store.residentsTruncated"
          class="mb-4 rounded-md border border-outline-variant/40 bg-surface-container-low p-4 body-md text-on-surface"
          data-test="clinical-residents-truncated"
          role="status"
        >
          {{ t("nutrition.clinical.notices.residentsTruncated", { count: store.residents.length }) }}
        </p>

        <p
          v-if="store.filteredRows.length === 0 && checkingAllergies"
          class="body-md text-on-surface-variant bg-surface-container-lowest rounded-md shadow-sm p-8 text-center"
          data-test="clinical-checking"
          role="status"
        >
          {{ t("nutrition.clinical.allergies.checking") }}
        </p>
        <p
          v-else-if="store.filteredRows.length === 0"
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
            v-for="row in store.pagedRows"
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

            <div class="flex flex-wrap gap-1.5" data-test="row-tags">
              <span
                v-for="allergy in visibleAllergies(row.allergies)"
                :key="allergy.id"
                class="badge badge-danger label-sm"
                data-test="row-allergy"
              >
                {{ t("nutrition.clinical.allergies.tag", { name: allergy.name }) }}
              </span>
              <span
                v-if="row.allergies === null && row.allergiesPending"
                class="badge badge-muted label-sm"
                data-test="row-allergies-pending"
              >
                {{ t("nutrition.clinical.allergies.pending") }}
              </span>
              <span
                v-else-if="row.allergies === null"
                class="badge badge-warning label-sm"
                data-test="row-allergies-unavailable"
              >
                {{ t("nutrition.clinical.allergies.unavailable") }}
              </span>
              <span
                v-if="extraAllergies(row.allergies) > 0"
                class="badge badge-danger label-sm"
                data-test="row-allergies-more"
              >
                {{ t("nutrition.clinical.allergies.more", { total: extraAllergies(row.allergies) }) }}
              </span>
            </div>

            <div
              v-if="row.attention.length > 0"
              class="flex flex-wrap items-center gap-1.5"
              data-test="row-attention"
            >
              <span class="badge badge-warning label-sm">
                {{ t("nutrition.clinical.attention.badge") }}
              </span>
              <span
                v-for="reason in row.attention"
                :key="reason"
                class="badge badge-muted label-sm"
                :data-test="`row-attention-${reason}`"
              >
                {{ t(`nutrition.clinical.attention.${reason}`) }}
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
              @click="store.goToPage(store.currentPage - 1)"
            >
              {{ t("nutrition.clinical.previousPage") }}
            </button>
            <button
              type="button"
              class="btn-secondary"
              data-test="page-next"
              :disabled="store.currentPage >= store.lastPage"
              @click="store.goToPage(store.currentPage + 1)"
            >
              {{ t("nutrition.clinical.nextPage") }}
            </button>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
