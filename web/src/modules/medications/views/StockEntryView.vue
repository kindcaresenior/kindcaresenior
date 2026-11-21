<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { useMedicationsModuleStore } from "../store";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { useTranslator } from "@/i18n";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { getFormLabelKey, getStockUnitLabelKey } from "../constants";
import { isActiveMedication } from "../domain";
import type { Medication } from "../api";
import { createStockEntry, type StockEntryPayload as StockEntryRequest } from "../api";

export interface StockEntryPayload {
  medication_id: number;
  batch_number: string;
  quantity: number;
  manufactured_at: string;
  expiration_date: string;
  supplier: string;
  invoice: string;
  storage_location_id: number;
  notes: string;
}

const { t, te } = useTranslator();
const translator = { t, te } satisfies Translator;

/** Rótulo de enum com queda para o valor cru: enum novo da API não pode virar
 * o caminho da chave na tela. */
function enumLabel(key: string): string {
  if (!key) return "";
  return te(key) ? t(key) : key;
}

const store = useMedicationsModuleStore();
const router = useRouter();
const { push } = useToast();

const { medications, loading, error, activeStorageLocations } = storeToRefs(store);

const submitting = ref(false);
/** Stock unit the quantity was typed against; sent so the API can detect a change. */
const expectedUnit = ref("");
const unitReviewRequired = ref(false);
const errors = ref<Record<string, string>>({});
const medicationQuery = ref("");

const initialForm = (): StockEntryPayload => ({
  medication_id: 0,
  batch_number: "",
  quantity: 0 as unknown as number,
  manufactured_at: "",
  expiration_date: "",
  supplier: "",
  invoice: "",
  storage_location_id: 0,
  notes: "",
});

const form = reactive<StockEntryPayload>(initialForm());

const activeMedications = computed(() =>
  medications.value.filter(isActiveMedication),
);

const selectedMedication = computed(
  () => medications.value.find((m) => m.id === form.medication_id) ?? null
);

watch(medicationQuery, (query) => {
  if (!query.trim() && form.medication_id) {
    form.medication_id = 0;
    return;
  }
  const selected = selectedMedication.value;
  if (selected && query.trim() !== selected.name) {
    form.medication_id = 0;
  }
});

function onMedicationSelect(item: unknown) {
  const medication = item as Medication;
  form.medication_id = medication.id;
  expectedUnit.value = medication.stock_unit;
  unitReviewRequired.value = false;
  medicationQuery.value = medication.name;
  if (errors.value.medication_id) delete errors.value.medication_id;
}

const isSelectedMedication = (item: unknown): boolean =>
  (item as Medication).id === form.medication_id;

function medicationIcon(item: unknown): string {
  const med = item as Medication;
  if (med.form === "injectable") return "vaccines";
  if (med.form === "topical") return "medication_liquid";
  return "pill";
}

function medicationBadge(item: unknown): string {
  const med = item as Medication;
  const formLabel = enumLabel(getFormLabelKey(med.form));
  if (formLabel) return formLabel;
  return t("medications.terms.medicationFallback");
}

function medicationSubtitle(item: unknown): string {
  const med = item as Medication;
  const parts: string[] = [];
  const detail = med.active_ingredient || med.dosage;
  if (detail) parts.push(detail);
  if (med.stock_quantity != null) {
    parts.push(
      t("medications.messages.stockSummary", {
        quantity: med.stock_quantity,
        unit: enumLabel(getStockUnitLabelKey(med.stock_unit)),
      }),
    );
  }
  return parts.join(" • ");
}

function validate(): boolean {
  const next: Record<string, string> = {};
  if (!form.medication_id)
    next.medication_id = t("medications.stockEntry.errorMedication");
  if (!form.batch_number.trim())
    next.batch_number = t("medications.stockEntry.errorBatch");
  if (!form.quantity || Number(form.quantity) < 0.01)
    next.quantity = t("medications.stockEntry.errorQuantity");
  if (!form.expiration_date)
    next.expiration_date = t("medications.stockEntry.errorExpiration");
  if (!form.storage_location_id)
    next.storage_location = t("medications.stockEntry.errorLocation");
  errors.value = next;
  return Object.keys(next).length === 0;
}

