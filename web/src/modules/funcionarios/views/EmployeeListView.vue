<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useTranslator } from "@/i18n";
import { useEmployeeStore } from "@/modules/funcionarios";
import { useAuthStore } from "@/shared/stores/auth";
import FacilitySelect from "@/modules/facilities/components/FacilitySelect.vue";
import {
  employeeInitials,
  employeePositionBadgeClass,
  employeeStatusBadgeClass,
  employeeStatusDotClass,
  employeeStatusLabelKey,
} from "@/modules/funcionarios/domain";

const store = useEmployeeStore();
const { isAdmin } = usePermission();
const { t, te } = useTranslator();

const PAGE_SIZE = 8;

// Status da API — os valores seguem em inglês; só o rótulo vem do catálogo.
const EMPLOYEE_STATUSES = ["active", "inactive"] as const;

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = employeeStatusLabelKey(status);
  return te(key) ? t(key) : status;
}

const authStore = useAuthStore();

// The starting facility is set before the watcher exists, so only a choice
// made by the admin triggers a reload, even when it starts from null.
if (isAdmin.value) store.facilityId ??= authStore.user?.facility_id ?? null;

onMounted(() => {
  if (isAdmin.value) store.loadAll();
});

watch(() => store.facilityId, () => store.loadAll());

/* ---------- Search (client-side, debounced) ---------- */
const searchInput = ref("");
const search = ref("");

let debounceTimer: ReturnType<typeof setTimeout> | undefined;
watch(searchInput, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    search.value = value;
    page.value = 1;
  }, 300);
});

/* ---------- Filters (client-side) ---------- */
const showFilters = ref(false);
const filters = reactive<{ status: string; position: string }>({ status: "", position: "" });

const positionOptions = computed(() => {
  const names = new Set<string>();
  for (const emp of store.employees) {
    if (emp.position?.name) names.add(emp.position.name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
});

watch(filters, () => {
  page.value = 1;
}, { deep: true });

function clearFilters() {
  filters.status = "";
  filters.position = "";
  searchInput.value = "";
  search.value = "";
  page.value = 1;
}

const hasActiveFilters = computed(
  () => !!search.value.trim() || !!filters.status || !!filters.position,
);

/* ---------- Derived list + pagination ---------- */
const page = ref(1);

const filtered = computed(() => {
  let list = store.employees;
  const query = search.value.trim().toLowerCase();
  if (query) {
    list = list.filter(
      (e) =>
        e.name.toLowerCase().includes(query) ||
        e.email.toLowerCase().includes(query),
    );
  }
  if (filters.status) {
    list = list.filter((e) => e.status === filters.status);
  }
  if (filters.position) {
    list = list.filter((e) => e.position?.name === filters.position);
  }
  return [...list].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
});

const total = computed(() => filtered.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));

watch(totalPages, (value) => {
  if (page.value > value) page.value = value;
});

const paged = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;
  return filtered.value.slice(start, start + PAGE_SIZE);
});

