<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { useTranslator } from "@/i18n";
import type { Medication } from "../api";
import {
  getFormLabelKey,
  getStockUnitLabelKey,
  getStorageConditionsLabelKey,
} from "../constants";

export interface StockEntryPayload {
  medication_id: number;
  batch_number: string;
  quantity: number;
  manufactured_at: string;
  expiration_date: string;
  supplier: string;
  invoice: string;
  storage_location: string;
  notes: string;
}

const props = withDefaults(
  defineProps<{
    open: boolean;
    medications?: Medication[];
    initialMedicationId?: number | null;
    submitting?: boolean;
  }>(),
  { medications: () => [], initialMedicationId: null, submitting: false }
);

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: StockEntryPayload): void;
}>();

const { t, te } = useTranslator();

/**
 * Rótulo de enum com queda para o valor cru: enum novo da API não pode virar
 * o caminho da chave na tela.
 */
function enumLabel(key: string): string {
  if (!key) return "";
  return te(key) ? t(key) : key;
}

// Rótulo vira chave e o `value` continua indo cru para a API — não misturar os
// dois num objeto só (mesmo cuidado do `LOCATION_ICONS`/`LOCATION_LABEL_KEYS`).
const STORAGE_LOCATION_OPTIONS = [
  { value: "cabinet_a1", labelKey: "medications.stockEntry.locationCabinetA1" },
  { value: "cabinet_a3", labelKey: "medications.stockEntry.locationCabinetA3" },
  { value: "cabinet_b2", labelKey: "medications.stockEntry.locationCabinetB2" },
  { value: "fridge_01", labelKey: "medications.stockEntry.locationFridge01" },
  { value: "safe_a02", labelKey: "medications.stockEntry.locationSafeA02" },
  { value: "central", labelKey: "medications.stockEntry.locationCentral" },
];

const initialForm = (): StockEntryPayload => ({
  medication_id: props.initialMedicationId ?? 0,
  batch_number: "",
  quantity: 0 as unknown as number,
  manufactured_at: "",
  expiration_date: "",
  supplier: "",
  invoice: "",
  storage_location: "",
  notes: "",
});

const form = reactive<StockEntryPayload>(initialForm());
const errors = ref<Record<string, string>>({});
const medicationQuery = ref("");

const selectedMedication = computed(
  () => props.medications.find((m) => m.id === form.medication_id) ?? null
);

function syncMedicationQuery() {
  const current = props.medications.find(
    (m) => m.id === (props.initialMedicationId ?? form.medication_id)
  );
  medicationQuery.value = current ? current.name : "";
}

function resetForm() {
  Object.assign(form, initialForm());
  medicationQuery.value = "";
  const preset = props.medications.find((m) => m.id === props.initialMedicationId);
  if (preset) medicationQuery.value = preset.name;
  errors.value = {};
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      resetForm();
      requestAnimationFrame(() => dialog.value?.focus());
      window.addEventListener("keydown", onKeydown);
    } else {
      window.removeEventListener("keydown", onKeydown);
    }
  },
  { immediate: true }
);

watch(
  () => [props.initialMedicationId, props.medications] as const,
  () => {
    if (props.open) syncMedicationQuery();
  }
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

onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

const dialog = ref<HTMLElement | null>(null);

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") emit("close");
}

function close() {
  emit("close");
}

function validate(): boolean {
  const next: Record<string, string> = {};
  // As mensagens de validação também são texto de tela: vão no catálogo.
  if (!form.medication_id)
    next.medication_id = t("medications.stockEntry.errorMedication");
  if (!form.batch_number.trim())
    next.batch_number = t("medications.stockEntry.errorBatch");
  if (!form.quantity || Number(form.quantity) <= 0)
    next.quantity = t("medications.stockEntry.errorQuantity");
  if (!form.expiration_date)
    next.expiration_date = t("medications.stockEntry.errorExpiration");
  if (!form.storage_location)
    next.storage_location = t("medications.stockEntry.errorLocation");
  if (form.manufactured_at && form.expiration_date && form.expiration_date < form.manufactured_at)
    next.expiration_date = t("medications.stockEntry.errorExpirationOrder");
  errors.value = next;
  return Object.keys(next).length === 0;
}