/** The unit changed since it was read: reload, clear the quantity, ask for a new review. */
async function requireUnitReview() {
  await store.loadStockAndCatalog();
  const current = medications.value.find((m) => m.id === form.medication_id);
  if (current) expectedUnit.value = current.stock_unit;
  form.quantity = "" as unknown as number;
  unitReviewRequired.value = true;
}

async function submit() {
  if (submitting.value) return;
  if (!validate()) return;
  submitting.value = true;
  try {
    // The API adds `quantity` to the balance it reads under lock; the client
    // never computes or sends an absolute balance.
    const payload: StockEntryRequest = {
      quantity: Number(form.quantity),
      expected_stock_unit: expectedUnit.value,
    };
    const lot = form.batch_number.trim();
    if (lot) payload.lot_number = lot;
    if (form.expiration_date) payload.expiration_date = form.expiration_date;
    if (form.storage_location_id) payload.storage_location_id = form.storage_location_id;
    await createStockEntry(form.medication_id, payload);
    await store.loadStockAndCatalog();
    push(t("medications.messages.stockInSuccess"), "success");
    router.push({ name: "medications-pharmacy" });
  } catch (e) {
    push(
      extractApiErrorLocalized(
        translator,
        e,
        "medications.messages.stockInError",
      ),
      "error",
    );
    if ((e as { response?: { status?: number } }).response?.status === 409) {
      await requireUnitReview();
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  store.loadStockAndCatalog();
});
</script>

<template>
  <div
    class="medications-stock-entry max-w-3xl mx-auto w-full px-4 py-8 md:px-10 md:py-10"
    data-test="stock-entry-page"
  >
    <!-- Breadcrumb -->
    <nav class="flex items-center gap-2 text-xs text-on-surface-variant mb-6" aria-label="breadcrumb">
      <RouterLink
        :to="{ name: 'medications-hub' }"
        class="inline-flex items-center text-sm font-semibold text-primary hover:underline gap-1"
        data-test="btn-back"
      >
        <span class="material-symbols-outlined text-[18px]">arrow_back</span>
        {{ t("medications.actions.backToMedications") }}
      </RouterLink>
      <span class="text-outline-variant">•</span>
      <span class="font-medium text-on-surface-variant">{{
        t("medications.stockEntry.breadcrumb")
      }}</span>
    </nav>

    <!-- Header -->
    <div class="flex items-start gap-4 mb-8">
      <div
        class="w-12 h-12 rounded-2xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0"
      >
        <span class="material-symbols-outlined text-[26px]">move_to_inbox</span>
      </div>
      <div class="flex flex-col">
        <h1
          class="text-2xl md:text-3xl font-bold text-on-surface tracking-tight"
          data-test="page-title"
        >
          {{ t("medications.stockEntry.title") }}
        </h1>
        <p class="text-sm text-on-surface-variant mt-1" data-test="page-subtitle">
          {{ t("medications.stockEntry.subtitle") }}
        </p>
      </div>
    </div>

    <!-- Erro -->
    <div
      v-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="stock-entry-error"
    >
      {{ error }}
    </div>

    <div
      v-if="unitReviewRequired"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="stock-entry-unit-review"
    >
      {{ t("medications.stockEntry.unitReview") }}
    </div>

    <!-- Formulário -->
    <form
      class="space-y-6"
      data-test="stock-entry-form"
      @submit.prevent="submit"
    >
      <!-- Medicamento -->
      <div class="flex flex-col gap-1.5">
        <label for="stock-medication" class="text-sm font-semibold text-on-surface">
          {{ t("medications.stockEntry.medicationLabel") }}
          <span class="text-error">*</span>
        </label>
        <AutocompleteInput
          v-model="medicationQuery"
          :options="activeMedications"
          option-label="name"
          :min-chars="3"
          :debounce-ms="200"
          :placeholder="t('medications.stockEntry.medicationPlaceholder')"
          :empty-text="t('medications.stockEntry.medicationEmpty')"
          data-test="field-medication"
          @select="onMedicationSelect"
        >
          <template #item="{ item }">
            <div class="flex items-center justify-between gap-2 w-full">
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  :class="
                    isSelectedMedication(item)
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-high text-on-surface-variant'
                  "
                >
                  <span class="material-symbols-outlined text-base">{{
                    medicationIcon(item)
                  }}</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="text-sm font-semibold text-on-surface leading-tight truncate">{{
                    (item as Medication).name
                  }}</span>
                  <span class="text-xs text-on-surface-variant truncate">{{
                    medicationSubtitle(item)
                  }}</span>
                </div>
              </div>
              <span
                v-if="isSelectedMedication(item)"
                class="material-symbols-outlined text-primary text-lg shrink-0"
                >check_circle</span
              >
              <span
                v-else
                class="text-xs text-outline font-medium px-2 py-0.5 rounded bg-surface-container-low shrink-0"
                >{{ medicationBadge(item) }}</span
              >
            </div>
          </template>
        </AutocompleteInput>
        <p v-if="errors.medication_id" class="text-xs text-error">
          {{ errors.medication_id }}
        </p>
      </div>

      <!-- Lote + Quantidade -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="stock-batch" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.batchNumberLabel") }}
            <span class="text-error">*</span>
          </label>
          <input
            id="stock-batch"
            v-model="form.batch_number"
            type="text"
            required
            :placeholder="t('medications.stockEntry.batchNumberPlaceholder')"
            data-test="field-batch"
            class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
          />
          <p v-if="errors.batch_number" class="text-xs text-error">
            {{ errors.batch_number }}
          </p>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="stock-quantity" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.batchQuantityLabel") }}
            <span class="text-error">*</span>
          </label>
          <div class="relative">
            <input
              id="stock-quantity"
              v-model.number="form.quantity"
              type="number"
              min="0.01"
              step="0.01"
              required
              :placeholder="t('medications.stockEntry.quantityPlaceholder')"
              data-test="field-quantity"
              class="w-full bg-surface-container-low text-on-surface text-sm pl-4 pr-20 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
            <span
              class="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-on-surface-variant"
              >{{ t("medications.stockEntry.quantityUnit") }}</span
            >
          </div>
          <p v-if="errors.quantity" class="text-xs text-error">{{ errors.quantity }}</p>
        </div>
      </div>

      <!-- Fabricação + Validade -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="stock-manufactured" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.manufacturedAtLabel") }}
          </label>
          <div class="relative">
            <input
              id="stock-manufactured"
              v-model="form.manufactured_at"
              type="date"
              disabled
              data-test="field-manufactured"
              class="w-full bg-surface-container-low text-on-surface text-sm pl-4 pr-11 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
            <span
              class="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
              >calendar_month</span
            >
          </div>
          <p class="text-xs text-on-surface-variant" data-test="field-unavailable-hint">{{ t("medications.stockEntry.unavailableFieldHint") }}</p>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="stock-expiration" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.expirationDateLabel") }}
            <span class="text-error">*</span>
          </label>
          <div class="relative">
            <input
              id="stock-expiration"
              v-model="form.expiration_date"
              type="date"
              required
              data-test="field-expiration"
              class="w-full bg-surface-container-low text-on-surface text-sm pl-4 pr-11 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
            <span
              class="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
              >calendar_month</span
            >
          </div>
          <p v-if="errors.expiration_date" class="text-xs text-error">
            {{ errors.expiration_date }}
          </p>
        </div>
      </div>

      <!-- Fornecedor + NF -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="stock-supplier" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.supplierLabel") }}
          </label>
          <input
            id="stock-supplier"
            v-model="form.supplier"
            type="text"
            disabled
            :placeholder="t('medications.stockEntry.supplierPlaceholder')"
            data-test="field-supplier"
            class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent disabled:opacity-60"
          />
          <p class="text-xs text-on-surface-variant" data-test="field-unavailable-hint">{{ t("medications.stockEntry.unavailableFieldHint") }}</p>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="stock-invoice" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.invoiceLabel") }}
          </label>
          <input
            id="stock-invoice"
            v-model="form.invoice"
            type="text"
            disabled
            :placeholder="t('medications.stockEntry.invoicePlaceholder')"
            data-test="field-invoice"
            class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent disabled:opacity-60"
          />
          <p class="text-xs text-on-surface-variant" data-test="field-unavailable-hint">{{ t("medications.stockEntry.unavailableFieldHint") }}</p>
        </div>
      </div>

       <!-- Local destino -->
      <div class="flex flex-col gap-1.5">
        <label for="stock-location" class="text-sm font-semibold text-on-surface">
          {{ t("medications.stockEntry.storageLocationLabel") }}
          <span class="text-error">*</span>
        </label>
        <div
          v-if="activeStorageLocations.length === 0 && !loading"
          class="rounded-xl p-4 bg-surface-container text-on-surface-variant body-sm"
          data-test="no-storage-locations"
        >
          <div class="flex items-start gap-2">
            <span class="material-symbols-outlined text-[18px]">warning</span>
            <span>
              {{ t("medications.stockEntry.noStorageLocations") }}
              <RouterLink
                :to="{ name: 'storage-locations' }"
                class="text-primary hover:underline font-semibold"
              >
                {{ t("medications.stockEntry.noStorageLocationsAction") }}
              </RouterLink>
            </span>
          </div>
        </div>
        <div v-else class="relative">
          <span
            class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
            >shelves</span
          >
          <select
            id="stock-location"
            v-model.number="form.storage_location_id"
            data-test="field-location"
            :required="true"
            class="w-full bg-surface-container-low text-on-surface text-sm pl-11 pr-10 py-3 rounded-xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
          >
            <option :value="0" disabled>
              {{ t("medications.stockEntry.locationPlaceholder") }}
            </option>
            <option
              v-for="loc in activeStorageLocations"
              :key="loc.id"
              :value="loc.id"
            >
              {{ loc.name }}
            </option>
          </select>
          <span
            class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
            >expand_more</span
          >
        </div>
        <p v-if="errors.storage_location" class="text-xs text-error">
          {{ errors.storage_location }}
        </p>
      </div>

      <!-- Observações -->
      <div class="flex flex-col gap-1.5">
        <label for="stock-notes" class="text-sm font-semibold text-on-surface">
          {{ t("medications.stockEntry.notesLabel") }}
        </label>
        <textarea
          id="stock-notes"
          v-model="form.notes"
          rows="3"
          disabled
          :placeholder="t('medications.stockEntry.notesPlaceholder')"
          data-test="field-notes"
          class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent resize-none"
        ></textarea>
        <p class="text-xs text-on-surface-variant" data-test="field-unavailable-hint">{{ t("medications.stockEntry.unavailableFieldHint") }}</p>
      </div>

      <!-- Footer / Ações -->
      <div
        class="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 border-t border-outline-variant/40"
      >
        <button
          type="button"
          data-test="btn-cancel-stock"
          class="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface-variant text-sm font-semibold hover:bg-surface-container transition-colors"
          @click="router.push({ name: 'medications-pharmacy' })"
        >
          {{ t("medications.actions.cancel") }}
        </button>
        <button
          type="button"
          data-test="btn-confirm-stock"
          :disabled="submitting || loading"
          class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm transition-all disabled:opacity-60"
          @click="submit"
        >
          <span
            v-if="submitting"
            class="material-symbols-outlined text-[18px]"
            >hourglass_top</span
          >
          <span
            v-else
            class="material-symbols-outlined text-[18px]"
            >check_circle</span
          >
          <span>{{ submitting ? t("medications.stockEntry.registering") : t("medications.stockEntry.confirm") }}</span>
        </button>
      </div>
    </form>
  </div>
</template>
