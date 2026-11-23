<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRoute, useRouter } from "vue-router";
import { useResidentsStore } from "../store";
import { usePermission } from "@/shared/composables/usePermission";
import ResidentCard from "../components/ResidentCard.vue";
import ResidentEmptyState from "../components/ResidentEmptyState.vue";
import { useTranslator } from "@/i18n";

const router = useRouter();
const route = useRoute();
const { t } = useTranslator();
const { hasRole } = usePermission();
const store = useResidentsStore();
const { residents, pagination, loading, error } = storeToRefs(store);

const searchTerm = ref("");
const statusFilter = ref("");
const careStatusFilter = ref("");
const initialBirthdayPeriod = route?.query?.birthday_period;
const birthdayPeriodFilter = ref<"" | "today" | "week" | "month">(
  initialBirthdayPeriod === "today" || initialBirthdayPeriod === "week" || initialBirthdayPeriod === "month"
    ? initialBirthdayPeriod : "",
);
const showFilters = ref(birthdayPeriodFilter.value !== "");
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const searchPending = ref(false);

const hasTopbarTarget = ref(false);
const hasTopbarMobileTarget = ref(false);
const checkTopbarTargets = () => {
  hasTopbarTarget.value = !!document.getElementById("topbar-search-target");
  hasTopbarMobileTarget.value = !!document.getElementById("topbar-search-target-mobile");
};

const canAddResident = computed(() => hasRole(["admin", "nurse"]));

// Ordem original dos <option> de filtro, preservada. O rótulo de cada um vem de
// `residents.status.<valor>` / `residents.careStatus.<valor>` — mesma chave do
// badge, então os dois nunca divergem.
const statusFilterOptions = [
  "active",
  "pre_admission",
  "leave",
  "hospitalized",
  "discharged",
  "transferred",
  "deceased",
];
const careStatusFilterOptions = ["stable", "under_observation", "special_care"];

// Calcula a quantidade de filtros ativos para exibir na badge
const activeFiltersCount = computed(() => {
  let count = 0;
  if (statusFilter.value) count++;
  if (careStatusFilter.value) count++;
  if (birthdayPeriodFilter.value) count++;
  return count;
});

const hasActiveSearch = computed(() => Boolean(searchTerm.value) || activeFiltersCount.value > 0);

const clearFilters = () => {
  statusFilter.value = "";
  careStatusFilter.value = "";
  birthdayPeriodFilter.value = "";
};

const clearSearchAndFilters = () => {
  searchTerm.value = "";
  clearFilters();
};

const applyFilters = (page = 1) => {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  searchPending.value = false;
  store.loadAll(page, searchTerm.value || undefined, {
    status: statusFilter.value || undefined,
    care_status: careStatusFilter.value || undefined,
    birthday_period: birthdayPeriodFilter.value || undefined,
  });
};

onMounted(() => {
  checkTopbarTargets();
  applyFilters();
});

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch(searchTerm, () => {
  searchPending.value = true;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => applyFilters(), 400);
});

watch(() => route?.query?.birthday_period, (period) => {
  birthdayPeriodFilter.value = period === "today" || period === "week" || period === "month" ? period : "";
  if (birthdayPeriodFilter.value) showFilters.value = true;
});

watch(birthdayPeriodFilter, (period) => {
  if (!router || !route || (route.query.birthday_period ?? "") === period) return;
  const query = { ...route.query };
  if (period) query.birthday_period = period;
  else delete query.birthday_period;
  void router.replace({ query });
});

watch([statusFilter, careStatusFilter, birthdayPeriodFilter], () => {
  applyFilters();
});
</script>

