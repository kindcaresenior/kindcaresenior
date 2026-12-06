<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { createMedication, type MedicationPayload } from "../api";
import { useMedicationsModuleStore } from "../store";
import StockEntryRequiredFields from "./components/StockEntryRequiredFields.vue";
import { useToast } from "@/shared/composables/useToast";
import {
  extractApiErrorLocalized,
  translateValidationMessage,
  type ApiErrorLike,
} from "@/shared/errors";
import type { Translator } from "@/shared/errors";
import { useTranslator } from "@/i18n";
import {
  MEDICATION_FORM_OPTIONS,
  PRESCRIPTION_TYPE_OPTIONS,
  STOCK_UNIT_OPTIONS,
  STORAGE_CONDITION_OPTIONS,
} from "../constants";

const { t, te } = useTranslator();
const translator = { t, te } satisfies Translator;
const enumLabel = (key: string): string => (te(key) ? t(key) : key);

const router = useRouter();
const { push } = useToast();
const store = useMedicationsModuleStore();
const { activeStorageLocations, loading: locationsLoading, error: locationsError } =
  storeToRefs(store);

/** Back to the page the user came from; opened directly, fall back to the pharmacy catalog. */
const goBack = () => {
  if (window.history.state?.back) router.back();
  else router.push({ name: "medications-pharmacy" });
};

const submitting = ref(false);
const saved = ref(false);
/** Per-field errors (client validation and API 422), keyed by API field name. */
const fieldErrors = ref<Record<string, string>>({});

const initialForm = () => ({
  name: "",
  active_ingredient: "",
  pharmaForm: "",
  dosage: "",
  stock_quantity: 0,
  stock_unit: "",
  minimum_stock_threshold: 0,
  storage: "",
  prescription_type: "",
  instructions: "",
  active: true,
  // Initial stock entry (TASK-730b): off keeps the balance at 0 and read-only.
  register_stock: false,
  lot_number: "",
  expiration_date: "",
  storage_location_id: 0,
});

const form = reactive(initialForm());

const resetForm = () => {
  Object.assign(form, initialForm());
  submitting.value = false;
  saved.value = false;
  fieldErrors.value = {};
};

const loadLocations = () => store.loadStorageLocations();

const setRegisterStock = (value: boolean) => {
  form.register_stock = value;
  fieldErrors.value = {};
  if (value) {
    loadLocations();
    return;
  }
  form.stock_quantity = 0;
  form.lot_number = "";
  form.expiration_date = "";
  form.storage_location_id = 0;
};

/** Initial stock needs an active medication: the API refuses it on a discontinued one. */
const stockNeedsActive = computed(() => form.register_stock && !form.active);
const noLocations = computed(
  () =>
    form.register_stock &&
    !locationsLoading.value &&
    !locationsError.value &&
    activeStorageLocations.value.length === 0,
);
/** The chosen storage location is in the latest list of active locations. */
const locationIsActive = computed(() =>
  activeStorageLocations.value.some((l) => l.id === form.storage_location_id),
);
// A location deactivated between two loads must not stay selected.
watch(activeStorageLocations, () => {
  if (form.storage_location_id && !locationIsActive.value) form.storage_location_id = 0;
});
/** Required stock fields still missing (quantity, lot, expiration, active location). */
const stockIncomplete = computed(
  () =>
    !(Number(form.stock_quantity) > 0) ||
    !form.lot_number.trim() ||
    !form.expiration_date ||
    !locationIsActive.value,
);
const submitBlocked = computed(
  () =>
    stockNeedsActive.value ||
    noLocations.value ||
    (form.register_stock &&
      (!!locationsError.value || locationsLoading.value || stockIncomplete.value)),
);

const STOCK_FIELDS = [
  "stock_unit",
  "stock_quantity",
  "lot_number",
  "expiration_date",
  "storage_location_id",
  "status",
] as const;

const validateStock = (): boolean => {
  const next: Record<string, string> = {};
  // The API refuses an empty unit; the form always sends the field (TASK-766).
  if (!form.stock_unit) next.stock_unit = t("medications.form.errorUnit");
  if (form.register_stock) {
    if (!(Number(form.stock_quantity) > 0))
      next.stock_quantity = t("medications.form.errorInitialQuantity");
    if (!form.lot_number.trim())
      next.lot_number = t("medications.stockEntry.errorBatch");
    if (!form.expiration_date)
      next.expiration_date = t("medications.stockEntry.errorExpiration");
    if (!locationIsActive.value)
      next.storage_location_id = t("medications.stockEntry.errorLocation");
  }
  fieldErrors.value = next;
  return Object.keys(next).length === 0;
};

