<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { useMedicationsModuleStore } from "../store";
import { usePermission } from "@/shared/composables/usePermission";
import { useTranslator } from "@/i18n";
import {
  getFormLabelKey,
  getPrescriptionTypeLabelKey,
} from "../constants";
import {
  stockLevelOf,
  type StockLevel,
  CONTROLLED_PRESCRIPTION_TYPES,
  isActiveMedication,
} from "../domain";
import type { Medication } from "../api";

const SEARCH_DEBOUNCE_MS = 250;
const PAGE_SIZE = 20;

const { t, te } = useTranslator();

/**
 * Rótulo de enum. Chave desconhecida (enum novo na API) cai no valor cru em vez
 * de imprimir o caminho da chave na tela — `t()` sozinho devolveria "medications.<ns>.<chave>"
 * e ainda cuspiria um aviso no console.
 */
function enumLabel(key: string): string {
  if (!key) return "";
  return te(key) ? t(key) : key;
}

const store = useMedicationsModuleStore();
const router = useRouter();
const { hasRole } = usePermission();
const { medications, loading, error } = storeToRefs(store);

const canManage = computed(() => hasRole(["admin", "nurse"]));

const rawSearch = ref("");
const searchQuery = ref("");
const formFilter = ref<string>("");
const stockStatusFilter = ref<string>("all");
const onlyActive = ref(true);
const quickFilter = ref<string>("all");

let debounceTimer: ReturnType<typeof setTimeout> | undefined;
watch(rawSearch, (value) => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    searchQuery.value = value.trim().toLowerCase();
  }, SEARCH_DEBOUNCE_MS);
});

onMounted(() => {
  store.loadStockAndCatalog();
});

const activeMedications = computed(() =>
  medications.value.filter(isActiveMedication),
);

const kpi = computed(() => {
  const list = activeMedications.value;
  return {
    total: list.length,
    regular: list.filter((m) => stockLevelOf(m) === "regular").length,
    low: list.filter((m) => stockLevelOf(m) === "low").length,
    out: list.filter((m) => stockLevelOf(m) === "out").length,
  };
});

const baseFiltered = computed(() =>
  medications.value.filter((m) => {
    if (onlyActive.value && !isActiveMedication(m)) return false;
    if (searchQuery.value) {
      const haystack = `${m.name} ${m.active_ingredient ?? ""}`.toLowerCase();
      if (!haystack.includes(searchQuery.value)) return false;
    }
    if (formFilter.value && m.form !== formFilter.value) return false;
    if (
      stockStatusFilter.value !== "all" &&
      stockLevelOf(m) !== stockStatusFilter.value
    ) {
      return false;
    }
    return true;
  }),
);

const filteredMedications = computed(() =>
  baseFiltered.value.filter((m) => {
    if (quickFilter.value === "thermolabile") {
      return m.storage_conditions === "refrigerated";
    }
    if (quickFilter.value === "controlled") {
      return CONTROLLED_PRESCRIPTION_TYPES.has(m.prescription_type ?? "");
    }
    if (quickFilter.value === "restock") {
      return stockLevelOf(m) !== "regular";
    }
    return true;
  }),
);

const currentPage = ref(1);
const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredMedications.value.length / PAGE_SIZE)),
);
// Any change to the filtered list (filters, search, reload) can shrink it: keep the page valid.
watch([filteredMedications, totalPages], () => {
  if (currentPage.value > totalPages.value) currentPage.value = totalPages.value;
});
watch([searchQuery, formFilter, stockStatusFilter, onlyActive, quickFilter], () => {
  currentPage.value = 1;
});
const pagedMedications = computed(() =>
  filteredMedications.value.slice(
    (currentPage.value - 1) * PAGE_SIZE,
    currentPage.value * PAGE_SIZE,
  ),
);
const pageFrom = computed(() =>
  filteredMedications.value.length === 0 ? 0 : (currentPage.value - 1) * PAGE_SIZE + 1,
);
const pageTo = computed(() =>
  Math.min(currentPage.value * PAGE_SIZE, filteredMedications.value.length),
);
const goToPage = (page: number) => {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value);
};

