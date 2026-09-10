<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { roleLabel, usePermission } from "@/shared/composables/usePermission";
import { useEmployeeStore } from "@/modules/funcionarios";

const store = useEmployeeStore();
const { isAdmin } = usePermission();

const PAGE_SIZE = 8;

onMounted(() => {
  if (isAdmin.value) {
    store.loadAll();
  }
});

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
const filters = reactive<{ status: string; role: string }>({ status: "", role: "" });

watch(filters, () => {
  page.value = 1;
}, { deep: true });

function clearFilters() {
  filters.status = "";
  filters.role = "";
  searchInput.value = "";
  search.value = "";
  page.value = 1;
}

const hasActiveFilters = computed(
  () => !!search.value.trim() || !!filters.status || !!filters.role,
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
  if (filters.role) {
    list = list.filter((e) => e.role === filters.role);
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

/* ---------- Helpers ---------- */
function initials(name: string | undefined): string {
  const safe = (name ?? "").trim();
  return (
    safe
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("") || "?"
  );
}

function roleBadgeClass(role: string): string {
  switch (role) {
    case "nurse":
      return "badge badge-success";
    case "caregiver":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Ativo";
    case "inactive":
      return "Inativo";
    case "on_leave":
      return "Afastado";
    default:
      return status;
  }
}

function statusDotClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-primary";
    case "on_leave":
      return "bg-tertiary";
    default:
      return "bg-outline";
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "badge badge-success";
    case "on_leave":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">

    <!-- Access denied for non-admin -->
    <div v-if="!isAdmin" class="flex flex-col items-center justify-center py-24 text-center">
      <span class="material-symbols-outlined text-6xl text-outline mb-4">lock</span>
      <h1 class="headline-md text-on-surface">Sem permissão</h1>
      <p class="body-md text-on-surface-variant mt-2">
        Você não tem acesso a esta página. Entre em contato com o administrador.
      </p>
    </div>

    <template v-else>
    <header class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div>
        <h1 class="headline-md text-on-surface">Funcionários</h1>
        <p class="body-md text-on-surface-variant mt-1">
          Gerencie a equipe da instituição.
        </p>
      </div>
      <RouterLink
        :to="{ name: 'funcionarios-new' }"
        class="btn-primary inline-flex items-center gap-2"
        data-test="new-employee"
      >
        <span class="material-symbols-outlined">add</span> Novo Funcionário
      </RouterLink>
    </header>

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
          aria-label="Buscar por nome ou email"
          placeholder="Buscar por nome ou email..."
          class="field pl-10"
        />
      </div>
      <button class="btn-secondary" data-test="filter-btn" @click="showFilters = !showFilters">
        <span class="material-symbols-outlined">filter_list</span> Filtros
      </button>
    </div>

    <!-- Filter panel -->
    <div
      v-if="showFilters"
      class="mt-3 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 flex flex-wrap gap-4 items-end"
    >
      <div>
        <label class="field-label" for="filter-role">Cargo</label>
        <select id="filter-role" v-model="filters.role" class="field" data-test="filter-role">
          <option value="">Todos</option>
          <option value="nurse">{{ roleLabel("nurse") }}</option>
          <option value="caregiver">{{ roleLabel("caregiver") }}</option>
        </select>
      </div>
      <div>
        <label class="field-label" for="filter-status">Status</label>
        <select id="filter-status" v-model="filters.status" class="field" data-test="filter-status">
          <option value="">Todos</option>
          <option value="active">Ativo</option>
          <option value="inactive">Inativo</option>
          <option value="on_leave">Afastado</option>
        </select>
      </div>
      <button class="btn-tertiary" data-test="clear-filters" @click="clearFilters">
        Limpar filtros
      </button>
    </div>

    <!-- Error state -->
    <div
      v-if="store.error"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
    >
      <span class="material-symbols-outlined text-error text-4xl">error</span>
      <p class="mt-2 body-md text-on-surface-variant">
        Não foi possível carregar os funcionários.
      </p>
      <button class="btn-primary mx-auto mt-4" data-test="retry" @click="store.loadAll()">
        Tentar novamente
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
      <p class="mt-2 body-md text-on-surface-variant">Nenhum funcionário encontrado</p>
      <button
        v-if="hasActiveFilters"
        class="btn-secondary mx-auto mt-4"
        data-test="clear-filters-empty"
        @click="clearFilters"
      >
        Limpar filtros
      </button>
    </div>

    <!-- Table -->
    <div
      v-else
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-x-auto"
    >
      <table data-test="employee-table" class="w-full text-left border-collapse">
        <thead>
          <tr class="text-on-surface-variant body-sm uppercase">
            <th class="px-4 py-3 font-semibold">Nome</th>
            <th class="px-4 py-3 font-semibold">E-mail</th>
            <th class="px-4 py-3 font-semibold">Cargo</th>
            <th class="px-4 py-3 font-semibold">Status</th>
            <th class="px-4 py-3 font-semibold text-right">Ações</th>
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
                  {{ initials(emp.name) }}
                </div>
                <span class="body-md text-on-surface truncate">{{ emp.name }}</span>
              </div>
            </td>
            <td class="px-4 py-4 body-md text-on-surface-variant max-w-[16rem] truncate">
              {{ emp.email }}
            </td>
            <td class="px-4 py-4 body-md">
              <span :class="roleBadgeClass(emp.role)">
                {{ roleLabel(emp.role) }}
              </span>
            </td>
            <td class="px-4 py-4 body-md">
              <span :class="statusBadgeClass(emp.status)">
                <span
                  class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                  :class="statusDotClass(emp.status)"
                ></span>
                {{ statusLabel(emp.status) }}
              </span>
            </td>
            <td class="px-4 py-4 text-right whitespace-nowrap">
              <RouterLink
                :to="{ name: 'funcionarios-detail', params: { id: emp.id } }"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                :aria-label="`Detalhes de ${emp.name}`"
                :data-test="`detail-employee-${emp.id}`"
              >
                <span class="material-symbols-outlined">visibility</span>
              </RouterLink>
              <RouterLink
                :to="{ name: 'funcionarios-edit', params: { id: emp.id } }"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                :aria-label="`Editar ${emp.name}`"
                :data-test="`edit-employee-${emp.id}`"
              >
                <span class="material-symbols-outlined">edit</span>
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div
      v-if="!store.loading && !store.error && paged.length > 0"
      class="mt-4 flex items-center justify-between"
    >
      <p data-test="pagination-info" class="body-sm text-on-surface-variant">
        Mostrando {{ rangeStart }} a {{ rangeEnd }} de {{ total }} funcionários
      </p>
      <div class="flex gap-2">
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="prev-page"
          aria-label="Página anterior"
          :disabled="page <= 1"
          @click="page--"
        >
          <span class="material-symbols-outlined">chevron_left</span>
        </button>
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="next-page"
          aria-label="Próxima página"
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