/**
 * Puts the API 422 messages of the stock fields on their fields. Returns the
 * error left to show in a toast: the original one, a copy without the mapped
 * fields, or null when every message already sits on a field.
 */
const applyApiFieldErrors = (error: unknown): unknown => {
  const data = (error as ApiErrorLike).response?.data;
  const apiErrors = data?.errors;
  fieldErrors.value = {};
  if (!apiErrors || Array.isArray(apiErrors)) return error;
  const mapped: Record<string, string> = {};
  const rest: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(apiErrors)) {
    if ((STOCK_FIELDS as readonly string[]).includes(field)) {
      const messages = Array.isArray(value) ? value : [value];
      mapped[field] = messages
        .map((m) => translateValidationMessage(translator, field, String(m)))
        .join(" ");
    } else {
      rest[field] = value;
    }
  }
  if (Object.keys(mapped).length === 0) return error;
  fieldErrors.value = mapped;
  if (Object.keys(rest).length === 0) return null;
  return { response: { ...(error as ApiErrorLike).response, data: { ...data, errors: rest } } };
};

const submit = async () => {
  if (submitting.value || saved.value) return;
  // Validate first so a blocked submit still shows the field errors.
  if (!validateStock() || submitBlocked.value) return;
  submitting.value = true;
  try {
    const payload: MedicationPayload = {
      name: form.name.trim(),
      active_ingredient: form.active_ingredient.trim() || null,
      form: form.pharmaForm || null,
      dosage: form.dosage.trim() || null,
      stock_quantity: form.register_stock ? Number(form.stock_quantity) : 0,
      stock_unit: form.stock_unit,
      minimum_stock_threshold: Number(form.minimum_stock_threshold),
      storage_conditions: form.storage || null,
      prescription_type: form.prescription_type || null,
      instructions: form.instructions.trim() || null,
      status: form.active ? "active" : "discontinued",
    };
    if (form.register_stock) {
      payload.lot_number = form.lot_number.trim();
      payload.expiration_date = form.expiration_date;
      payload.storage_location_id = form.storage_location_id;
    }
    await createMedication(payload);
    push(t("medications.messages.medicationSaved"), "success");
    saved.value = true;
  } catch (error: unknown) {
    const remaining = applyApiFieldErrors(error);
    if (remaining) {
      push(
        extractApiErrorLocalized(
          translator,
          remaining,
          "medications.messages.medicationCreateError",
        ),
        "error",
      );
    }
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <div class="medication-create max-w-4xl mx-auto w-full px-4 py-6 md:px-10 md:py-10">
    <div class="space-y-6">
      <!-- Breadcrumb + título + badge -->
      <div class="space-y-3">
        <div class="flex items-center gap-2">
          <a
            class="inline-flex items-center text-sm font-semibold text-primary hover:underline gap-1 cursor-pointer"
            data-test="btn-back"
            @click="goBack"
          >
            <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            {{ t("medications.actions.backToMedications") }}
          </a>
          <span class="text-outline-variant">•</span>
          <span class="text-xs text-on-surface-variant">{{
            t("medications.form.catalogBadge")
          }}</span>
        </div>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-2 pt-1">
          <h2 class="headline-lg text-on-surface tracking-tight" data-test="page-title">
            {{ t("medications.form.createTitle") }}
          </h2>
          <span
            class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-fixed text-primary text-xs font-semibold w-fit"
          >
            <span class="material-symbols-outlined text-[14px]">verified</span>
            {{ t("medications.form.createBadge") }}
          </span>
        </div>
        <p class="text-sm text-on-surface-variant font-medium">
          {{ t("medications.form.createDescription") }}
        </p>
      </div>

      <form data-test="medication-form" @submit.prevent="submit" class="space-y-6">
        <!-- Seção 1: Identificação do Medicamento -->
        <section
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm overflow-hidden"
        >
          <div
            class="bg-surface-container-low px-6 py-3.5 border-b border-outline-variant/40 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div
                class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
              >
                <span class="material-symbols-outlined text-[20px] fill-icon">pill</span>
              </div>
              <div>
                <h3 class="text-base font-bold text-on-surface leading-tight">
                  {{ t("medications.form.identificationTitle") }}
                </h3>
                <p class="text-xs text-on-surface-variant">
                  {{ t("medications.form.identificationHint") }}
                </p>
              </div>
            </div>
            <span
              class="text-xs font-semibold px-2.5 py-0.5 rounded bg-surface-container text-on-surface-variant"
              >{{ t("medications.form.requiredBadge") }}</span
            >
          </div>
          <div class="p-6 space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="nome"
                  >{{ t("medications.form.nameLabel") }}
                  <span class="text-error">*</span></label
                >
                <input
                  id="nome"
                  v-model="form.name"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.namePlaceholder')"
                  type="text"
                  required
                  data-test="medication-name"
                />
              </div>
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="principio"
                  >{{ t("medications.form.activeIngredientLabel") }}</label
                >
                <input
                  id="principio"
                  v-model="form.active_ingredient"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.activeIngredientPlaceholder')"
                  type="text"
                  data-test="medication-active-ingredient"
                />
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="forma"
                  >{{ t("medications.form.formLabel") }}
                  <span class="text-error">*</span></label
                >
                <div class="relative">
                  <select
                    id="forma"
                    v-model="form.pharmaForm"
                    class="w-full border border-outline-variant rounded-xl px-4 py-2.5 appearance-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface pr-10 shadow-xs"
                    required
                    data-test="medication-pharma-form"
                  >
                    <option disabled value="">
                      {{ t("medications.form.formPlaceholder") }}
                    </option>
                    <option
                      v-for="opt in MEDICATION_FORM_OPTIONS"
                      :key="opt.labelKey"
                      :value="opt.value"
                    >
                      {{ enumLabel(opt.labelKey) }}
                    </option>
                  </select>
                  <span
                    class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]"
                    >expand_more</span
                  >
                </div>
              </div>
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="dosagem"
                  >{{ t("medications.form.dosageLabel") }}</label
                >
                <input
                  id="dosagem"
                  v-model="form.dosage"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.dosagePlaceholder')"
                  type="text"
                  data-test="medication-dosage"
                />
                <p
                  class="text-[12px] text-on-surface-variant flex items-center mt-1.5 gap-1"
                  data-test="dosage-ftu-help"
                >
                  <span class="material-symbols-outlined text-[15px] text-primary"
                    >info</span
                  >
                  {{ t("medications.form.ftuHelp") }}
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Seção 2: Controle de Estoque & Armazenamento -->
        <section
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm overflow-hidden"
        >
          <div
            class="bg-surface-container-low px-6 py-3.5 border-b border-outline-variant/40 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div
                class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
              >
                <span class="material-symbols-outlined text-[20px]">inventory_2</span>
              </div>
              <div>
                <h3 class="text-base font-bold text-on-surface leading-tight">
                  {{ t("medications.form.stockTitle") }}
                </h3>
                <p class="text-xs text-on-surface-variant">
                  {{ t("medications.form.stockHint") }}
                </p>
              </div>
            </div>
            <span
              class="text-xs font-semibold px-2.5 py-0.5 rounded bg-surface-container text-on-surface-variant"
              >{{ t("medications.form.dispensingBadge") }}</span
            >
          </div>
          <div class="p-6 space-y-5">
            <div
              class="flex items-center justify-between p-4 border border-outline-variant/50 rounded-xl bg-surface-container-low/50"
            >
              <div class="flex items-start gap-3">
                <span class="material-symbols-outlined text-primary text-[22px] mt-0.5"
                  >move_to_inbox</span
                >
                <div>
                  <h4 id="register-stock-label" class="text-sm font-bold text-on-surface">
                    {{ t("medications.form.stockEntrySwitchLabel") }}
                  </h4>
                  <p class="text-xs text-on-surface-variant mt-0.5">
                    {{ t("medications.form.stockEntrySwitchHint") }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="form.register_stock"
                aria-labelledby="register-stock-label"
                class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full ml-4 transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                :class="form.register_stock ? 'bg-primary' : 'bg-surface-variant'"
                data-test="register-stock-switch"
                :disabled="submitting"
                @click="setRegisterStock(!form.register_stock)"
              >
                <span
                  class="inline-block h-5 w-5 rounded-full bg-white border border-outline-variant transition-transform"
                  :class="form.register_stock ? 'translate-x-5' : 'translate-x-0.5'"
                ></span>
              </button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="quantidade"
                  >{{ t("medications.form.quantityLabel") }}
                  <span v-if="form.register_stock" class="text-error">*</span></label
                >
                <div class="relative">
                  <input
                    id="quantidade"
                    v-model.number="form.stock_quantity"
                    class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs read-only:bg-surface-container-low read-only:text-on-surface-variant"
                    :placeholder="t('medications.form.quantityPlaceholder')"
                    type="number"
                    :min="form.register_stock ? 0.01 : 0"
                    step="0.01"
                    :readonly="!form.register_stock"
                    :aria-readonly="!form.register_stock"
                    data-test="medication-stock"
                  />
                </div>
                <p
                  v-if="fieldErrors.stock_quantity"
                  class="text-xs text-error mt-1.5"
                  data-test="error-stock-quantity"
                >
                  {{ fieldErrors.stock_quantity }}
                </p>
              </div>
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="unidade"
                  >{{ t("medications.form.unitLabel") }}
                  <span class="text-error">*</span></label
                >
                <div class="relative">
                  <select
                    id="unidade"
                    v-model="form.stock_unit"
                    class="w-full border border-outline-variant rounded-xl px-4 py-2.5 appearance-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface pr-10 shadow-xs"
                    data-test="medication-stock-unit"
                    aria-required="true"
                    :aria-invalid="fieldErrors.stock_unit ? true : undefined"
                    :aria-describedby="fieldErrors.stock_unit ? 'erro-unidade' : undefined"
                  >
                    <option disabled value="">
                      {{ t("medications.form.unitPlaceholder") }}
                    </option>
                    <option v-for="opt in STOCK_UNIT_OPTIONS" :key="opt.value" :value="opt.value">
                      {{ enumLabel(opt.labelKey) }}
                    </option>
                  </select>
                  <span
                    class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]"
                    >expand_more</span
                  >
                </div>
                <p
                  v-if="fieldErrors.stock_unit"
                  id="erro-unidade"
                  class="text-xs text-error mt-1.5"
                  role="alert"
                  data-test="error-stock-unit"
                >
                  {{ fieldErrors.stock_unit }}
                </p>
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="minimo"
                  >{{ t("medications.form.minStockLabel") }}</label
                >
                <input
                  id="minimo"
                  v-model.number="form.minimum_stock_threshold"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.minStockPlaceholder')"
                  type="number"
                  min="0"
                  data-test="medication-min-stock"
                />
                <p class="text-[12px] text-on-surface-variant flex items-center mt-1.5 gap-1">
                  <span class="material-symbols-outlined text-[15px] text-primary">info</span>
                  {{ t("medications.form.minStockHint") }}
                </p>
              </div>
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="temperatura"
                  >{{ t("medications.form.storageLabel") }}</label
                >
                <div class="relative">
                  <select
                    id="temperatura"
                    v-model="form.storage"
                    class="w-full border border-outline-variant rounded-xl px-4 py-2.5 appearance-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface pr-10 shadow-xs"
                    data-test="medication-storage"
                  >
                    <option disabled value="">
                      {{ t("medications.form.storagePlaceholder") }}
                    </option>
                    <option
                      v-for="opt in STORAGE_CONDITION_OPTIONS"
                      :key="opt.value"
                      :value="opt.value"
                    >
                      {{ enumLabel(opt.labelKey) }}
                    </option>
                  </select>
                  <span
                    class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]"
                    >expand_more</span
                  >
                </div>
              </div>
            </div>
            <StockEntryRequiredFields
              v-if="form.register_stock"
              v-model:lot-number="form.lot_number"
              v-model:expiration-date="form.expiration_date"
              v-model:storage-location-id="form.storage_location_id"
              :locations="activeStorageLocations"
              :loading="locationsLoading"
              :load-error="locationsError"
              :errors="{
                lot_number: fieldErrors.lot_number,
                expiration_date: fieldErrors.expiration_date,
                storage_location: fieldErrors.storage_location_id,
              }"
              data-test="stock-entry-fields"
              @retry="loadLocations"
            />
          </div>
        </section>

        <!-- Seção 3: Parâmetros e Cuidados -->
        <section
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm overflow-hidden"
        >
          <div
            class="bg-surface-container-low px-6 py-3.5 border-b border-outline-variant/40 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div
                class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
              >
                <span class="material-symbols-outlined text-[20px] fill-icon">rule</span>
              </div>
              <div>
                <h3 class="text-base font-bold text-on-surface leading-tight">
                  {{ t("medications.form.paramsTitle") }}
                </h3>
                <p class="text-xs text-on-surface-variant">
                  {{ t("medications.form.paramsHint") }}
                </p>
              </div>
            </div>
          </div>
          <div class="p-6 space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="receita"
                  >{{ t("medications.form.prescriptionTypeLabel") }}</label
                >
                <div class="relative">
                  <select
                    id="receita"
                    v-model="form.prescription_type"
                    class="w-full border border-outline-variant rounded-xl px-4 py-2.5 appearance-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface pr-10 shadow-xs"
                    data-test="medication-prescription-type"
                  >
                    <option disabled value="">
                      {{ t("medications.form.prescriptionTypePlaceholder") }}
                    </option>
                    <option
                      v-for="opt in PRESCRIPTION_TYPE_OPTIONS"
                      :key="opt.value"
                      :value="opt.value"
                    >
                      {{ enumLabel(opt.labelKey) }}
                    </option>
                  </select>
                  <span
                    class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]"
                    >expand_more</span
                  >
                </div>
              </div>
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="instrucoes"
                  >{{ t("medications.form.instructionsLabel") }}</label
                >
                <input
                  id="instrucoes"
                  v-model="form.instructions"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.instructionsPlaceholder')"
                  type="text"
                  data-test="medication-instructions"
                />
              </div>
            </div>
            <div
              class="flex items-center justify-between p-4 border border-outline-variant/50 rounded-xl bg-surface-container-low/50"
            >
              <div class="flex items-start gap-3">
                <span class="material-symbols-outlined text-primary text-[22px] mt-0.5 fill-icon"
                  >check_circle</span
                >
                <div>
                  <h4 class="text-sm font-bold text-on-surface">
                    {{ t("medications.form.activeLabel") }}
                  </h4>
                  <p class="text-xs text-on-surface-variant mt-0.5">
                    {{ t("medications.form.activeHint") }}
                  </p>
                </div>
              </div>
              <label class="relative inline-flex items-center cursor-pointer ml-4 shrink-0">
                <input
                  v-model="form.active"
                  class="sr-only peer"
                  type="checkbox"
                  data-test="medication-active-toggle"
                />
                <div
                  class="w-11 h-6 bg-surface-variant rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-outline-variant after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"
                ></div>
              </label>
            </div>
            <p
              v-if="stockNeedsActive || fieldErrors.status"
              class="text-xs text-error flex items-center gap-1"
              role="alert"
              data-test="stock-requires-active"
            >
              <span class="material-symbols-outlined text-[15px]">warning</span>
              {{ fieldErrors.status || t("medications.form.stockEntryRequiresActive") }}
            </p>
          </div>
        </section>

        <!-- Rodapé / ações -->
        <div
          class="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-outline-variant/40"
        >
          <div class="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
            <span class="material-symbols-outlined text-[16px] text-primary">lock</span>
            {{ t("medications.form.protectedHint") }}
          </div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl font-semibold text-sm text-on-surface-variant bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/60 transition-colors min-w-[110px] flex items-center justify-center gap-1.5"
              data-test="btn-cancel"
              @click="goBack"
            >
              {{ t("medications.actions.cancel") }}
            </button>
            <button
              type="submit"
              class="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm bg-primary text-white hover:opacity-95 transition-all shadow-sm min-w-[190px] flex items-center justify-center gap-2 disabled:opacity-60"
              data-test="btn-submit-medication"
              :disabled="submitting || saved || submitBlocked"
            >
              <span class="material-symbols-outlined text-[19px]">save</span>
              {{
                submitting
                  ? t("medications.actions.saving")
                  : t("medications.form.save")
              }}
            </button>
            <button
              v-if="saved"
              type="button"
              class="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm border border-primary text-primary hover:bg-primary/5 transition-colors min-w-[190px] flex items-center justify-center gap-2"
              data-test="btn-new-medication"
              @click="resetForm"
            >
              <span class="material-symbols-outlined text-[19px]">add</span>
              {{ t("medications.actions.newRecord") }}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>
