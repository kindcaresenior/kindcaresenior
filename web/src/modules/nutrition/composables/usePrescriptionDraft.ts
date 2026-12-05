import { computed, ref, watch } from "vue";
import type {
  AdministrationRoute,
  DietType,
  MealType,
  NutritionalPrescription,
  NutritionalPrescriptionPayload,
  ThickeningLevel,
} from "../api";

export const PRESCRIPTION_STEPS = [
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

export interface MealDraft {
  meal_type: MealType | "";
  scheduled_time: string;
  caregiver_instructions: string;
  items: ItemDraft[];
}

export interface PrescriptionDraft {
  valid_from: string;
  caloric_target_kcal: string | number;
  hydration_target_ml: string | number;
  diet_type: DietType | "";
  route: AdministrationRoute;
  thickening_level: ThickeningLevel;
  notes: string;
  meals: MealDraft[];
}

function emptyForm(referenceDate: string): PrescriptionDraft {
  return {
    valid_from: referenceDate,
    // "" = não informado (a API aceita `null`); nunca vazio-virando-zero.
    caloric_target_kcal: "",
    hydration_target_ml: "",
    diet_type: "",
    route: "oral",
    thickening_level: "none",
    notes: "",
    meals: [],
  };
}

// Draft for a new version (TASK-726b): a copy of the source prescription with
// `valid_from` back to the reference day (the API's today, in the system time
// zone). Times come from MySQL as `HH:MM:SS`; the time input and the POST
// (`date_format:H:i`) use `HH:MM`.
export function draftFromPrescription(
  source: NutritionalPrescription,
  referenceDate: string,
): PrescriptionDraft {
  return {
    valid_from: referenceDate,
    caloric_target_kcal: source.caloric_target_kcal ?? "",
    hydration_target_ml: source.hydration_target_ml ?? "",
    diet_type: source.diet_type,
    route: source.route,
    thickening_level: source.thickening_level,
    notes: source.notes ?? "",
    meals: [...(source.meals ?? [])]
      .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time))
      .map((meal) => ({
        meal_type: meal.meal_type,
        scheduled_time: meal.scheduled_time.slice(0, 5),
        caregiver_instructions: meal.caregiver_instructions ?? "",
        items: (meal.items ?? []).map((item) => ({
          item_description: item.item_description,
          preparation_notes: item.preparation_notes ?? "",
          is_substitution: item.is_substitution,
        })),
      })),
  };
}

// Same normalization as the API (`TrimStrings` + `ConvertEmptyStringsToNull`):
// what is compared and sent is what will be stored, so trailing blanks never
// make an identical version look different.
function optionalText(value: string): string | null {
  const text = value.trim();
  return text === "" ? null : text;
}

// What the POST would receive for this draft, without validating it.
function toPayload(draft: PrescriptionDraft, residentId: number): NutritionalPrescriptionPayload {
  return {
    resident_id: residentId,
    diet_type: draft.diet_type as DietType,
    route: draft.route,
    thickening_level: draft.thickening_level,
    caloric_target_kcal: parseTarget(draft.caloric_target_kcal).value,
    hydration_target_ml: parseTarget(draft.hydration_target_ml).value,
    valid_from: draft.valid_from,
    notes: optionalText(draft.notes),
    meals: draft.meals.map((meal) => ({
      meal_type: meal.meal_type as MealType,
      // A API exige `HH:MM` estrito — o `<input type="time">` já devolve assim.
      scheduled_time: meal.scheduled_time,
      caregiver_instructions: optionalText(meal.caregiver_instructions),
      items: meal.items.map((item) => ({
        item_description: item.item_description.trim(),
        preparation_notes: optionalText(item.preparation_notes),
        is_substitution: item.is_substitution,
      })),
    })),
  };
}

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

