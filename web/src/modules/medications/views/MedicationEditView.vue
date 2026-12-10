<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getMedication, updateMedication, type MedicationPayload } from "../api";
import { isActiveMedication } from "../domain";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, translateValidationMessage, type ApiErrorLike } from "@/shared/errors";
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

const route = useRoute();
const router = useRouter();
const { push } = useToast();

const medicationId = computed(() => Number(route.params.id));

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
});

const form = reactive(initialForm());

const loading = ref(true);
const loadError = ref<string | null>(null);
const submitting = ref(false);
const stockUnitError = ref<string | null>(null);
/** Balance and unit as the API last returned them; the optimistic check compares against these. */
const loadedStockQuantity = ref(0);
const loadedStockUnit = ref("");
// A saved unit outside the list (legacy or seeded data) stays visible and
// selected, so the field never looks empty while it holds a value (TASK-766).
const savedUnitOutsideList = computed(() => {
  const unit = loadedStockUnit.value;
  return unit && !STOCK_UNIT_OPTIONS.some((opt) => opt.value === unit) ? unit : null;
});
/** Conflict message kept on screen across the reload that follows a 409. */
const conflictError = ref<string | null>(null);

const medicationFormValues = (medication: Awaited<ReturnType<typeof getMedication>>) => ({
  name: medication.name ?? "",
  active_ingredient: medication.active_ingredient ?? "",
  pharmaForm: medication.form ?? "",
  dosage: medication.dosage ?? "",
  stock_quantity: medication.stock_quantity ?? 0,
  stock_unit: medication.stock_unit ?? "",
  minimum_stock_threshold: medication.minimum_stock_threshold ?? 0,
  storage: medication.storage_conditions ?? "",
  prescription_type: medication.prescription_type ?? "",
  instructions: medication.instructions ?? "",
  active: isActiveMedication(medication),
});

/**
 * After a 409, refresh only the balance, its unit and the reference values;
 * keep the user's other edits. A unit the user did not touch follows the
 * saved one, so a resend never undoes a unit changed meanwhile (TASK-766).
 */
const refreshStockReference = async (id: number) => {
  const medication = await getMedication(id);
  const unitUntouched = form.stock_unit === loadedStockUnit.value;
  loadedStockQuantity.value = Number(medication.stock_quantity ?? 0);
  loadedStockUnit.value = medication.stock_unit ?? "";
  form.stock_quantity = loadedStockQuantity.value;
  if (unitUntouched) form.stock_unit = loadedStockUnit.value;
};

/** The unit sent must be one the field shows: a listed unit or the saved one. */
const unitIsVisible = (unit: string) =>
  STOCK_UNIT_OPTIONS.some((opt) => opt.value === unit) || unit === savedUnitOutsideList.value;

const loadMedication = async (id: number) => {
  loading.value = true;
  loadError.value = null;
  try {
    const medication = await getMedication(id);
    Object.assign(form, medicationFormValues(medication));
    loadedStockQuantity.value = Number(medication.stock_quantity ?? 0);
    loadedStockUnit.value = medication.stock_unit ?? "";
  } catch (error: unknown) {
    loadError.value = extractApiErrorLocalized(
      translator,
      error,
      "medications.messages.medicationLoadError",
    );
  } finally {
    loading.value = false;
  }
};

onMounted(() => loadMedication(medicationId.value));

watch(medicationId, (id) => {
  loadMedication(id);
});