const chipCounts = computed(() => ({
  all: baseFiltered.value.length,
  thermolabile: baseFiltered.value.filter(
    (m) => m.storage_conditions === "refrigerated",
  ).length,
  controlled: baseFiltered.value.filter((m) =>
    CONTROLLED_PRESCRIPTION_TYPES.has(m.prescription_type ?? ""),
  ).length,
  restock: baseFiltered.value.filter((m) => stockLevelOf(m) !== "regular")
    .length,
}));

// Rótulo vira chave: as classes de ícone continuam ao lado, mas em outro objeto,
// para não misturar dado não traduzível (ícone) com chave traduzível.
const FORM_FILTER_OPTIONS = [
  { value: "oral", labelKey: "medications.pharmacy.filterTabletCapsule" },
  {
    value: "injectable",
    labelKey: "medications.pharmacy.filterInjectableSolution",
  },
  { value: "topical", labelKey: "medications.pharmacy.filterTopicalOintment" },
  { value: "other", labelKey: "medications.pharmacy.filterOtherPresentation" },
];

const STOCK_STATUS_FILTER_OPTIONS = [
  { value: "all", labelKey: "medications.pharmacy.filterStockAll" },
  { value: "regular", labelKey: "medications.pharmacy.filterStockRegular" },
  { value: "low", labelKey: "medications.pharmacy.filterStockLow" },
  { value: "out", labelKey: "medications.pharmacy.filterStockOut" },
];

const QUICK_FILTERS = [
  { value: "all", labelKey: "medications.pharmacy.quickAll" },
  {
    value: "thermolabile",
    labelKey: "medications.pharmacy.quickThermolabile",
    icon: "ac_unit",
    iconCls: "text-primary",
  },
  {
    value: "controlled",
    labelKey: "medications.pharmacy.quickControlled",
    icon: "lock",
    iconCls: "text-secondary",
  },
  {
    value: "restock",
    labelKey: "medications.pharmacy.quickRestock",
    icon: "warning",
    iconCls: "text-tertiary",
  },
];

const STOCK_UNIT_SHORT_KEYS: Record<string, string> = {
  tablet: "medications.stockUnit.tabletShort",
  capsule: "medications.stockUnit.capsuleShort",
  drops: "medications.stockUnit.dropsShort",
  ml: "medications.stockUnit.mlShort",
  ampoule: "medications.stockUnit.ampouleShort",
  sachet: "medications.stockUnit.sachetShort",
  tube: "medications.stockUnit.tubeShort",
  bottle: "medications.stockUnit.bottleShort",
  puff: "medications.stockUnit.puffShort",
  patch: "medications.stockUnit.patchShort",
  suppository: "medications.stockUnit.suppositoryShort",
  iu: "medications.stockUnit.iuShort",
  ftu: "medications.stockUnit.ftuShort",
  box: "medications.stockUnit.boxShort",
};

function unitShort(m: Medication): string {
  return enumLabel(STOCK_UNIT_SHORT_KEYS[m.stock_unit] ?? m.stock_unit);
}

function stockLabel(m: Medication): string {
  return `${m.stock_quantity} ${unitShort(m)}`;
}

function minLabel(m: Medication): string {
  return `${m.minimum_stock_threshold} ${unitShort(m)}`;
}

function stockPercent(m: Medication): number {
  const min = Math.max(1, m.minimum_stock_threshold);
  return Math.min(100, Math.round((m.stock_quantity / (min * 2)) * 100));
}

const STOCK_LEVEL_META: Record<
  StockLevel,
  {
    labelKey: string;
    text: string;
    bar: string;
    border: string;
    chip: string;
    icon: string;
  }
> = {
  regular: {
    labelKey: "medications.pharmacy.levelRegular",
    text: "text-primary",
    bar: "bg-primary",
    border: "border-l-primary",
    chip: "bg-primary/10 text-primary",
    icon: "check",
  },
  low: {
    labelKey: "medications.pharmacy.levelLow",
    text: "text-tertiary",
    bar: "bg-tertiary",
    border: "border-l-tertiary",
    chip: "bg-tertiary/10 text-tertiary",
    icon: "warning",
  },
  out: {
    labelKey: "medications.pharmacy.levelOut",
    text: "text-secondary",
    bar: "bg-secondary",
    border: "border-l-secondary",
    chip: "bg-secondary/10 text-secondary",
    icon: "error",
  },
};