<template>
  <!-- Teleport para Desktop -->
  <Teleport :disabled="!hasTopbarTarget" to="#topbar-search-target">
    <div class="relative group w-full">
      <span
        class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors pointer-events-none"
      >
        search
      </span>
      <input
        v-model="searchTerm"
        type="text"
        :placeholder="t('residents.list.searchPlaceholder')"
        class="w-full bg-surface-container-low border border-outline-variant/50 rounded-full py-2 pl-10 pr-10 body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all shadow-sm"
        data-test="search-input-desktop"
      />
      <button
        v-if="searchTerm"
        type="button"
        class="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
        @click="searchTerm = ''"
      >
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    </div>
  </Teleport>

  <!-- Teleport para Mobile -->
  <Teleport :disabled="!hasTopbarMobileTarget" to="#topbar-search-target-mobile">
    <div class="relative group w-full">
      <span
        class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors pointer-events-none"
      >
        search
      </span>
      <input
        v-model="searchTerm"
        type="text"
        :placeholder="t('residents.list.searchPlaceholder')"
        class="w-full bg-surface-container-low border border-outline-variant/50 rounded-full py-2 pl-10 pr-10 body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all shadow-sm"
        data-test="search-input-mobile"
        autofocus
      />
      <button
        v-if="searchTerm"
        type="button"
        class="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
        @click="searchTerm = ''"
      >
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    </div>
  </Teleport>

  <section class="p-4 md:p-8">
    <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="headline-lg text-on-surface tracking-tight">{{ t("residents.list.title") }}</h1>
        <p class="body-md text-on-surface-variant mt-1">
          {{ t("residents.list.subtitle") }}
        </p>
      </div>

      <div class="flex items-center gap-3 w-full sm:w-auto">
        <!-- Botão para Alternar a Exibição dos Filtros -->
        <button
          type="button"
          class="flex items-center gap-2 px-4 h-12 rounded-lg border border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label label-md transition-colors relative"
          :class="{ 'border-primary text-primary font-bold': activeFiltersCount > 0 }"
          @click="showFilters = !showFilters"
        >
          <span class="material-symbols-outlined">filter_list</span>
          <span>{{ t("residents.list.filters") }}</span>

          <!-- Badge com a contagem de filtros ativos -->
          <span
            v-if="activeFiltersCount > 0"
            class="ml-1 bg-primary text-on-primary rounded-full w-5 h-5 text-xs flex items-center justify-center font-bold"
          >
            {{ activeFiltersCount }}
          </span>
        </button>

        <router-link
          v-if="canAddResident"
          to="/residentes/novo"
          class="btn-primary justify-center h-12 whitespace-nowrap flex-1 sm:flex-none"
          data-test="btn-new-resident"
        >
          <span class="material-symbols-outlined">add</span>
          {{ t("residents.list.addResident") }}
        </router-link>
      </div>
    </header>

    <!-- Painel de Filtros Ocultável (Transição Suave) -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform -translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform -translate-y-2 opacity-0"
    >
      <div
        v-if="showFilters"
        class="bg-surface-container-lowest rounded-xl p-4 sm:p-5 border border-outline-variant/20 shadow-sm mb-6"
        data-test="filter-bar"
      >
        <div class="flex justify-between items-center mb-4 pb-2 border-b border-outline-variant/20">
          <span class="font-label label-md font-semibold text-on-surface">{{ t("residents.list.filterBy") }}</span>

          <!-- Botão para Limpar Filtros -->
          <button
            v-if="activeFiltersCount > 0"
            type="button"
            class="body-sm text-primary hover:underline font-semibold"
            @click="clearFilters"
          >
            {{ t("residents.list.clearFilters") }}
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div class="form-group">
            <label class="field-label" for="filter-birthday">{{ t("residents.list.filtersBy.birthdayLabel") }}</label>
            <select id="filter-birthday" v-model="birthdayPeriodFilter" class="field appearance-none" data-test="filter-birthday">
              <option value="">{{ t("residents.list.filtersBy.allBirthdays") }}</option>
              <option value="today">{{ t("residents.list.filtersBy.birthdayToday") }}</option>
              <option value="week">{{ t("residents.list.filtersBy.birthdayWeek") }}</option>
              <option value="month">{{ t("residents.list.filtersBy.birthdayMonth") }}</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label" for="filter-status">{{ t("residents.list.filtersBy.statusLabel") }}</label>
            <select
              id="filter-status"
              v-model="statusFilter"
              class="field appearance-none"
              data-test="filter-status"
            >
              <option value="">{{ t("residents.list.filtersBy.allStatuses") }}</option>
              <option
                v-for="option in statusFilterOptions"
                :key="option"
                :value="option"
              >
                {{ t(`residents.status.${option}`) }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label" for="filter-care-status">{{ t("residents.list.filtersBy.careStatusLabel") }}</label>
            <select
              id="filter-care-status"
              v-model="careStatusFilter"
              class="field appearance-none"
              data-test="filter-care-status"
            >
              <option value="">{{ t("residents.list.filtersBy.allCareStatuses") }}</option>
              <option
                v-for="option in careStatusFilterOptions"
                :key="option"
                :value="option"
              >
                {{ t(`residents.careStatus.${option}`) }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Estados da Lista (Loading, Error, Empty, Cards) -->
    <div
      v-if="loading && residents.length === 0"
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      aria-busy="true"
    >
      <div
        v-for="i in 8"
        :key="i"
        class="bg-surface-container-lowest rounded-xl border-t-8 border-outline/10 p-5 shadow-sm animate-pulse"
      >
        <div class="flex justify-between items-start mb-4">
          <div class="w-16 h-16 rounded-full bg-surface-container-high" />
          <div class="h-6 w-16 bg-surface-container-high rounded-full" />
        </div>
        <div class="h-5 bg-surface-container-high rounded w-2/3 mb-3" />
        <div class="space-y-2">
          <div class="h-3 bg-surface-container-high rounded w-1/2" />
          <div class="h-3 bg-surface-container-high rounded w-1/3" />
        </div>
      </div>
    </div>

    <div
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      {{ error }}
    </div>

    <ResidentEmptyState
      v-else-if="!loading && residents.length === 0"
      :filtered="hasActiveSearch"
      @clear="clearSearchAndFilters"
      @add="router.push({ name: 'resident-new' })"
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      <ResidentCard v-for="resident in residents" :key="resident.id" :resident="resident" />
    </div>

    <nav
      v-if="!error && pagination.last_page > 1"
      class="flex flex-wrap items-center justify-center gap-4 mt-8 body-sm text-on-surface-variant"
      :aria-label="t('residents.list.paginationNavigation')"
      data-test="pagination"
    >
      <button type="button" class="btn-secondary" :disabled="loading || searchPending || pagination.page <= 1" data-test="previous-page" @click="applyFilters(pagination.page - 1)">
        {{ t("residents.list.previousPage") }}
      </button>
      <span aria-live="polite">{{ t("residents.list.pagination", { page: pagination.page, total: pagination.last_page }) }}</span>
      <button type="button" class="btn-secondary" :disabled="loading || searchPending || pagination.page >= pagination.last_page" data-test="next-page" @click="applyFilters(pagination.page + 1)">
        {{ t("residents.list.nextPage") }}
      </button>
    </nav>
  </section>
</template>
