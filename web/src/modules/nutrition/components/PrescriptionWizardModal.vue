<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";
import type { Resident } from "@/modules/residentes/api";
import {
  type AdministrationRoute,
  type DietType,
  type MealType,
  type NutritionalPrescription,
  type NutritionalPrescriptionPayload,
  type ThickeningLevel,
} from "../api";

// Wizard de 4 etapas da TASK-307. O residente chega pré-selecionado pela
// linha da visão clínica — a API não tem "busca de residente" dentro do
// wizard. O envio emite o payload ANINHADO pronto (`meals` + `items`);
// quem faz o POST (e o toast) é a view pai.
const props = withDefaults(
  defineProps<{
    open: boolean;
    resident: Resident | null;
    // Prescrição ativa que será encerrada pela nova (contexto do passo 1 e
    // gatilho do modal de confirmação na view).
    activePrescription?: NutritionalPrescription | null;
    submitting?: boolean;
    // True enquanto o pai exibe outro diálogo POR CIMA (confirmação de
    // encerramento): um Esc fecharia ambos e descartaria o rascunho.
    locked?: boolean;
  }>(),
  { activePrescription: null, submitting: false, locked: false },
);

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: NutritionalPrescriptionPayload): void;
}>();

const { t } = useLocale();

// Valores EXATOS dos enums do backend (`api/app/Enums/*.php`).
const DIET_TYPES: DietType[] = [
  "general",
  "soft",
  "pureed",
  "liquid",
  "enteral",
];
const ROUTES: AdministrationRoute[] = [
  "oral",
  "enteral_tube",
  "nasogastric_tube",
];
const THICKENING_LEVELS: ThickeningLevel[] = [
  "none",
  "level_1",
  "level_2",
  "level_3_honey",
  "level_4_pudding",
];
const MEAL_TYPES: MealType[] = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "supper",
];

const steps = [
  { labelKey: "nutrition.clinical.wizard.steps.targets" },
  { labelKey: "nutrition.clinical.wizard.steps.specification" },
  { labelKey: "nutrition.clinical.wizard.steps.schedule" },
  { labelKey: "nutrition.clinical.wizard.steps.items" },
] as const;

interface ItemDraft {
  item_description: string;
  preparation_notes: string;
  is_substitution: boolean;
}

interface MealDraft {
  meal_type: MealType | "";
  scheduled_time: string;
  caregiver_instructions: string;
  items: ItemDraft[];
}

// Data local no formato `YYYY-MM-DD` (sem `toISOString()`: em UTC o Brasil
// cairia no dia anterior à meia-noite).
function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function emptyForm() {
  return {
    valid_from: todayIso(),
    // "" = não informado (a API aceita `null`); nunca vazio-virando-zero.
    caloric_target_kcal: "",
    hydration_target_ml: "",
    diet_type: "" as DietType | "",
    route: "oral" as AdministrationRoute,
    thickening_level: "none" as ThickeningLevel,
    meals: [] as MealDraft[],
  };
}

const step = ref(1);
const stepError = ref<string | null>(null);
const form = reactive(emptyForm());

// Fecha o modal sem perder estado se reabrir: cada `open` zera o formulário.
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      Object.assign(form, emptyForm());
      step.value = 1;
      stepError.value = null;
    }
  },
);

// Erro de validação some assim que o usuário mexe em qualquer campo.
watch(form, () => {
  stepError.value = null;
});

function onKeydown(event: KeyboardEvent) {
  if (
    event.key === "Escape" &&
    props.open &&
    !props.submitting &&
    !props.locked
  ) {
    close();
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      window.addEventListener("keydown", onKeydown);
    } else {
      window.removeEventListener("keydown", onKeydown);
    }
  },
);

onUnmounted(() => window.removeEventListener("keydown", onKeydown));

const age = computed(() => {
  const birthDate = props.resident?.birth_date
    ? parseDate(props.resident.birth_date)
    : null;
  if (!birthDate) return null;
  const today = new Date();
  let value = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    value--;
  }
  return Math.max(0, value);
});

// "" → null (nullable); deve ser inteiro >= 0 quando preenchido.
// Aceita `string | number`: o `v-model` de `<input type="number">` passa pelo
// `looseToNumber` do Vue e grava NUMBER quando o valor é numérico ("" vira "").
function parseTarget(value: string | number): {
  valid: boolean;
  value: number | null;
} {
  const text = String(value ?? "").trim();
  if (text === "") {
    return { valid: true, value: null };
  }
  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: parsed };
}