function stockMeta(m: Medication) {
  return STOCK_LEVEL_META[stockLevelOf(m)];
}

function stockLevelLabel(m: Medication): string {
  return t(stockMeta(m).labelKey);
}

function medicationStatusLabel(m: Medication): string {
  return t(
    isActiveStatus(m)
      ? "medications.medicationStatus.active"
      : "medications.medicationStatus.discontinued",
  );
}

const emptyFilteredTitle = computed(() =>
  t("medications.pharmacy.emptyFilteredTitle"),
);
const emptyCatalogTitle = computed(() =>
  t("medications.pharmacy.emptyNoneTitle"),
);
const emptyFilteredHint = computed(() =>
  t("medications.pharmacy.emptyFilteredDescription"),
);
const emptyCatalogHint = computed(() =>
  t("medications.pharmacy.emptyNoneDescription"),
);

// Ícone Material (não traduzido) e chave de catálogo (traduzida) ficam em
// objetos separados: misturar os dois num `LOCATION_META` único é o que quebra a
// tradução quando um dos lados precisa mudar.
const LOCATION_ICONS: Record<string, string> = {
  ambient: "shelves",
  refrigerated: "kitchen",
  protect_light: "shelves",
  controlled: "vpn_key",
};

const LOCATION_LABEL_KEYS: Record<string, string> = {
  ambient: "medications.pharmacy.locationAmbient",
  refrigerated: "medications.pharmacy.locationRefrigerated",
  protect_light: "medications.pharmacy.locationProtectLight",
  controlled: "medications.pharmacy.locationControlled",
};

function locationIcon(m: Medication): string {
  return LOCATION_ICONS[m.storage_conditions ?? ""] ?? "location_on";
}

function locationLabel(m: Medication): string {
  return enumLabel(LOCATION_LABEL_KEYS[m.storage_conditions ?? ""]) || t("medications.terms.unknownValue");
}

function isControlled(m: Medication): boolean {
  return CONTROLLED_PRESCRIPTION_TYPES.has(m.prescription_type ?? "");
}

function medIcon(m: Medication): string {
  if (m.form === "injectable") return "vaccines";
  if (m.form === "topical") return "medication_liquid";
  if (m.storage_conditions === "refrigerated") return "ac_unit";
  if (isControlled(m)) return "lock";
  return "pill";
}

function medSubtitle(m: Medication): string {
  const parts: string[] = [];
  const formLabel = enumLabel(getFormLabelKey(m.form));
  if (formLabel) parts.push(formLabel);
  if (m.dosage) parts.push(m.dosage);
  return parts.length
    ? parts.join(" • ")
    : t("medications.terms.unknownValue");
}

function controlLabel(m: Medication): string {
  return (
    enumLabel(getPrescriptionTypeLabelKey(m.prescription_type)) ||
    t("medications.prescriptionType.notClassified")
  );
}

const isActiveStatus = (m: Medication) => m.status !== "discontinued";

const navigateToNew = () => {
  router.push({ name: "medication-new" });
};
</script>

<template>
  <div
    class="medications-pharmacy-view max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12"
  >
    <!-- Cabeçalho -->
    <div
      class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8"
    >
      <div>
        <div class="flex items-center gap-3 flex-wrap">
          <h1
            class="text-2xl md:text-3xl font-bold text-on-surface tracking-tight"
            data-test="page-title"
          >
            {{ t('medications.pharmacy.title') }}
          </h1>
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold px-3 py-1"
            data-test="pharmacy-badge"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
            {{ t('medications.pharmacy.badge') }}
          </span>
        </div>
        <p
          class="body-md text-on-surface-variant mt-1"
          data-test="page-subtitle"
        >
          {{ t('medications.pharmacy.subtitle') }}
        </p>
      </div>
      <div v-if="canManage" class="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
        <RouterLink
          :to="{ name: 'medications-stock-entry' }"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-xl text-sm font-semibold transition-all shadow-sm whitespace-nowrap"
          data-test="btn-stock-in"
        >
          <span class="material-symbols-outlined text-primary">move_to_inbox</span>
          {{ t('medications.pharmacy.stockIn') }}
        </RouterLink>
        <button
          type="button"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary-container text-on-primary rounded-xl text-sm font-semibold transition-all shadow-sm whitespace-nowrap"
          data-test="btn-new-medication"
          @click="navigateToNew"
        >
          <span class="material-symbols-outlined">add_circle</span>
          {{ t('medications.pharmacy.newMedication') }}
        </button>
      </div>
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div
        class="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3 border-t-4 border-t-primary"
        data-test="kpi-total"
      >
        <div>
          <p
            class="text-xs uppercase tracking-wider font-bold text-on-surface-variant"
          >
            {{ t('medications.pharmacy.kpiTotal') }}
          </p>
          <p class="flex items-baseline gap-1.5 mt-1">