function submit() {
  if (props.submitting) return;
  if (!validate()) return;
  emit("submit", {
    medication_id: Number(form.medication_id),
    batch_number: form.batch_number.trim(),
    quantity: Number(form.quantity),
    manufactured_at: form.manufactured_at,
    expiration_date: form.expiration_date,
    supplier: form.supplier.trim(),
    invoice: form.invoice.trim(),
    storage_location: form.storage_location,
    notes: form.notes.trim(),
  });
}

function onMedicationSelect(item: unknown) {
  const medication = item as Medication;
  form.medication_id = medication.id;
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
  const storageLabel = enumLabel(
    getStorageConditionsLabelKey(med.storage_conditions),
  );
  if (storageLabel) return storageLabel;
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
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/50 backdrop-blur-sm"
    data-test="stock-entry-modal"
    @click.self="close"
  >
    <div
      ref="dialog"
      role="dialog"
      aria-modal="true"
      :aria-label="t('medications.stockEntry.title')"
      tabindex="-1"
      class="relative w-full max-w-2xl bg-surface-container-lowest rounded-2xl shadow-[var(--shadow-soft-lg)] overflow-hidden flex flex-col my-auto border border-outline-variant/40 outline-none"
    >
      <!-- Header -->
      <div
        class="flex items-start justify-between gap-4 px-6 py-5 border-b border-outline-variant/40 bg-surface-container-low"
      >
        <div class="flex items-start gap-4">
          <div
            class="w-12 h-12 rounded-2xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0"
          >
            <span class="material-symbols-outlined text-[26px]">move_to_inbox</span>
          </div>
          <div class="flex flex-col">
            <h2 class="text-xl font-bold text-on-surface tracking-tight leading-tight">
              {{ t("medications.stockEntry.title") }}
            </h2>
            <p class="text-sm text-on-surface-variant mt-1">
              {{ t("medications.stockEntry.subtitle") }}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors shrink-0"
          :title="t('medications.actions.close')"
          :aria-label="t('medications.actions.close')"
          data-test="close-modal"
          @click="close"
        >
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <!-- Body -->
      <form
        class="bg-surface-container-lowest px-6 py-6 space-y-5 overflow-y-auto max-h-[70vh]"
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
            :options="medications"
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
                min="1"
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
                data-test="field-manufactured"
                class="w-full bg-surface-container-low text-on-surface text-sm pl-4 pr-11 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
              />
              <span
                class="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
                >calendar_month</span
              >
            </div>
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
              :placeholder="t('medications.stockEntry.supplierPlaceholder')"
              data-test="field-supplier"
              class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="stock-invoice" class="text-sm font-semibold text-on-surface">
              {{ t("medications.stockEntry.invoiceLabel") }}
            </label>
            <input
              id="stock-invoice"
              v-model="form.invoice"
              type="text"
              :placeholder="t('medications.stockEntry.invoicePlaceholder')"
              data-test="field-invoice"
              class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
          </div>
        </div>

        <!-- Local destino -->
        <div class="flex flex-col gap-1.5">
          <label for="stock-location" class="text-sm font-semibold text-on-surface">
            {{ t("medications.stockEntry.storageLocationLabel") }}
            <span class="text-error">*</span>
          </label>
          <div class="relative">
            <span
              class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
              >shelves</span
            >
            <select
              id="stock-location"
              v-model="form.storage_location"
              data-test="field-location"
              required
              class="w-full bg-surface-container-low text-on-surface text-sm pl-11 pr-10 py-3 rounded-xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            >
              <option value="" disabled>
                {{ t("medications.stockEntry.locationPlaceholder") }}
              </option>
              <option v-for="opt in STORAGE_LOCATION_OPTIONS" :key="opt.value" :value="opt.value">
                {{ enumLabel(opt.labelKey) }}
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
            :placeholder="t('medications.stockEntry.notesPlaceholder')"
            data-test="field-notes"
            class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent resize-none"
          ></textarea>
        </div>
      </form>

      <!-- Footer -->
      <div
        class="px-6 py-4 bg-surface-container-low border-t border-outline-variant/40 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 rounded-b-2xl"
      >
        <button
          type="button"
          data-test="btn-cancel-stock"
          class="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface-variant text-sm font-semibold hover:bg-surface-container transition-colors"
          @click="close"
        >
          Cancelar
        </button>
        <button
          type="button"
          data-test="btn-confirm-stock"
          :disabled="submitting"
          class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm transition-all disabled:opacity-60"
          @click="submit"
        >
          <span class="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{{ submitting ? "Registrando..." : "Confirmar Entrada de Estoque" }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
