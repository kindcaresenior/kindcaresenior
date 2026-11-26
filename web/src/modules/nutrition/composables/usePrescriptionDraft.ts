import { computed, ref, watch } from "vue";
import type {
  AdministrationRoute,
  DietType,
  MealType,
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

// Data local no formato `YYYY-MM-DD` (sem `toISOString()`: em UTC o Brasil
// cairia no dia anterior à meia-noite).
function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export interface PrescriptionDraft {
  valid_from: string;
  caloric_target_kcal: string | number;
  hydration_target_ml: string | number;
  diet_type: DietType | "";
  route: AdministrationRoute;
  thickening_level: ThickeningLevel;
  meals: MealDraft[];
}

function emptyForm(): PrescriptionDraft {
  return {
    valid_from: todayIso(),
    // "" = não informado (a API aceita `null`); nunca vazio-virando-zero.
    caloric_target_kcal: "",
    hydration_target_ml: "",
    diet_type: "",
    route: "oral",
    thickening_level: "none",
    meals: [],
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
  const form = ref(emptyForm());
  const initialForm = ref(JSON.stringify(form.value));
  const isDirty = computed(() => JSON.stringify(form.value) !== initialForm.value);

  function reset() {
    form.value = emptyForm();
    initialForm.value = JSON.stringify(form.value);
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

    return {
      resident_id: residentId,
      diet_type: form.value.diet_type as DietType,
      route: form.value.route,
      thickening_level: form.value.thickening_level,
      caloric_target_kcal: parseTarget(form.value.caloric_target_kcal).value,
      hydration_target_ml: parseTarget(form.value.hydration_target_ml).value,
      valid_from: form.value.valid_from,
      meals: form.value.meals.map((meal) => ({
        meal_type: meal.meal_type as MealType,
        // A API exige `HH:MM` estrito — o `<input type="time">` já devolve assim.
        scheduled_time: meal.scheduled_time,
        caregiver_instructions:
          meal.caregiver_instructions.trim() === "" ? null : meal.caregiver_instructions,
        items: meal.items.map((item) => ({
          item_description: item.item_description.trim(),
          preparation_notes: item.preparation_notes.trim() === "" ? null : item.preparation_notes,
          is_substitution: item.is_substitution,
        })),
      })),
    };
  }

  return {
    form,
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