const rangeStart = computed(() => (total.value === 0 ? 0 : (page.value - 1) * PAGE_SIZE + 1));
const rangeEnd = computed(() => Math.min(page.value * PAGE_SIZE, total.value));
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">

    <!-- Access denied for non-admin -->
    <div v-if="!isAdmin" class="flex flex-col items-center justify-center py-24 text-center">
      <span class="material-symbols-outlined text-6xl text-outline mb-4">lock</span>
      <h1 class="headline-md text-on-surface">
        {{ t("employees.access.noPermissionTitle") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-2">
        {{ t("employees.access.noPermissionMessage") }}
      </p>
    </div>

    <template v-else>
    <header class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div>
        <h1 class="headline-md text-on-surface">{{ t("employees.list.title") }}</h1>
        <p class="body-md text-on-surface-variant mt-1">
          {{ t("employees.list.subtitle") }}
        </p>
      </div>
      <RouterLink
        :to="{ name: 'funcionarios-new' }"
        class="btn-primary inline-flex items-center gap-2"
        data-test="new-employee"
      >
        <span class="material-symbols-outlined">add</span>
        {{ t("employees.list.new") }}
      </RouterLink>
    </header>

    <FacilitySelect id="facility-filter" v-model="store.facilityId" class="mt-6 sm:max-w-xs" />

    <!-- Toolbar -->
    <div class="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="relative flex-1">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          >search</span
        >
        <input
          v-model="searchInput"
          type="search"
          data-test="search-input"
          :aria-label="t('employees.list.searchAriaLabel')"
          :placeholder="t('employees.list.searchPlaceholder')"
          class="field pl-10"
        />
      </div>
      <button class="btn-secondary" data-test="filter-btn" @click="showFilters = !showFilters">
        <span class="material-symbols-outlined">filter_list</span>
        {{ t("employees.list.filters") }}
      </button>
    </div>

    <!-- Filter panel -->
    <div
      v-if="showFilters"
      class="mt-3 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 flex flex-wrap gap-4 items-end"
    >
      <div>
        <label class="field-label" for="filter-position">
          {{ t("employees.list.filter.position") }}
        </label>
        <select id="filter-position" v-model="filters.position" class="field" data-test="filter-position">
          <option value="">{{ t("employees.list.filter.all") }}</option>
          <option v-for="name in positionOptions" :key="name" :value="name">{{ name }}</option>
        </select>
      </div>
      <div>
        <label class="field-label" for="filter-status">
          {{ t("employees.list.filter.status") }}
        </label>
        <select id="filter-status" v-model="filters.status" class="field" data-test="filter-status">
          <option value="">{{ t("employees.list.filter.all") }}</option>
          <option v-for="status in EMPLOYEE_STATUSES" :key="status" :value="status">
            {{ statusLabel(status) }}
          </option>
        </select>
      </div>
      <button class="btn-tertiary" data-test="clear-filters" @click="clearFilters">
        {{ t("employees.list.clearFilters") }}
      </button>
    </div>

    <!-- Error state -->
    <div
      v-if="store.error"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
    >
      <span class="material-symbols-outlined text-error text-4xl">error</span>
      <p class="mt-2 body-md text-on-surface-variant">
        {{ t("employees.list.error") }}
      </p>
      <button class="btn-primary mx-auto mt-4" data-test="retry" @click="store.loadAll()">
        {{ t("employees.list.retry") }}
      </button>
    </div>

    <!-- Loading state -->
    <div
      v-else-if="store.loading"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-hidden"
    >
      <div class="divide-y divide-outline-variant/40">
        <div v-for="n in 6" :key="n" class="flex items-center gap-4 px-4 py-4">
          <div class="w-10 h-10 rounded-full bg-surface-container-high animate-pulse"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 w-40 bg-surface-container-high animate-pulse rounded"></div>
            <div class="h-3 w-56 bg-surface-container-high animate-pulse rounded"></div>
          </div>
          <div class="h-6 w-20 bg-surface-container-high animate-pulse rounded-full"></div>
          <div class="h-6 w-16 bg-surface-container-high animate-pulse rounded-full"></div>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-else-if="paged.length === 0"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
    >
      <span class="material-symbols-outlined text-on-surface-variant text-4xl">group_off</span>
      <p class="mt-2 body-md text-on-surface-variant">{{ t("employees.list.empty") }}</p>
      <button
        v-if="hasActiveFilters"
        class="btn-secondary mx-auto mt-4"
        data-test="clear-filters-empty"
        @click="clearFilters"
      >
        {{ t("employees.list.clearFilters") }}
      </button>
    </div>

    <!-- Table (Desktop >= 768px) and Cards (Mobile < 768px) -->
    <div
      v-else-if="paged.length > 0"
      class="mt-6"
    >
      <!-- Mobile Cards List (< 768px) -->
      <div
        class="space-y-3 md:hidden"
        data-test="employee-cards"
      >
        <div
          v-for="emp in paged"
          :key="emp.id"
          data-test="employee-card"
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 space-y-3"
        >
          <!-- Header: Photo, Name, Actions -->
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <img
                v-if="emp.photo_url"
                :src="emp.photo_url"
                :alt="emp.name"
                class="w-10 h-10 rounded-full object-cover flex-shrink-0"
              />
              <div
                v-else
                class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold flex-shrink-0"
                aria-hidden="true"
              >
                {{ employeeInitials(emp.name) }}
              </div>
              <div class="min-w-0">
                <p class="body-md font-bold text-on-surface truncate">{{ emp.name }}</p>
                <p class="body-sm text-on-surface-variant truncate">{{ emp.email }}</p>
              </div>
            </div>
            <!-- Actions -->
            <div class="flex items-center gap-1 flex-shrink-0">
              <RouterLink
                :to="{ name: 'funcionarios-detail', params: { id: emp.id } }"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                :aria-label="`Detalhes de ${emp.name}`"
                :data-test="`detail-employee-card-${emp.id}`"
              >
                <span class="material-symbols-outlined text-lg">visibility</span>
              </RouterLink>
              <RouterLink
                :to="{ name: 'funcionarios-edit', params: { id: emp.id } }"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                :aria-label="`Editar ${emp.name}`"
                :data-test="`edit-employee-card-${emp.id}`"
              >
                <span class="material-symbols-outlined text-lg">edit</span>
              </RouterLink>
            </div>
          </div>

          <!-- Footer details -->
          <div class="pt-2 border-t border-outline-variant/30 flex items-center justify-between text-xs gap-2">
            <span v-if="emp.position" :class="employeePositionBadgeClass(emp.position.name)">
              {{ emp.position.name }}
            </span>
            <span v-else class="text-on-surface-variant">—</span>

            <span :class="employeeStatusBadgeClass(emp.status)">
              <span
                class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                :class="employeeStatusDotClass(emp.status)"
              ></span>
              {{ statusLabel(emp.status) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Desktop Table (>= 768px) -->
      <div class="hidden md:block bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-x-auto">
        <table data-test="employee-table" class="w-full text-left border-collapse">
          <thead>
            <tr class="text-on-surface-variant body-sm uppercase">
              <th class="px-4 py-3 font-semibold">
                {{ t("employees.list.table.name") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("employees.list.table.email") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("employees.list.table.position") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("employees.list.table.status") }}
              </th>
              <th class="px-4 py-3 font-semibold text-right">
                {{ t("employees.list.table.actions") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="emp in paged"
              :key="emp.id"
              data-test="employee-row"
              class="border-t border-outline-variant/40"
            >
              <td class="px-4 py-4">
                <div class="flex items-center gap-3">
                  <img
                    v-if="emp.photo_url"
                    :src="emp.photo_url"
                    :alt="emp.name"
                    class="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  />
                  <div
                    v-else
                    class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold flex-shrink-0"
                    aria-hidden="true"
                  >
                    {{ employeeInitials(emp.name) }}
                  </div>
                  <span class="body-md text-on-surface truncate">{{ emp.name }}</span>
                </div>
              </td>
              <td class="px-4 py-4 body-md text-on-surface-variant max-w-[16rem] truncate">
                {{ emp.email }}
              </td>
              <td class="px-4 py-4 body-md">
                <span v-if="emp.position" :class="employeePositionBadgeClass(emp.position.name)">
                  {{ emp.position.name }}
                </span>
                <span v-else class="text-on-surface-variant">—</span>
              </td>
              <td class="px-4 py-4 body-md">
                <span :class="employeeStatusBadgeClass(emp.status)">
                  <span
                    class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                    :class="employeeStatusDotClass(emp.status)"
                  ></span>
                  {{ statusLabel(emp.status) }}
                </span>
              </td>
              <td class="px-4 py-4 text-right whitespace-nowrap">
                <RouterLink
                  :to="{ name: 'funcionarios-detail', params: { id: emp.id } }"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t('employees.list.aria.details', { name: emp.name })"
                  :data-test="`detail-employee-${emp.id}`"
                >
                  <span class="material-symbols-outlined">visibility</span>
                </RouterLink>
                <RouterLink
                  :to="{ name: 'funcionarios-edit', params: { id: emp.id } }"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t('employees.list.aria.edit', { name: emp.name })"
                  :data-test="`edit-employee-${emp.id}`"
                >
                  <span class="material-symbols-outlined">edit</span>
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pagination -->
    <div
      v-if="!store.loading && !store.error && paged.length > 0"
      class="mt-4 flex items-center justify-between"
    >
      <p data-test="pagination-info" class="body-sm text-on-surface-variant">
        {{
          t("employees.list.pagination.summary", {
            start: rangeStart,
            end: rangeEnd,
            total,
          })
        }}
      </p>
      <div class="flex gap-2">
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="prev-page"
          :aria-label="t('employees.list.pagination.previousAriaLabel')"
          :disabled="page <= 1"
          @click="page--"
        >
          <span class="material-symbols-outlined">chevron_left</span>
        </button>
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="next-page"
          :aria-label="t('employees.list.pagination.nextAriaLabel')"
          :disabled="page >= totalPages"
          @click="page++"
        >
          <span class="material-symbols-outlined">chevron_right</span>
        </button>
      </div>
    </div>

    </template>
  </section>
</template>