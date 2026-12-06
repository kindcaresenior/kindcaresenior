<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized } from "@/shared/errors";
import { useLocale, useTranslator } from "@/i18n";
import { FEDERATIVE_UNITS } from "../constants";
import { formatCnpj } from "../cnpj";
import { useFacilitiesStore } from "../store";
import FacilityCloseDialog from "../components/FacilityCloseDialog.vue";
import type { Facility } from "../api";

const router = useRouter();
const store = useFacilitiesStore();
const { isAdmin } = usePermission();
const { t, te, n } = useLocale();
const translator = useTranslator();
const { push } = useToast();

/* ---------- Helpers ---------- */

/** "Ativa" ou "Em uso" vêm dos vínculos ativos: não há status gravado. */
function shownStatus(facility: Facility): "active" | "in_use" {
  return facility.in_use ? "in_use" : "active";
}

function statusBadge(facility: Facility): string {
  return shownStatus(facility) === "in_use" ? "badge badge-warning" : "badge badge-success";
}

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(facility: Facility): string {
  const status = shownStatus(facility);
  const key = `facilities.status.${status}`;
  return te(key) ? t(key) : status;
}

// Selo Matriz/Filial; sem `unit_type` não há selo (e nenhum texto inventado).
function typeLabel(facility: Facility): string | null {
  if (!facility.unit_type) return null;
  const key = `facilities.form.unitTypes.${facility.unit_type}`;
  return te(key) ? t(key) : facility.unit_type;
}

function unitIcon(facility: Facility): string {
  return facility.unit_type === "headquarters" ? "corporate_fare" : "domain";
}

/** Barra de ocupação da linha: acima de 100% a barra fica cheia, o texto não. */
function capacityWidth(facility: Facility): string {
  const capacity = facility.bed_capacity;
  if (!capacity) return "0%";
  const rate = (facility.occupied_beds ?? 0) / capacity;
  return `${Math.min(100, Math.max(0, Math.round(rate * 100)))}%`;
}

/* ---------- Filters (server side, debounced search) ---------- */

// Start from the filters kept by the store: coming back to the screen shows
// the term (and UF/status, which read from the store) that is really applied.
const searchInput = ref(store.filters.search);
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

watch(searchInput, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const search = value.trim();
    // Same term (e.g. after "clear filters"): no reload, no extra request.
    if (search === store.filters.search) return;
    void store.setFilters({ search });
  }, 300);
});

const stateFilter = computed({
  get: () => store.filters.state,
  set: (value: string) => void store.setFilters({ state: value }),
});

const statusFilter = computed({
  get: () => store.filters.status,
  set: (value: string) => void store.setFilters({ status: value }),
});

const hasActiveFilters = computed(
  () =>
    store.filters.search.trim() !== "" ||
    store.filters.state !== "" ||
    store.filters.status !== "",
);

function clearFilters() {
  searchInput.value = "";
  void store.clearFilters();
}

/* ---------- Summary ---------- */

const occupancyLabel = computed(() => {
  const rate = store.summary?.occupancy_rate;
  if (rate === null || rate === undefined) return null;
  return n(rate, { style: "percent", maximumFractionDigits: 1 });
});

/* ---------- Pagination ---------- */

/**
 * First, last, current and one neighbour on each side. The gaps become "…"
 * so a network with many pages does not render one button per page.
 */
const pageNumbers = computed<Array<number | "…">>(() => {
  const last = store.meta.last_page;
  const visible = new Set([1, last, store.page - 1, store.page, store.page + 1]);
  const pages = [...visible]
    .filter((value) => value >= 1 && value <= last)
    .sort((a, b) => a - b);

  const entries: Array<number | "…"> = [];
  let previous = 0;
  for (const value of pages) {
    if (value - previous > 1) entries.push("…");
    entries.push(value);
    previous = value;
  }
  return entries;
});

const shownRange = computed(() => {
  const total = store.meta.total;
  if (total === 0) return { start: 0, end: 0 };
  const start = (store.page - 1) * store.meta.per_page + 1;
  return { start, end: Math.min(start + store.items.length - 1, total) };
});