export function usePrescriptionDraft() {
  const step = ref(1);
  // Message key (not text): the screen translates it, so a locale change
  // while the error is shown updates it too.
  const stepErrorKey = ref<string | null>(null);
  // Today in the system time zone, from `GET /api/system/today`. "" until the
  // page loads it; it feeds the initial date, the input `max` and the step 1
  // validation.
  const referenceDate = ref("");
  const form = ref(emptyForm(referenceDate.value));
  const initialForm = ref(JSON.stringify(form.value));
  const isDirty = computed(() => JSON.stringify(form.value) !== initialForm.value);
  // Payload of the source draft (new version only): saving the same payload
  // again would create an identical version.
  let initialPayload: string | null = null;

  function setReferenceDate(date: string) {
    referenceDate.value = date;
  }

  // `initial` starts from a filled draft (new version). It is copied, so
  // editing the form changes neither the caller's object nor the baseline.
  function reset(initial?: PrescriptionDraft) {
    form.value = JSON.parse(JSON.stringify(initial ?? emptyForm(referenceDate.value))) as PrescriptionDraft;
    initialForm.value = JSON.stringify(form.value);
    initialPayload = initial ? JSON.stringify(toPayload(form.value, 0)) : null;
    step.value = 1;
    stepErrorKey.value = null;
  }

  watch(
    form,
    () => {
      stepErrorKey.value = null;
    },
    { deep: true }
  );

  function validateCurrentStep(): boolean {
    stepErrorKey.value = null;

    if (step.value === 1) {
      if (!form.value.valid_from) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.invalidDate";
        return false;
      }
      if (referenceDate.value && form.value.valid_from > referenceDate.value) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.futureDate";
        return false;
      }
      const caloric = parseTarget(form.value.caloric_target_kcal);
      const hydration = parseTarget(form.value.hydration_target_ml);
      if (!caloric.valid || !hydration.valid) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.invalidTarget";
        return false;
      }
      return true;
    }

    if (step.value === 2) {
      if (!form.value.diet_type) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.selectDietType";
        return false;
      }
      return true;
    }

    if (step.value === 3) {
      if (form.value.meals.length === 0) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.atLeastOneMeal";
        return false;
      }
      if (form.value.meals.some((meal) => !meal.meal_type || !meal.scheduled_time)) {
        stepErrorKey.value = "nutrition.clinical.wizard.errors.mealIncomplete";
        return false;
      }
      return true;
    }

    // Etapa 4: itens são opcionais, mas os adicionados precisam de descrição.
    const hasEmptyItem = form.value.meals.some((meal) =>
      meal.items.some((item) => item.item_description.trim() === "")
    );
    if (hasEmptyItem) {
      stepErrorKey.value = "nutrition.clinical.wizard.errors.itemIncomplete";
      return false;
    }
    return true;
  }

  function next() {
    if (validateCurrentStep()) {
      step.value = Math.min(PRESCRIPTION_STEPS.length, step.value + 1);
    }
  }

  function back() {
    step.value = Math.max(1, step.value - 1);
    stepErrorKey.value = null;
  }

  // Navegar para trás por qualquer etapa já visitada; nunca pular para frente
  // sem validar (etapas futuras ficam `disabled` no stepper).
  function goTo(target: number) {
    if (target < step.value && target >= 1) {
      step.value = target;
      stepErrorKey.value = null;
    }
  }

  function addMeal() {
    form.value.meals.push({
      meal_type: "",
      scheduled_time: "",
      caregiver_instructions: "",
      items: [],
    });
  }

  function removeMeal(index: number) {
    form.value.meals.splice(index, 1);
  }

  function addItem(mealIndex: number) {
    form.value.meals[mealIndex].items.push({
      item_description: "",
      preparation_notes: "",
      is_substitution: false,
    });
  }

  function removeItem(mealIndex: number, itemIndex: number) {
    form.value.meals[mealIndex].items.splice(itemIndex, 1);
  }

  function buildPayload(residentId: number): NutritionalPrescriptionPayload | null {
    if (step.value !== PRESCRIPTION_STEPS.length || !validateCurrentStep()) {
      return null;
    }
    // Compared after normalization: "" vs null or trailing blanks are not a
    // change. The date counts only when the user edited it.
    if (initialPayload !== null && JSON.stringify(toPayload(form.value, 0)) === initialPayload) {
      stepErrorKey.value = "nutrition.clinical.wizard.errors.noChanges";
      return null;
    }
    return toPayload(form.value, residentId);
  }

  return {
    form,
    referenceDate,
    setReferenceDate,
    step,
    stepErrorKey,
    isDirty,
    reset,
    next,
    back,
    goTo,
    addMeal,
    removeMeal,
    addItem,
    removeItem,
    buildPayload,
  };
}