function validateCurrentStep(): boolean {
  stepError.value = null;

  if (step.value === 1) {
    if (!form.valid_from) {
      stepError.value = t("nutrition.clinical.wizard.errors.invalidDate");
      return false;
    }
    const caloric = parseTarget(form.caloric_target_kcal);
    const hydration = parseTarget(form.hydration_target_ml);
    if (!caloric.valid || !hydration.valid) {
      stepError.value = t("nutrition.clinical.wizard.errors.invalidTarget");
      return false;
    }
    return true;
  }

  if (step.value === 2) {
    if (!form.diet_type) {
      stepError.value = t("nutrition.clinical.wizard.errors.selectDietType");
      return false;
    }
    return true;
  }

  if (step.value === 3) {
    if (form.meals.length === 0) {
      stepError.value = t(
        "nutrition.clinical.wizard.errors.atLeastOneMeal",
      );
      return false;
    }
    if (form.meals.some((meal) => !meal.meal_type || !meal.scheduled_time)) {
      stepError.value = t("nutrition.clinical.wizard.errors.mealIncomplete");
      return false;
    }
    return true;
  }

  // Etapa 4: itens são opcionais, mas os adicionados precisam de descrição.
  const hasEmptyItem = form.meals.some((meal) =>
    meal.items.some((item) => item.item_description.trim() === ""),
  );
  if (hasEmptyItem) {
    stepError.value = t("nutrition.clinical.wizard.errors.itemIncomplete");
    return false;
  }
  return true;
}

function next() {
  if (validateCurrentStep()) {
    step.value = Math.min(steps.length, step.value + 1);
  }
}

function back() {
  step.value = Math.max(1, step.value - 1);
  stepError.value = null;
}

// Navegar para trás por qualquer etapa já visitada; nunca pular para frente
// sem validar (etapas futuras ficam `disabled` no stepper).
function goTo(target: number) {
  if (target < step.value && target >= 1) {
    step.value = target;
    stepError.value = null;
  }
}

function addMeal() {
  form.meals.push({
    meal_type: "",
    scheduled_time: "",
    caregiver_instructions: "",
    items: [],
  });
}

function removeMeal(index: number) {
  form.meals.splice(index, 1);
}

function addItem(mealIndex: number) {
  form.meals[mealIndex].items.push({
    item_description: "",
    preparation_notes: "",
    is_substitution: false,
  });
}

function removeItem(mealIndex: number, itemIndex: number) {
  form.meals[mealIndex].items.splice(itemIndex, 1);
}

function mealHeading(meal: MealDraft): string {
  const typeLabel = meal.meal_type
    ? t(`nutrition.clinical.wizard.mealTypes.${meal.meal_type}`)
    : t("nutrition.clinical.wizard.fields.selectPlaceholder");
  return t("nutrition.clinical.wizard.items.mealHeading", {
    meal: typeLabel,
    time: meal.scheduled_time || "—",
  });
}

function close() {
  if (!props.submitting) {
    emit("close");
  }
}