/* ---------- Row actions menu ---------- */

const openMenuId = ref<number | null>(null);
// The menu uses fixed positioning so the table's overflow containers do not
// clip it on the last rows. It opens upward when there is no room below.
const MENU_HEIGHT = 104;
const MENU_WIDTH = 160;
const menuStyle = ref<Record<string, string>>({});

function toggleMenu(id: number, event: MouseEvent) {
  if (openMenuId.value === id) {
    closeMenu();
    return;
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const left = `${Math.max(8, rect.right - MENU_WIDTH)}px`;
  menuStyle.value =
    window.innerHeight - rect.bottom < MENU_HEIGHT + 8
      ? { left, bottom: `${window.innerHeight - rect.top + 4}px` }
      : { left, top: `${rect.bottom + 4}px` };
  openMenuId.value = id;
}

function closeMenu() {
  openMenuId.value = null;
}

function onDocumentClick() {
  closeMenu();
}

/* ---------- Close ---------- */

const closing = ref<Facility | null>(null);
const closeDialog = ref<InstanceType<typeof FacilityCloseDialog> | null>(null);

function askClose(facility: Facility) {
  closing.value = facility;
}

/**
 * The dialog stays open on a refusal and shows why; success closes it. The
 * answer only touches the dialog if it still shows the same facility: the
 * admin may have dismissed it and opened another one meanwhile.
 */
async function confirmClose(facility: Facility) {
  const stillOpen = () => closing.value?.id === facility.id;
  try {
    await store.close(facility.id);
    if (stillOpen()) closing.value = null;
    push(t("facilities.messages.closed"), "success");
  } catch (e) {
    // With the dialog gone, the failure still has to be told.
    if (stillOpen()) closeDialog.value?.fail(e);
    else push(extractApiErrorLocalized(translator, e, "facilities.messages.closeFailed"), "error");
  }
}

function editFacility(id: number) {
  router.push(`/instituicoes/${id}/editar`);
}

/* ---------- Lifecycle ---------- */

onMounted(() => {
  document.addEventListener("click", onDocumentClick);
  // A fixed menu would drift away from its row: close it instead.
  window.addEventListener("scroll", closeMenu, true);
  window.addEventListener("resize", closeMenu);
  void store.loadAll();
  void store.loadSummary();
});

onUnmounted(() => {
  document.removeEventListener("click", onDocumentClick);
  window.removeEventListener("scroll", closeMenu, true);
  window.removeEventListener("resize", closeMenu);
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>

<template>
  <section class="facility-list w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">
    <!-- 1. Cabeçalho -->
    <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="headline-md text-on-surface">
          {{ t("facilities.list.title") }}
        </h1>
        <p class="body-md text-on-surface-variant mt-1">
          {{ t("facilities.list.subtitle") }}
        </p>
      </div>
      <button
        v-if="isAdmin"
        type="button"
        class="btn-primary w-full sm:w-auto"
        data-test="new-facility"
        @click="router.push('/instituicoes/nova')"
      >
        {{ t("facilities.list.new") }}
      </button>
    </div>

    <!-- 2. Resumo da rede -->
    <section
      v-if="store.summaryError"
      data-test="summary-error"
      class="mb-6 bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
    >
      <p class="body-md text-on-surface-variant">{{ store.summaryError }}</p>
      <button
        type="button"
        class="btn-secondary w-full sm:w-auto"
        data-test="retry-summary"
        @click="store.loadSummary()"
      >
        {{ t("facilities.list.retry") }}
      </button>
    </section>

    <section
      v-else-if="store.summary"
      data-test="summary-cards"
      class="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      <!-- Total de unidades -->
      <div class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {{ t("facilities.list.summary.totalLabel") }}
          </p>
          <p class="text-2xl font-black text-on-surface mt-1" data-test="summary-total">
            {{ n(store.summary.total) }}
          </p>
          <p class="text-xs text-on-surface-variant mt-0.5">
            {{ t("facilities.list.summary.totalInUse", { count: n(store.summary.in_use) }) }}
          </p>
          <p class="text-xs text-on-surface-variant mt-0.5">
            {{
              t("facilities.list.summary.totalTypes", {
                headquarters: n(store.summary.headquarters),
                branches: n(store.summary.branches),
              })
            }}
          </p>
        </div>
        <div class="w-12 h-12 rounded-[var(--radius-md)] bg-surface-container text-primary flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl">apartment</span>
        </div>
      </div>

      <!-- Capacidade de leitos -->
      <div class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {{ t("facilities.list.summary.capacityLabel") }}
          </p>
          <p class="text-2xl font-black text-on-surface mt-1" data-test="summary-capacity">
            {{ n(store.summary.bed_capacity) }}
          </p>
          <p class="text-xs text-on-surface-variant mt-0.5">
            {{ t("facilities.list.summary.capacityHint") }}
          </p>
        </div>
        <div class="w-12 h-12 rounded-[var(--radius-md)] bg-surface-container text-primary flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl">bed</span>
        </div>
      </div>

      <!-- Taxa de ocupação -->
      <div class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {{ t("facilities.list.summary.occupancyLabel") }}
          </p>
          <p class="text-2xl font-black text-on-surface mt-1" data-test="summary-occupancy">
            {{ occupancyLabel ?? "—" }}
          </p>
          <p class="text-xs text-primary font-medium mt-0.5">
            {{
              t("facilities.list.summary.occupancyHint", {
                count: n(store.summary.occupied_beds),
              })
            }}
          </p>
        </div>
        <div class="w-12 h-12 rounded-[var(--radius-md)] bg-surface-container text-tertiary flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl">pie_chart</span>
        </div>
      </div>

      <!-- Equipe alocada -->
      <div class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {{ t("facilities.list.summary.staffLabel") }}
          </p>
          <p class="text-2xl font-black text-on-surface mt-1" data-test="summary-staff">
            {{ n(store.summary.active_employees) }}
          </p>
          <p class="text-xs text-on-surface-variant mt-0.5">
            {{ t("facilities.list.summary.staffHint") }}
          </p>
        </div>
        <div class="w-12 h-12 rounded-[var(--radius-md)] bg-surface-container text-tertiary flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-2xl">badge</span>
        </div>
      </div>
    </section>

    <!-- 3. Filtros -->
    <section
      class="mb-6 bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3"
    >
      <div class="relative flex-1 md:max-w-md">
        <span class="form-icon material-symbols-outlined">search</span>
        <input
          id="facility-search"
          v-model="searchInput"
          type="search"
          class="field form-field-icon min-h-[44px]"
          data-test="search-input"
          maxlength="100"
          :placeholder="t('facilities.list.filters.searchPlaceholder')"
        />
      </div>
      <div class="flex items-center gap-2.5 overflow-x-auto">
        <select
          id="facility-filter-state"
          v-model="stateFilter"
          class="field form-field-select form-field-select-padding min-h-[44px] md:w-auto min-w-[140px]"
          data-test="filter-state"
          :aria-label="t('facilities.list.filters.allStates')"
        >
          <option value="">{{ t("facilities.list.filters.allStates") }}</option>
          <option v-for="uf in FEDERATIVE_UNITS" :key="uf" :value="uf">{{ uf }}</option>
        </select>
        <select
          id="facility-filter-status"
          v-model="statusFilter"
          class="field form-field-select form-field-select-padding min-h-[44px] md:w-auto min-w-[140px]"
          data-test="filter-status"
          :aria-label="t('facilities.list.filters.allStatuses')"
        >
          <option value="">{{ t("facilities.list.filters.allStatuses") }}</option>
          <option value="active">{{ t("facilities.list.filters.activeOnly") }}</option>
          <option value="in_use">{{ t("facilities.status.in_use") }}</option>
        </select>
      </div>
    </section>

    <!-- 4. Estados da listagem -->
    <p
      v-if="store.loading && store.items.length === 0"
      data-test="list-loading"
      class="body-md text-on-surface-variant py-12 text-center"
    >
      {{ t("facilities.list.loading") }}
    </p>

    <div
      v-else-if="store.error && store.items.length === 0"
      data-test="list-error"
      class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] py-12 px-6 text-center"
    >
      <p class="body-md text-on-surface-variant">{{ store.error }}</p>
      <button
        type="button"
        class="btn-secondary mt-4"
        data-test="retry-list"
        @click="store.loadAll()"
      >
        {{ t("facilities.list.retry") }}
      </button>
    </div>

    <div
      v-else-if="store.items.length === 0"
      data-test="empty-state"
      class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] py-12 px-6 text-center"
    >
      <p class="body-md text-on-surface-variant" data-test="empty-message">
        {{ hasActiveFilters ? t("facilities.list.emptyFiltered") : t("facilities.list.empty") }}
      </p>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="btn-secondary mt-4"
        data-test="clear-filters"
        @click="clearFilters"
      >
        {{ t("facilities.list.filters.clear") }}
      </button>
      <button
        v-else-if="isAdmin"
        type="button"
        class="btn-primary mt-4"
        data-test="new-facility-empty"
        @click="router.push('/instituicoes/nova')"
      >
        {{ t("facilities.list.new") }}
      </button>
    </div>

    <template v-else>
      <!-- Erro com linhas na tela (troca de filtro/página): avisa sem
           esconder as unidades já carregadas. -->
      <div
        v-if="store.error"
        data-test="list-error"
        class="mb-4 bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
      >
        <p class="body-md text-on-surface-variant">{{ store.error }}</p>
        <button
          type="button"
          class="btn-secondary w-full sm:w-auto"
          data-test="retry-list"
          @click="store.loadAll()"
        >
          {{ t("facilities.list.retry") }}
        </button>
      </div>

      <!-- Tabela (>= 768px) -->
      <div class="hidden md:block bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] overflow-hidden">
        <div class="h-1.5 w-full bg-primary"></div>
        <div class="overflow-x-auto">
          <table data-test="facility-table" class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-surface-container-low/70 text-xs font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant">
                <th class="px-6 py-4">{{ t("facilities.list.table.unit") }}</th>
                <th class="px-6 py-4">{{ t("facilities.list.table.city") }}</th>
                <th class="px-4 py-4 text-center">{{ t("facilities.list.table.state") }}</th>
                <th class="px-6 py-4">{{ t("facilities.list.table.capacity") }}</th>
                <th class="px-6 py-4">{{ t("facilities.list.table.status") }}</th>
                <th v-if="isAdmin" class="px-4 py-4 text-center w-20">{{ t("facilities.list.table.actions") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="facility in store.items"
                :key="facility.id"
                data-test="facility-row"
                class="border-t border-outline-variant/60 hover:bg-surface-container-low/60 transition-colors"
              >
                <!-- Unidade / Razão social -->
                <td class="px-6 py-4">
                  <div class="flex items-center gap-3.5">
                    <div class="w-10 h-10 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant/60 flex items-center justify-center text-on-surface-variant shrink-0">
                      <span class="material-symbols-outlined">{{ unitIcon(facility) }}</span>
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-bold text-on-surface leading-snug">{{ facility.name }}</span>
                        <span
                          v-if="typeLabel(facility)"
                          class="badge badge-muted uppercase tracking-wider shrink-0"
                          data-test="unit-type-badge"
                        >
                          {{ typeLabel(facility) }}
                        </span>
                      </div>
                      <p class="text-xs text-on-surface-variant mt-1 flex items-center gap-1.5 flex-wrap">
                        <span v-if="facility.cnpj">
                          {{ t("facilities.list.table.cnpj") }}: {{ formatCnpj(facility.cnpj) }}
                        </span>
                        <span v-if="facility.cnpj && facility.address" class="text-outline-variant">•</span>
                        <span v-if="facility.address">{{ facility.address }}</span>
                      </p>
                    </div>
                  </div>
                </td>

                <!-- Cidade / Bairro -->
                <td class="px-6 py-4">
                  <span class="body-md font-medium text-on-surface">{{ facility.city ?? "—" }}</span>
                  <p v-if="facility.neighborhood" class="text-xs text-on-surface-variant">
                    {{ facility.neighborhood }}
                  </p>
                </td>

                <!-- UF -->
                <td class="px-4 py-4 text-center">
                  <span
                    v-if="facility.state"
                    class="inline-block px-2.5 py-1 text-xs font-bold text-on-surface bg-surface-container rounded-[var(--radius-sm)]"
                  >
                    {{ facility.state }}
                  </span>
                  <span v-else class="text-on-surface-variant">—</span>
                </td>

                <!-- Capacidade -->
                <td class="px-6 py-4" data-test="row-capacity">
                  <div v-if="facility.bed_capacity != null" class="text-on-surface font-semibold">
                    {{ n(facility.occupied_beds ?? 0) }} / {{ n(facility.bed_capacity) }}
                    <span class="text-xs font-normal text-on-surface-variant">
                      {{ t("facilities.list.table.beds") }}
                    </span>
                  </div>
                  <div v-else class="text-on-surface-variant">
                    {{
                      t("facilities.list.table.occupiedOnly", {
                        count: n(facility.occupied_beds ?? 0),
                      })
                    }}
                  </div>
                  <div
                    v-if="facility.bed_capacity != null"
                    class="w-28 bg-surface-container h-1.5 rounded-full mt-1.5 overflow-hidden"
                  >
                    <div
                      class="bg-primary h-full rounded-full"
                      :style="{ width: capacityWidth(facility) }"
                    ></div>
                  </div>
                </td>

                <!-- Status -->
                <td class="px-6 py-4">
                  <span
                    data-test="row-status"
                    :class="statusBadge(facility)"
                  >
                    <span
                      v-if="shownStatus(facility) === 'active'"
                      class="w-1.5 h-1.5 rounded-full bg-primary mr-1.5"
                    ></span>
                    {{ statusLabel(facility) }}
                  </span>
                </td>

                <!-- Ações (somente admin) -->
                <td v-if="isAdmin" class="px-4 py-4 text-center w-20">
                  <div class="relative inline-block text-left">
                    <button
                      type="button"
                      class="w-11 h-11 rounded-[var(--radius-field)] hover:bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors mx-auto"
                      :title="t('facilities.list.actions.menu')"
                      :aria-label="t('facilities.list.actions.menuAria', { name: facility.name })"
                      :aria-expanded="openMenuId === facility.id"
                      :data-test="`row-menu-${facility.id}`"
                      @click.stop="toggleMenu(facility.id, $event)"
                    >
                      <span class="material-symbols-outlined">more_vert</span>
                    </button>
                    <div
                      v-if="openMenuId === facility.id"
                      role="menu"
                      :style="menuStyle"
                      class="fixed z-30 w-40 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-lowest shadow-[var(--shadow-soft)] py-1"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        class="w-full min-h-[44px] px-4 flex items-center gap-2 text-left text-sm text-on-surface hover:bg-surface-container-low transition-colors"
                        :data-test="`edit-facility-${facility.id}`"
                        @click="closeMenu(); editFacility(facility.id)"
                      >
                        <span class="material-symbols-outlined text-lg">edit</span>
                        {{ t("facilities.list.actions.edit") }}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        class="w-full min-h-[44px] px-4 flex items-center gap-2 text-left text-sm text-secondary hover:bg-surface-container-low transition-colors"
                        :data-test="`close-facility-${facility.id}`"
                        @click="closeMenu(); askClose(facility)"
                      >
                        <span class="material-symbols-outlined text-lg">lock</span>
                        {{ t("facilities.list.actions.close") }}
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Cards no celular (< 768px) -->
      <div class="md:hidden space-y-3" data-test="facility-cards">
        <div
          v-for="facility in store.items"
          :key="facility.id"
          data-test="facility-card"
          class="bg-surface-container-lowest rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] p-4 space-y-3"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <p class="body-md font-bold text-on-surface">{{ facility.name }}</p>
                <span
                  v-if="typeLabel(facility)"
                  class="badge badge-muted uppercase tracking-wider"
                  data-test="unit-type-badge"
                >
                  {{ typeLabel(facility) }}
                </span>
              </div>
              <p class="body-sm text-on-surface-variant mt-0.5">
                {{ [facility.city, facility.state].filter(Boolean).join(", ") || "—" }}
              </p>
            </div>
            <span
              data-test="row-status"
              :class="statusBadge(facility)"
            >
              {{ statusLabel(facility) }}
            </span>
          </div>

          <p class="body-sm text-on-surface-variant" data-test="row-capacity">
            <template v-if="facility.bed_capacity != null">
              {{ n(facility.occupied_beds ?? 0) }} / {{ n(facility.bed_capacity) }}
              {{ t("facilities.list.table.beds") }}
            </template>
            <template v-else>
              {{
                t("facilities.list.table.occupiedOnly", {
                  count: n(facility.occupied_beds ?? 0),
                })
              }}
            </template>
          </p>

          <div
            v-if="isAdmin"
            class="pt-3 border-t border-outline-variant/40 flex flex-col sm:flex-row items-stretch sm:items-center sm:justify-end gap-2"
          >
            <button
              type="button"
              class="btn-secondary min-h-[44px]"
              :aria-label="t('facilities.list.actions.editAria', { name: facility.name })"
              :data-test="`edit-facility-card-${facility.id}`"
              @click="editFacility(facility.id)"
            >
              {{ t("facilities.list.actions.edit") }}
            </button>
            <button
              type="button"
              class="btn-tertiary min-h-[44px]"
              :aria-label="t('facilities.list.actions.closeAria', { name: facility.name })"
              :data-test="`close-facility-card-${facility.id}`"
              @click="askClose(facility)"
            >
              {{ t("facilities.list.actions.close") }}
            </button>
          </div>
        </div>
      </div>

      <!-- 6. Paginação -->
      <div
        v-if="store.meta.total > 0"
        class="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4"
        data-test="pagination"
      >
        <p data-test="pagination-info" class="body-sm text-on-surface-variant">
          {{
            t("facilities.list.pagination.summary", {
              start: n(shownRange.start),
              end: n(shownRange.end),
              total: n(store.meta.total),
            })
          }}
        </p>
        <div
          v-if="store.meta.last_page > 1"
          class="flex items-center gap-1 flex-wrap justify-center"
          data-test="pagination-pages"
        >
          <button
            type="button"
            class="w-11 h-11 rounded-[var(--radius-field)] border border-outline-variant text-on-surface-variant hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
            data-test="prev-page"
            :aria-label="t('facilities.list.pagination.previous')"
            :disabled="store.page <= 1"
            @click="store.setPage(store.page - 1)"
          >
            <span class="material-symbols-outlined">chevron_left</span>
          </button>
          <template v-for="(entry, index) in pageNumbers" :key="typeof entry === 'number' ? entry : `gap-${index}`">
            <span
              v-if="typeof entry !== 'number'"
              data-test="page-gap"
              class="w-8 text-center text-on-surface-variant select-none"
              aria-hidden="true"
            >
              {{ entry }}
            </span>
            <button
              v-else
              type="button"
              class="w-11 h-11 rounded-[var(--radius-field)] text-sm font-bold flex items-center justify-center transition-colors"
              :class="
                entry === store.page
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container border border-outline-variant'
              "
              :data-test="`page-${entry}`"
              :aria-label="t('facilities.list.pagination.page', { page: entry })"
              :aria-current="entry === store.page ? 'page' : undefined"
              @click="store.setPage(entry)"
            >
              {{ entry }}
            </button>
          </template>
          <button
            type="button"
            class="w-11 h-11 rounded-[var(--radius-field)] border border-outline-variant text-on-surface-variant hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
            data-test="next-page"
            :aria-label="t('facilities.list.pagination.next')"
            :disabled="store.page >= store.meta.last_page"
            @click="store.setPage(store.page + 1)"
          >
            <span class="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </div>
    </template>

    <!-- Conferência e confirmação do fechamento -->
    <FacilityCloseDialog
      ref="closeDialog"
      :facility="closing"
      @close="closing = null"
      @confirm="confirmClose"
    />
  </section>
</template>