<span class="text-2xl font-bold text-on-surface leading-none">{{
              kpi.total
            }}</span>
            <span class="text-xs text-on-surface-variant">{{
              t('medications.pharmacy.kpiTotalHint', { count: kpi.total })
            }}</span>
          </p>
        </div>
        <div
          class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"
        >
          <span class="material-symbols-outlined">local_pharmacy</span>
        </div>
      </div>

      <div
        class="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3 border-t-4 border-t-primary"
        data-test="kpi-regular"
      >
        <div>
          <p
            class="text-xs uppercase tracking-wider font-bold text-on-surface-variant"
          >
            {{ t('medications.pharmacy.kpiRegular') }}
          </p>
          <p class="flex items-baseline gap-1.5 mt-1">

<span class="text-2xl font-bold text-primary leading-none">{{
              kpi.regular
            }}</span>
            <span class="text-xs text-on-surface-variant">{{
              t('medications.pharmacy.kpiRegularHint', { count: kpi.regular })
            }}</span>
          </p>
        </div>
        <div
          class="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center shrink-0"
        >
          <span class="material-symbols-outlined">check_circle</span>
        </div>
      </div>

      <div
        class="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3 border-t-4 border-t-tertiary"
        data-test="kpi-low"
      >
        <div>
          <p
            class="text-xs uppercase tracking-wider font-bold text-tertiary"
          >
            {{ t('medications.pharmacy.kpiLow') }}
          </p>
          <p class="flex items-baseline gap-1.5 mt-1">

<span class="text-2xl font-bold text-tertiary leading-none">{{
              kpi.low
            }}</span>
            <span class="text-xs text-tertiary">{{
              t('medications.pharmacy.kpiLowHint', { count: kpi.low })
            }}</span>
          </p>
        </div>
        <div
          class="w-10 h-10 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center shrink-0"
        >
          <span class="material-symbols-outlined">warning</span>
        </div>
      </div>

      <div
        class="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3 border-t-4 border-t-error"
        data-test="kpi-critical"
      >
        <div>
          <p class="text-xs uppercase tracking-wider font-bold text-error">
            {{ t('medications.pharmacy.kpiOut') }}
          </p>
          <p class="flex items-baseline gap-1.5 mt-1">