const submit = async () => {
  if (submitting.value) return;
  stockUnitError.value = null;
  conflictError.value = null;
  // A legacy medication may have no unit; the API refuses it empty. A value
  // the field does not show is never sent either (TASK-766).
  if (!form.stock_unit || !unitIsVisible(form.stock_unit)) {
    stockUnitError.value = t("medications.form.errorUnit");
    return;
  }
  submitting.value = true;
  try {
    const payload: Partial<MedicationPayload> = {
      name: form.name.trim(),
      active_ingredient: form.active_ingredient.trim() || null,
      form: form.pharmaForm || null,
      dosage: form.dosage.trim() || null,
      stock_unit: form.stock_unit,
      minimum_stock_threshold: Number(form.minimum_stock_threshold),
      storage_conditions: form.storage || null,
      prescription_type: form.prescription_type || null,
      instructions: form.instructions.trim() || null,
      status: form.active ? "active" : "discontinued",
    };
    // Send the balance only when the user changed it, with what it was when loaded.
    if (Number(form.stock_quantity) !== loadedStockQuantity.value) {
      payload.stock_quantity = Number(form.stock_quantity);
      payload.expected_stock_quantity = loadedStockQuantity.value;
      payload.expected_stock_unit = loadedStockUnit.value;
    }
    const updated = await updateMedication(medicationId.value, payload);
    if (updated) {
      loadedStockQuantity.value = Number(updated.stock_quantity ?? loadedStockQuantity.value);
      loadedStockUnit.value = updated.stock_unit ?? loadedStockUnit.value;
      form.stock_quantity = loadedStockQuantity.value;
      // The field shows what was saved, never a value it has no option for.
      form.stock_unit = loadedStockUnit.value;
    }
    push(t("medications.messages.medicationUpdated"), "success");
  } catch (error: unknown) {
    const data = (error as ApiErrorLike).response?.data;
    const fields = data?.errors as Record<string, unknown> | undefined;
    const unitMessages = fields?.stock_unit;
    if (Array.isArray(unitMessages) && unitMessages.length) {
      stockUnitError.value = translateValidationMessage(translator, "stock_unit", String(unitMessages[0]));
    }
    const message = extractApiErrorLocalized(
      translator,
      error,
      "medications.messages.medicationUpdateError",
    );
    push(message, "error");
    if ((error as ApiErrorLike).response?.status === 409) {
      conflictError.value = message;
      try {
        await refreshStockReference(medicationId.value);
      } catch {
        // Reload failed: keep the form and the original conflict message as they are.
      }
    }
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <div class="medication-edit max-w-4xl mx-auto w-full px-4 py-6 md:px-10 md:py-10">
    <div class="space-y-6">
      <!-- Breadcrumb + título + badge -->
      <div class="space-y-3">
        <div class="flex items-center gap-2">
          <a
            class="inline-flex items-center text-sm font-semibold text-primary hover:underline gap-1 cursor-pointer"
            data-test="btn-back"
            @click="router.push({ name: 'medications-pharmacy' })"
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
            {{ t("medications.form.editTitle") }}
          </h2>
          <span
            class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-fixed text-primary text-xs font-semibold w-fit"
          >
            <span class="material-symbols-outlined text-[14px]">edit</span>
            {{ t("medications.form.editBadge") }}
          </span>
        </div>
        <p class="text-sm text-on-surface-variant font-medium">
          {{ t("medications.form.editDescription") }}
        </p>
      </div>

      <section
        v-if="conflictError && !loading && !loadError"
        class="rounded-xl p-4 bg-error-container text-on-error-container body-md border border-error/30"
        role="alert"
        data-test="medication-edit-conflict"
      >
        {{ conflictError }}
      </section>

      <!-- Estado de carregamento -->
      <section v-if="loading" aria-busy="true" data-test="medication-edit-loading">
        <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
        <div class="h-12 bg-surface-container-high rounded animate-pulse mb-4" />
        <div class="h-12 bg-surface-container-high rounded animate-pulse" />
      </section>

      <!-- Estado de erro ao carregar -->
      <section
        v-else-if="loadError"
        class="rounded-xl p-4 bg-error-container text-on-error-container body-md border border-error/30"
        role="alert"
        data-test="medication-edit-load-error"
      >
        {{ loadError }}
      </section>

      <form
        v-else
        data-test="medication-form"
        @submit.prevent="submit"
        class="space-y-6"
      >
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
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  class="block text-xs font-bold text-on-surface uppercase tracking-wider mb-1.5"
                  for="quantidade"
                  >{{ t("medications.form.quantityLabelEdit") }}</label
                >
                <input
                  id="quantidade"
                  v-model.number="form.stock_quantity"
                  class="w-full border border-outline-variant rounded-xl px-4 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary transition-colors text-sm bg-surface-container-lowest text-on-surface shadow-xs"
                  :placeholder="t('medications.form.quantityPlaceholder')"
                  type="number"
                  min="0"
                  data-test="medication-stock"
                />
                <p class="text-xs text-on-surface-variant mt-1.5" data-test="medication-stock-hint">
                  {{ t("medications.form.stockAdjustHint") }}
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
                    :aria-invalid="stockUnitError ? true : undefined"
                    :aria-describedby="stockUnitError ? 'erro-unidade' : undefined"
                  >
                    <option disabled value="">{{ t("medications.form.unitPlaceholder") }}</option>
                    <option v-if="savedUnitOutsideList" :value="savedUnitOutsideList" data-test="saved-unit-option">
                      {{ t("medications.form.unitSaved", { unit: savedUnitOutsideList }) }}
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
                <p v-if="stockUnitError" id="erro-unidade" class="body-sm text-error" role="alert" data-test="stock-unit-error">{{ stockUnitError }}</p>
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
                    {{ t("medications.form.discontinueHint") }}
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
              @click="router.push({ name: 'medications-pharmacy' })"
            >
              {{ t("medications.actions.cancel") }}
            </button>
            <button
              type="submit"
              class="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm bg-primary text-white hover:opacity-95 transition-all shadow-sm min-w-[190px] flex items-center justify-center gap-2 disabled:opacity-60"
              data-test="btn-submit-medication"
              :disabled="submitting"
            >
              <span class="material-symbols-outlined text-[19px]">save</span>
              {{
                submitting
                  ? t("medications.actions.saving")
                  : t("medications.form.saveChanges")
              }}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>