function submit() {
  if (!props.resident || props.submitting) return;
  if (!validateCurrentStep()) return;

  const payload: NutritionalPrescriptionPayload = {
    resident_id: props.resident.id,
    diet_type: form.diet_type as DietType,
    route: form.route,
    thickening_level: form.thickening_level,
    caloric_target_kcal: parseTarget(form.caloric_target_kcal).value,
    hydration_target_ml: parseTarget(form.hydration_target_ml).value,
    valid_from: form.valid_from,
    meals: form.meals.map((meal) => ({
      meal_type: meal.meal_type as MealType,
      // A API exige `HH:MM` estrito — o `<input type="time">` já devolve assim.
      scheduled_time: meal.scheduled_time,
      caregiver_instructions:
        meal.caregiver_instructions.trim() === ""
          ? null
          : meal.caregiver_instructions,
      items: meal.items.map((item) => ({
        item_description: item.item_description.trim(),
        preparation_notes:
          item.preparation_notes.trim() === "" ? null : item.preparation_notes,
        is_substitution: item.is_substitution,
      })),
    })),
  };

  emit("submit", payload);
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/50 backdrop-blur-sm"
    data-test="prescription-wizard"
    @click.self="close"
  >
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="t('nutrition.clinical.wizard.title')"
      tabindex="-1"
      class="relative w-full max-w-3xl bg-surface-container-lowest rounded-2xl shadow-[var(--shadow-soft-lg)] border border-outline-variant/40 outline-none flex flex-col my-auto max-h-[92vh]"
    >
      <div
        class="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-outline-variant/40"
      >
        <div class="min-w-0">
          <h2 class="headline-md text-on-surface" data-test="wizard-title">
            {{ t("nutrition.clinical.wizard.title") }}
          </h2>
          <p
            v-if="resident"
            class="body-sm text-on-surface-variant mt-1 truncate"
            data-test="wizard-resident"
          >
            {{ resident.name }}<template v-if="resident.room">
              · {{ t("nutrition.clinical.room", { room: resident.room }) }}</template
            >
          </p>
        </div>
        <button
          type="button"
          class="text-on-surface-variant hover:text-on-surface rounded-full p-1 focus-ring"
          :aria-label="t('common.actions.close')"
          data-test="wizard-close"
          :disabled="submitting"
          @click="close"
        >
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <!-- Stepper: etapas futuras desabilitadas; voltar por qualquer etapa visitada -->
      <nav class="px-5 sm:px-6 pt-4">
        <ol class="flex flex-wrap items-center gap-x-4 gap-y-2" data-test="wizard-steps">
          <li v-for="(item, index) in steps" :key="item.labelKey">
            <button
              type="button"
              class="flex items-center gap-2 rounded-lg px-1 py-1 focus-ring"
              :class="
                index + 1 === step
                  ? 'text-primary'
                  : index + 1 < step
                    ? 'text-on-surface-variant hover:text-on-surface'
                    : 'text-outline cursor-not-allowed'
              "
              :data-test="`wizard-step-${index + 1}`"
              :aria-current="index + 1 === step ? 'step' : undefined"
              :disabled="index + 1 > step"
              @click="goTo(index + 1)"
            >
              <span
                class="flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold border-2"
                :class="
                  index + 1 === step
                    ? 'border-primary bg-primary/10 text-primary'
                    : index + 1 < step
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant text-outline'
                "
              >
                {{ index + 1 < step ? "✓" : index + 1 }}
              </span>
              <span class="body-sm font-medium hidden sm:inline">
                {{ t(item.labelKey) }}
              </span>
            </button>
          </li>
        </ol>
        <p
          class="label-sm text-on-surface-variant mt-2"
          data-test="wizard-step-indicator"
        >
          {{
            t("nutrition.clinical.wizard.stepIndicator", {
              current: step,
              total: steps.length,
            })
          }}
        </p>
      </nav>

      <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
        <div
          v-if="stepError"
          class="rounded-lg bg-error-container text-on-error-container body-sm p-3 mb-4"
          role="alert"
          data-test="wizard-step-error"
        >
          {{ stepError }}
        </div>

        <!-- Etapa 1 — Metas & Parâmetros -->
        <div v-if="step === 1" class="space-y-4" data-test="wizard-panel-1">
          <div
            class="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40"
            data-test="wizard-context"
          >
            <p class="label-sm text-on-surface-variant uppercase mb-2">
              {{ t("nutrition.clinical.wizard.context.currentTargets") }}
            </p>
            <template v-if="activePrescription">
              <p class="body-md text-on-surface">
                <span class="font-semibold"
                  >{{ t("nutrition.clinical.wizard.context.currentDiet") }}:</span
                >
                {{ t(`nutrition.clinical.dietTypes.${activePrescription.diet_type}`) }}
              </p>
              <p class="body-sm text-on-surface-variant mt-1">
                {{
                  activePrescription.caloric_target_kcal != null &&
                  activePrescription.hydration_target_ml != null
                    ? `${activePrescription.caloric_target_kcal} kcal · ${activePrescription.hydration_target_ml} ml`
                    : "—"
                }}
              </p>
              <p class="body-sm text-tertiary mt-1" data-test="context-will-close">
                {{ t("nutrition.clinical.wizard.context.willClose") }}
              </p>
            </template>
            <p v-else class="body-sm text-on-surface-variant" data-test="context-no-previous">
              {{ t("nutrition.clinical.wizard.context.noPrevious") }}
            </p>
            <p v-if="age !== null" class="body-sm text-on-surface-variant mt-2" data-test="context-age">
              {{ t("nutrition.clinical.wizard.context.age", { age }) }}
            </p>
          </div>

          <div class="form-group">
            <label class="field-label" for="valid-from">{{
              t("nutrition.clinical.wizard.fields.validFrom")
            }}</label>
            <input
              id="valid-from"
              v-model="form.valid_from"
              type="date"
              class="field"
              required
              data-test="field-valid-from"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="form-group">
              <label class="field-label" for="caloric-target">{{
                t("nutrition.clinical.wizard.fields.caloricTarget")
              }}</label>
              <input
                id="caloric-target"
                v-model="form.caloric_target_kcal"
                type="number"
                min="0"
                step="1"
                class="field"
                placeholder="0"
                data-test="field-caloric"
              />
            </div>
            <div class="form-group">
              <label class="field-label" for="hydration-target">{{
                t("nutrition.clinical.wizard.fields.hydrationTarget")
              }}</label>
              <input
                id="hydration-target"
                v-model="form.hydration_target_ml"
                type="number"
                min="0"
                step="1"
                class="field"
                placeholder="0"
                data-test="field-hydration"
              />
            </div>
          </div>
        </div>

        <!-- Etapa 2 — Especificação Clínica -->
        <div v-else-if="step === 2" class="space-y-1" data-test="wizard-panel-2">
          <div class="form-group">
            <label class="field-label" for="diet-type">{{
              t("nutrition.clinical.wizard.fields.dietType")
            }}</label>
            <select
              id="diet-type"
              v-model="form.diet_type"
              class="field appearance-none"
              required
              data-test="field-diet-type"
            >
              <option value="" disabled>
                {{ t("nutrition.clinical.wizard.fields.selectPlaceholder") }}
              </option>
              <option v-for="option in DIET_TYPES" :key="option" :value="option">
                {{ t(`nutrition.clinical.dietTypes.${option}`) }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label" for="route">{{
              t("nutrition.clinical.wizard.fields.route")
            }}</label>
            <select
              id="route"
              v-model="form.route"
              class="field appearance-none"
              data-test="field-route"
            >
              <option v-for="option in ROUTES" :key="option" :value="option">
                {{ t(`nutrition.clinical.wizard.routes.${option}`) }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label" for="thickening-level">{{
              t("nutrition.clinical.wizard.fields.thickeningLevel")
            }}</label>
            <select
              id="thickening-level"
              v-model="form.thickening_level"
              class="field appearance-none"
              data-test="field-thickening"
            >
              <option
                v-for="option in THICKENING_LEVELS"
                :key="option"
                :value="option"
              >
                {{ t(`nutrition.clinical.thickeningLevels.${option}`) }}
              </option>
            </select>
          </div>
        </div>

        <!-- Etapa 3 — Cronograma de Refeições -->
        <div v-else-if="step === 3" class="space-y-4" data-test="wizard-panel-3">
          <h3 class="title-sm text-on-surface">
            {{ t("nutrition.clinical.wizard.meals.sectionTitle") }}
          </h3>

          <p
            v-if="form.meals.length === 0"
            class="body-sm text-on-surface-variant"
            data-test="meals-empty"
          >
            {{ t("nutrition.clinical.wizard.meals.empty") }}
          </p>

          <div
            v-for="(meal, index) in form.meals"
            :key="index"
            class="rounded-xl border border-outline-variant/40 p-4 space-y-3"
            data-test="meal-row"
          >
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="form-group mb-0">
                <label class="field-label" :for="`meal-type-${index}`">{{
                  t("nutrition.clinical.wizard.fields.mealType")
                }}</label>
                <select
                  :id="`meal-type-${index}`"
                  v-model="meal.meal_type"
                  class="field appearance-none"
                  :data-test="`meal-type-${index}`"
                >
                  <option value="" disabled>
                    {{ t("nutrition.clinical.wizard.fields.selectPlaceholder") }}
                  </option>
                  <option
                    v-for="option in MEAL_TYPES"
                    :key="option"
                    :value="option"
                  >
                    {{ t(`nutrition.clinical.wizard.mealTypes.${option}`) }}
                  </option>
                </select>
              </div>
              <div class="form-group mb-0">
                <label class="field-label" :for="`meal-time-${index}`">{{
                  t("nutrition.clinical.wizard.fields.scheduledTime")
                }}</label>
                <input
                  :id="`meal-time-${index}`"
                  v-model="meal.scheduled_time"
                  type="time"
                  class="field"
                  :data-test="`meal-time-${index}`"
                />
              </div>
              <div class="form-group mb-0 flex flex-col justify-end">
                <button
                  type="button"
                  class="btn text-error bg-transparent hover:bg-error-container hover:text-on-error-container self-start"
                  :data-test="`remove-meal-${index}`"
                  @click="removeMeal(index)"
                >
                  {{ t("nutrition.clinical.wizard.meals.remove") }}
                </button>
              </div>
            </div>
            <div class="form-group mb-0">
              <label class="field-label" :for="`meal-instructions-${index}`">{{
                t("nutrition.clinical.wizard.fields.caregiverInstructions")
              }}</label>
              <textarea
                :id="`meal-instructions-${index}`"
                v-model="meal.caregiver_instructions"
                class="field min-h-20"
                rows="2"
                :data-test="`meal-instructions-${index}`"
              />
            </div>
          </div>

          <button
            type="button"
            class="btn-secondary"
            data-test="add-meal"
            @click="addMeal"
          >
            <span class="material-symbols-outlined text-lg">add</span>
            {{ t("nutrition.clinical.wizard.meals.add") }}
          </button>
        </div>

        <!-- Etapa 4 — Itens & Adaptações do Cardápio -->
        <div v-else class="space-y-4" data-test="wizard-panel-4">
          <div
            v-for="(meal, mealIndex) in form.meals"
            :key="mealIndex"
            class="rounded-xl border border-outline-variant/40 p-4 space-y-3"
            :data-test="`meal-items-${mealIndex}`"
          >
            <h4 class="title-sm text-on-surface">
              {{ mealHeading(meal) }}
            </h4>

            <p
              v-if="meal.items.length === 0"
              class="body-sm text-on-surface-variant"
              :data-test="`items-empty-${mealIndex}`"
            >
              {{ t("nutrition.clinical.wizard.items.empty") }}
            </p>

            <div
              v-for="(item, itemIndex) in meal.items"
              :key="itemIndex"
              class="rounded-lg bg-surface-container-low p-3 space-y-3 border border-outline-variant/30"
              :data-test="`item-row-${mealIndex}-${itemIndex}`"
            >
              <div class="flex flex-col gap-2">
                <label
                  class="field-label"
                  :for="`item-description-${mealIndex}-${itemIndex}`"
                  >{{ t("nutrition.clinical.wizard.fields.itemDescription") }}</label
                >
                <input
                  :id="`item-description-${mealIndex}-${itemIndex}`"
                  v-model="item.item_description"
                  type="text"
                  class="field"
                  required
                  :placeholder="t('nutrition.clinical.wizard.fields.itemDescriptionPlaceholder')"
                  :data-test="`item-description-${mealIndex}-${itemIndex}`"
                />
              </div>
              <div class="flex flex-col gap-2">
                <label
                  class="field-label"
                  :for="`item-notes-${mealIndex}-${itemIndex}`"
                  >{{ t("nutrition.clinical.wizard.fields.preparationNotes") }}</label
                >
                <textarea
                  :id="`item-notes-${mealIndex}-${itemIndex}`"
                  v-model="item.preparation_notes"
                  class="field min-h-16"
                  rows="2"
                  :data-test="`item-notes-${mealIndex}-${itemIndex}`"
                />
              </div>
              <label
                class="flex items-center gap-2 body-sm text-on-surface"
                :for="`item-substitution-${mealIndex}-${itemIndex}`"
              >
                <input
                  :id="`item-substitution-${mealIndex}-${itemIndex}`"
                  v-model="item.is_substitution"
                  type="checkbox"
                  class="w-4 h-4 accent-primary"
                  :data-test="`item-substitution-${mealIndex}-${itemIndex}`"
                />
                {{ t("nutrition.clinical.wizard.fields.isSubstitution") }}
              </label>
              <div class="flex justify-end pt-1">
                <button
                  type="button"
                  class="btn text-error bg-transparent hover:bg-error-container hover:text-on-error-container"
                  :data-test="`remove-item-${mealIndex}-${itemIndex}`"
                  @click="removeItem(mealIndex, itemIndex)"
                >
                  {{ t("nutrition.clinical.wizard.items.remove") }}
                </button>
              </div>
            </div>

            <button
              type="button"
              class="btn-secondary"
              :data-test="`add-item-${mealIndex}`"
              @click="addItem(mealIndex)"
            >
              <span class="material-symbols-outlined text-lg">add</span>
              {{ t("nutrition.clinical.wizard.items.add") }}
            </button>
          </div>
        </div>
      </div>

      <div
        class="px-5 sm:px-6 py-4 border-t border-outline-variant/40 bg-surface-container-low rounded-b-2xl flex items-center justify-between gap-3"
      >
        <button
          v-if="step > 1"
          type="button"
          class="btn-secondary"
          data-test="wizard-back"
          :disabled="submitting"
          @click="back"
        >
          {{ t("nutrition.clinical.wizard.actions.back") }}
        </button>
        <span v-else />

        <button
          v-if="step < steps.length"
          type="button"
          class="btn-primary"
          data-test="wizard-next"
          @click="next"
        >
          {{ t("nutrition.clinical.wizard.actions.next") }}
        </button>
        <button
          v-else
          type="button"
          class="btn-primary"
          data-test="wizard-save"
          :disabled="submitting"
          @click="submit"
        >
          {{
            submitting
              ? t("nutrition.clinical.wizard.actions.saving")
              : t("nutrition.clinical.wizard.actions.save")
          }}
        </button>
      </div>
    </div>
  </div>
</template>