<span class="text-2xl font-bold text-error leading-none">{{
              kpi.out
            }}</span>
            <span class="text-xs text-error">{{
              t('medications.pharmacy.kpiOutHint', { count: kpi.out })
            }}</span>
          </p>
        </div>
        <div
          class="w-10 h-10 rounded-xl bg-error-container text-on-error-container flex items-center justify-center shrink-0"
        >
          <span class="material-symbols-outlined">notification_important</span>
        </div>
      </div>
    </div>

    <!-- Barra de filtros -->
    <div
      class="bg-surface-container-lowest rounded-xl p-4 shadow-sm mb-6"
    >
      <div
        class="flex flex-col lg:flex-row items-center justify-between gap-3"
      >
        <div class="relative w-full lg:w-96">
          <span
            class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
          >
            search
          </span>
          <input
            v-model="rawSearch"
            type="text"
            class="w-full bg-surface-container-low text-on-surface text-sm pl-10 pr-4 py-2.5 rounded-full placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest transition-colors shadow-inner"
            :placeholder="t('medications.pharmacy.searchPlaceholder')"
            data-test="search-input"
          />
        </div>

        <div
          class="flex items-center gap-2 w-full lg:w-auto flex-wrap lg:flex-nowrap justify-between lg:justify-end"
        >
          <div class="relative flex-1 lg:flex-none">
            <select
              v-model="formFilter"
              class="w-full bg-surface-container-low text-on-surface text-[13px] font-semibold px-3 py-2.5 rounded-xl appearance-none pr-8 cursor-pointer focus:outline-none"
              data-test="filter-form"
            >
              <option value="">
                {{ t('medications.pharmacy.filterFormAll') }}
              </option>
              <option
                v-for="opt in FORM_FILTER_OPTIONS"
                :key="opt.value"
                :value="opt.value"
              >
                {{ t(opt.labelKey) }}
              </option>
            </select>
            <span
              class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
            >
              expand_more
            </span>
          </div>

          <div class="relative flex-1 lg:flex-none">
            <select
              v-model="stockStatusFilter"
              class="w-full bg-surface-container-low text-on-surface text-[13px] font-semibold px-3 py-2.5 rounded-xl appearance-none pr-8 cursor-pointer focus:outline-none"
              data-test="filter-stock-status"
            >
              <option
                v-for="opt in STOCK_STATUS_FILTER_OPTIONS"
                :key="opt.value"
                :value="opt.value"
              >
                {{ t(opt.labelKey) }}
              </option>
            </select>
            <span
              class="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
            >
              expand_more
            </span>
          </div>

          <label
            class="inline-flex items-center gap-1.5 cursor-pointer select-none text-on-surface-variant text-[13px] font-semibold px-2 py-2 hover:text-on-surface"
          >
            <input
              v-model="onlyActive"
              type="checkbox"
              class="w-4 h-4 rounded accent-primary cursor-pointer"
              data-test="filter-only-active"
            />
            {{ t('medications.pharmacy.filterOnlyActive') }}
          </label>
        </div>
      </div>

      <!-- Chips de filtro rápido -->
      <div
        class="flex items-center gap-2 overflow-x-auto pt-3 mt-3 border-t border-outline-variant/20"
      >
        <button
          v-for="chip in QUICK_FILTERS"
          :key="chip.value"
          type="button"
          class="px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors inline-flex items-center gap-1.5"
          :class="
            quickFilter === chip.value
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface'
          "
          :data-test="`quick-filter-${chip.value}`"
          @click="quickFilter = chip.value"
        >
          <span
            v-if="chip.icon"
            class="material-symbols-outlined text-sm"
            :class="chip.iconCls"
          >
            {{ chip.icon }}
          </span>
          {{ t(chip.labelKey) }} ({{ chipCounts[chip.value as keyof typeof chipCounts] }})
        </button>
      </div>
    </div>

    <!-- Erro -->
    <div
      v-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="pharmacy-error"
    >
      {{ error }}
    </div>

    <!-- Carregando -->
    <div v-if="loading" class="space-y-3" data-test="pharmacy-loading">
      <div
        v-for="i in 5"
        :key="i"
        class="h-16 bg-surface-container-high rounded-lg animate-pulse"
      />
    </div>

    <template v-else>
      <!-- Tabela Desktop -->
      <div
        v-if="filteredMedications.length > 0"
        class="hidden lg:block bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden mb-6"
        data-test="pharmacy-table"
      >
        <div class="overflow-x-auto">
          <table class="w-full table-fixed text-left text-sm text-on-surface border-collapse">
            <thead
              class="bg-surface-container-low text-xs text-on-surface-variant uppercase tracking-wider"
            >
              <tr>
                <th class="py-3 px-4 font-bold">
                  {{ t('medications.pharmacy.columnMedication') }}
                </th>
                <th class="w-[14%] py-3 px-4 font-bold">
                  {{ t('medications.pharmacy.columnControl') }}
                </th>
                <th class="w-[20%] py-3 px-4 font-bold">
                  {{ t('medications.pharmacy.columnStock') }}
                </th>
                <th class="w-[12%] py-3 px-4 font-bold">
                  {{ t('medications.pharmacy.columnLocation') }}
                </th>
                <th class="w-28 py-3 px-4 font-bold text-center">
                  {{ t('medications.table.status') }}
                </th>
                <th v-if="canManage" class="w-20 py-3 px-4 font-bold text-right" data-test="column-actions">
                  {{ t('medications.table.actions') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in pagedMedications"
                :key="m.id"
                class="hover:bg-surface-container-low/60 transition-colors"
                :data-test="`med-row-${m.id}`"
              >
                <td class="py-3 px-4">
                  <div class="flex items-center gap-3">
                    <div
                      class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"
                    >
                      <span class="material-symbols-outlined text-lg">{{
                        medIcon(m)
                      }}</span>
                    </div>
                    <div class="min-w-0">
                      <p class="font-bold truncate">{{ m.name }}</p>
                      <p class="text-xs text-on-surface-variant truncate">
                        {{ m.active_ingredient || t('medications.terms.unknownValue') }}
                  • {{ medSubtitle(m) }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="py-3 px-4">
                  <span
                    class="inline-flex max-w-full items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-bold whitespace-nowrap truncate"
                    :class="{ 'bg-secondary/10 text-secondary': isControlled(m) }"
                  >
                    <span v-if="isControlled(m)" class="material-symbols-outlined text-sm">
                      lock
                    </span>
                    <span class="truncate">{{ controlLabel(m) }}</span>
                  </span>
                </td>
                <td class="py-3 px-4">
                  <div class="flex flex-col gap-1 w-full">
                    <div class="flex justify-between items-baseline text-xs">
                      <span
                        class="font-bold"
                        :class="stockMeta(m).text"
                        data-test="stock-value"
                        >{{ stockLabel(m) }}</span
                      >
                      <span
                        class="text-on-surface-variant text-[11px]"
                        :class="stockMeta(m).text"
                        >{{ t('medications.pharmacy.minimumLabel', { value: minLabel(m) }) }}</span
                      >
                    </div>
                    <div
                      class="w-full bg-surface-container-highest rounded-full h-1.5 overflow-hidden"
                    >
                      <div
                        class="h-1.5 rounded-full"
                        :class="stockMeta(m).bar"
                        :style="{ width: `${stockPercent(m)}%` }"
                        :data-test="`stock-bar-${m.id}`"
                      ></div>
                    </div>
                  </div>
                </td>
                <td class="py-3 px-4">
                  <div class="flex items-center gap-1.5 text-xs text-on-surface-variant min-w-0">
                    <span
                      class="material-symbols-outlined text-base text-outline shrink-0"
                      >{{ locationIcon(m) }}</span
                    >
                    <span class="font-semibold text-on-surface truncate">{{
                      locationLabel(m)
                    }}</span>
                  </div>
                </td>
                <td class="py-3 px-4 text-center">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold"
                    :class="
                      isActiveStatus(m)
                        ? 'bg-primary/10 text-primary'
                        : 'bg-surface-container text-on-surface-variant'
                    "
                  >
                    {{ medicationStatusLabel(m) }}
                  </span>
                </td>
                <td v-if="canManage" class="py-3 px-4 text-right">
                  <RouterLink
                    :to="{ name: 'medication-edit', params: { id: m.id } }"
                    class="w-8 h-8 rounded-lg inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors"
                    :title="t('medications.pharmacy.editMedication', { name: m.name })"
                    :aria-label="t('medications.pharmacy.editMedication', { name: m.name })"
                    :data-test="`med-edit-${m.id}`"
                  >
                    <span class="material-symbols-outlined">edit</span>
                  </RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Cards Mobile -->
      <div
        v-if="filteredMedications.length > 0"
        class="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
        data-test="medication-cards"
      >
        <div
          v-for="m in pagedMedications"
          :key="m.id"
          class="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden border-l-4"
          :class="stockMeta(m).border"
          :data-test="`med-card-${m.id}`"
        >
          <div class="flex flex-col gap-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-2.5 min-w-0">
                <div
                  class="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary shrink-0"
                >
                  <span class="material-symbols-outlined">{{ medIcon(m) }}</span>
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-on-surface truncate">{{ m.name }}</p>
                  <p class="text-xs text-on-surface-variant truncate">
                    {{ medSubtitle(m) }}
                  </p>
                </div>
              </div>
              <RouterLink
                v-if="canManage"
                :to="{ name: 'medication-edit', params: { id: m.id } }"
                class="w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high shrink-0"
                :aria-label="t('medications.pharmacy.editMedication', { name: m.name })"
                :data-test="`med-card-edit-${m.id}`"
              >
                <span class="material-symbols-outlined">more_vert</span>
              </RouterLink>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <span
                class="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-bold"
              >
                {{ controlLabel(m) }}
              </span>
              <span
                class="px-2 py-0.5 rounded-full bg-surface-container text-on-surface text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <span class="material-symbols-outlined text-sm">{{
                  locationIcon(m)
                }}</span>
                {{ locationLabel(m) }}
              </span>
            </div>
          </div>
          <div
            class="bg-surface-container-low rounded-lg p-2.5 flex flex-col gap-1.5 mt-2.5"
          >
            <div class="flex items-center justify-between text-sm">
              <span class="text-on-surface-variant">
                {{ t('medications.pharmacy.availableLabel') }}
                <strong :class="stockMeta(m).text">{{ stockLabel(m) }}</strong>{{ " " }}<span class="text-xs text-outline"
                  >({{ t('medications.pharmacy.minimumShort', { value: minLabel(m) }) }})</span
                >
              </span>
              <span
                class="text-[13px] font-semibold inline-flex items-center gap-0.5"
                :class="stockMeta(m).text"
              >
                <span class="material-symbols-outlined text-sm">{{
                  stockMeta(m).icon
                }}</span>
                {{ stockLevelLabel(m) }}
              </span>
            </div>
            <div
              class="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden"
            >
              <div
                class="h-full rounded-full"
                :class="stockMeta(m).bar"
                :style="{ width: `${stockPercent(m)}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Paginação -->
      <nav
        v-if="filteredMedications.length > PAGE_SIZE"
        class="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6"
        :aria-label="t('medications.pharmacy.pagination.label')"
        data-test="pharmacy-pagination"
      >
        <p class="text-sm text-on-surface-variant" data-test="pagination-summary">
          {{ t("medications.pharmacy.pagination.summary", { from: pageFrom, to: pageTo, total: filteredMedications.length }) }}
        </p>
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="px-4 py-2 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-50"
            :disabled="currentPage <= 1"
            data-test="pagination-prev"
            @click="goToPage(currentPage - 1)"
          >
            {{ t("medications.pharmacy.pagination.previous") }}
          </button>
          <span class="text-sm text-on-surface-variant" data-test="pagination-page">
            {{ t("medications.pharmacy.pagination.page", { page: currentPage, total: totalPages }) }}
          </span>
          <button
            type="button"
            class="px-4 py-2 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-50"
            :disabled="currentPage >= totalPages"
            data-test="pagination-next"
            @click="goToPage(currentPage + 1)"
          >
            {{ t("medications.pharmacy.pagination.next") }}
          </button>
        </div>
      </nav>

      <!-- Estado vazio -->
      <div
        v-if="filteredMedications.length === 0"
        class="bg-surface-container-lowest rounded-xl p-10 shadow-sm text-center mb-6"
        data-test="pharmacy-empty"
      >
        <div
          class="w-16 h-16 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-3"
        >
          <span class="material-symbols-outlined text-3xl text-on-surface-variant">
            local_pharmacy
          </span>
        </div>
        <h3 class="text-lg font-bold text-on-surface mb-1">
          {{ medications.length ? emptyFilteredTitle : emptyCatalogTitle }}
        </h3>
        <p class="body-sm text-on-surface-variant max-w-md mx-auto">
          {{ medications.length ? emptyFilteredHint : emptyCatalogHint }}
        </p>
        <button
          v-if="!medications.length && canManage"
          type="button"
          class="inline-flex items-center gap-2 mt-4 px-4 py-2.5 bg-primary hover:bg-primary-container text-on-primary rounded-xl text-sm font-semibold transition-all shadow-sm"
          data-test="empty-new-medication"
          @click="navigateToNew"
        >
          <span class="material-symbols-outlined">add_circle</span>
          {{ t('medications.pharmacy.newMedication') }}
        </button>
      </div>
    </template>

  </div>
</template>