import { enableAutoUnmount, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import type { NutritionalPrescription } from "../api";
import {
  draftFromPrescription,
  usePrescriptionDraft,
} from "../composables/usePrescriptionDraft";

enableAutoUnmount(afterEach);

function mountDraft() {
  let draft!: ReturnType<typeof usePrescriptionDraft>;
  mount({
    setup() {
      draft = usePrescriptionDraft();
      return () => null;
    },
  });
  draft.setReferenceDate("2026-11-26");
  draft.reset();
  return draft;
}

describe("usePrescriptionDraft", () => {
  it("valida data e metas na primeira etapa e limpa o erro após edição", async () => {
    const draft = mountDraft();
    const initialDate = draft.form.value.valid_from;
    expect(initialDate).toBe("2026-11-26");

    draft.form.value.valid_from = "";
    draft.next();
    expect(draft.step.value).toBe(1);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.invalidDate");

    draft.form.value.valid_from = initialDate;
    draft.form.value.hydration_target_ml = 1.5;
    await nextTick();
    expect(draft.stepErrorKey.value).toBeNull();

    draft.next();
    expect(draft.step.value).toBe(1);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.invalidTarget");

    draft.form.value.hydration_target_ml = 0;
    draft.next();
    expect(draft.step.value).toBe(2);
  });

  it("recusa vigência posterior ao dia de referência e aceita o próprio dia", async () => {
    const draft = mountDraft();
    draft.form.value.valid_from = "2026-11-27";
    draft.next();
    expect(draft.step.value).toBe(1);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.futureDate");

    draft.form.value.valid_from = "2026-11-26";
    draft.next();
    expect(draft.step.value).toBe(2);
  });

  it("exige tipo de dieta, refeição e horário antes de chegar à etapa de itens", () => {
    const draft = mountDraft();
    draft.next();
    draft.goTo(3);
    draft.next();
    expect(draft.step.value).toBe(2);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.selectDietType");

    draft.form.value.diet_type = "soft";
    draft.next();
    draft.next();
    expect(draft.step.value).toBe(3);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.atLeastOneMeal");

    draft.addMeal();
    draft.form.value.meals[0].meal_type = "lunch";
    draft.next();
    expect(draft.step.value).toBe(3);
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.mealIncomplete");

    draft.form.value.meals[0].scheduled_time = "12:30";
    draft.next();
    expect(draft.step.value).toBe(4);
    draft.goTo(2);
    expect(draft.step.value).toBe(2);
    expect(draft.form.value.meals[0].scheduled_time).toBe("12:30");
  });

  it("exige descrição só para itens adicionados e monta o payload aninhado", () => {
    const draft = mountDraft();
    draft.form.value.valid_from = "2026-11-26";
    draft.form.value.hydration_target_ml = 0;
    expect(draft.buildPayload(7)).toBeNull();
    draft.next();
    draft.form.value.diet_type = "soft";
    draft.next();
    draft.addMeal();
    Object.assign(draft.form.value.meals[0], {
      meal_type: "lunch",
      scheduled_time: "12:30",
      caregiver_instructions: "  ",
    });
    draft.next();
    expect(draft.buildPayload(7)?.meals[0].items).toEqual([]);

    draft.addItem(0);
    expect(draft.buildPayload(7)).toBeNull();
    expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.itemIncomplete");

    Object.assign(draft.form.value.meals[0].items[0], {
      item_description: " Purê de mandioquinha ",
      preparation_notes: "  ",
      is_substitution: true,
    });
    expect(draft.buildPayload(7)).toEqual({
      resident_id: 7,
      valid_from: "2026-11-26",
      diet_type: "soft",
      route: "oral",
      thickening_level: "none",
      caloric_target_kcal: null,
      hydration_target_ml: 0,
      notes: null,
      meals: [
        {
          meal_type: "lunch",
          scheduled_time: "12:30",
          caregiver_instructions: null,
          items: [
            {
              item_description: "Purê de mandioquinha",
              preparation_notes: null,
              is_substitution: true,
            },
          ],
        },
      ],
    });
  });

  it("acompanha edições e remoções e volta ao estado limpo ao restaurar os valores", () => {
    const draft = mountDraft();

    expect(draft.isDirty.value).toBe(false);
    draft.next();
    expect(draft.isDirty.value).toBe(false);
    draft.form.value.caloric_target_kcal = 0;
    expect(draft.isDirty.value).toBe(true);
    draft.form.value.caloric_target_kcal = "";
    expect(draft.isDirty.value).toBe(false);

    draft.addMeal();
    draft.addMeal();
    draft.addItem(1);
    draft.addItem(1);
    draft.form.value.meals[1].items[1].item_description = "Frango desfiado";
    expect(draft.isDirty.value).toBe(true);
    draft.removeItem(1, 0);
    expect(draft.form.value.meals[1].items.map((item) => item.item_description)).toEqual([
      "Frango desfiado",
    ]);
    draft.removeMeal(0);
    expect(draft.form.value.meals).toHaveLength(1);
    expect(draft.form.value.meals[0].items[0].item_description).toBe("Frango desfiado");
    draft.removeMeal(0);
    expect(draft.isDirty.value).toBe(false);

    draft.next();
    expect(draft.stepErrorKey.value).not.toBeNull();
    draft.form.value.route = "enteral_tube";
    draft.reset();
    expect(draft.step.value).toBe(1);
    expect(draft.stepErrorKey.value).toBeNull();
    expect(draft.form.value.route).toBe("oral");
    expect(draft.isDirty.value).toBe(false);
  });

  describe("nova versão (TASK-726b)", () => {
    const source = (): NutritionalPrescription => ({
      id: 12,
      facility_id: 1,
      resident_id: 7,
      dietitian_id: 3,
      diet_type: "pureed",
      route: "nasogastric_tube",
      thickening_level: "level_2",
      caloric_target_kcal: 1500,
      hydration_target_ml: null,
      valid_from: "2026-09-01T00:00:00+00:00",
      valid_until: null,
      is_active: true,
      notes: "Fracionar as refeições.",
      created_at: "2026-09-01T10:00:00+00:00",
      meals: [
        { meal_type: "dinner", scheduled_time: "18:30:00", caregiver_instructions: null },
        {
          meal_type: "lunch",
          scheduled_time: "12:30:00",
          caregiver_instructions: "Manter sentado.",
          items: [
            { item_description: "Purê", preparation_notes: null, is_substitution: true },
          ],
        },
      ],
    });

    function filledDraft() {
      const draft = mountDraft();
      const initial = draftFromPrescription(source(), "2026-11-26");
      draft.reset(initial);
      return { draft, initial };
    }

    function toLastStep(draft: ReturnType<typeof usePrescriptionDraft>) {
      draft.next();
      draft.next();
      draft.next();
      expect(draft.step.value).toBe(4);
    }

    it("copia a origem com vigência de hoje, horários em HH:MM e começa limpo", () => {
      const { draft } = filledDraft();
      const today = "2026-11-26";

      expect(draft.form.value).toEqual({
        valid_from: today,
        caloric_target_kcal: 1500,
        hydration_target_ml: "",
        diet_type: "pureed",
        route: "nasogastric_tube",
        thickening_level: "level_2",
        notes: "Fracionar as refeições.",
        meals: [
          {
            meal_type: "lunch",
            scheduled_time: "12:30",
            caregiver_instructions: "Manter sentado.",
            items: [{ item_description: "Purê", preparation_notes: "", is_substitution: true }],
          },
          { meal_type: "dinner", scheduled_time: "18:30", caregiver_instructions: "", items: [] },
        ],
      });
      expect(draft.isDirty.value).toBe(false);
      expect(draft.step.value).toBe(1);
    });

    it("editar deixa sujo, voltar ao valor original deixa limpo e a origem não muda", () => {
      const { draft, initial } = filledDraft();

      draft.form.value.meals[0].items[0].item_description = "Sopa";
      expect(draft.isDirty.value).toBe(true);
      expect(initial.meals[0].items[0].item_description).toBe("Purê");

      draft.form.value.meals[0].items[0].item_description = "Purê";
      expect(draft.isDirty.value).toBe(false);
    });

    it("sem alteração efetiva não monta o payload e mostra o erro da etapa", () => {
      const { draft } = filledDraft();
      toLastStep(draft);
      expect(draft.buildPayload(7)).toBeNull();
      expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.noChanges");

      // Mudanças que a normalização da API desfaz também não contam: espaços
      // nas pontas são removidos pelo `TrimStrings` antes de gravar.
      draft.form.value.caloric_target_kcal = "1500";
      draft.form.value.meals[1].caregiver_instructions = "   ";
      draft.form.value.notes = "Fracionar as refeições. ";
      draft.form.value.meals[0].caregiver_instructions = " Manter sentado.";
      draft.form.value.meals[0].items[0].preparation_notes = "  ";
      draft.form.value.meals[0].items[0].item_description = "Purê ";
      expect(draft.isDirty.value).toBe(true);
      expect(draft.buildPayload(7)).toBeNull();
      expect(draft.stepErrorKey.value).toBe("nutrition.clinical.wizard.errors.noChanges");
    });

    it("envia os textos sem os espaços das pontas, como a API grava", () => {
      const { draft } = filledDraft();
      draft.form.value.notes = "  Nova observação \n";
      draft.form.value.meals[0].caregiver_instructions = " Oferecer água. ";
      draft.form.value.meals[0].items[0].preparation_notes = " Morno ";
      toLastStep(draft);
      const payload = draft.buildPayload(7);
      expect(payload?.notes).toBe("Nova observação");
      expect(payload?.meals[0].caregiver_instructions).toBe("Oferecer água.");
      expect(payload?.meals[0].items[0].preparation_notes).toBe("Morno");
    });

    it("uma data editada conta como alteração", () => {
      const { draft } = filledDraft();
      draft.form.value.valid_from = "2026-11-20";
      toLastStep(draft);
      expect(draft.buildPayload(7)?.valid_from).toBe("2026-11-20");
    });

    it("mudar só a meta calórica mantém as observações da origem no payload", () => {
      const { draft } = filledDraft();
      draft.form.value.caloric_target_kcal = 1700;
      toLastStep(draft);
      const payload = draft.buildPayload(7);
      expect(payload?.caloric_target_kcal).toBe(1700);
      expect(payload?.notes).toBe("Fracionar as refeições.");
      expect(payload?.meals.map((meal) => meal.scheduled_time)).toEqual(["12:30", "18:30"]);
    });

    it("observações vazias viram null e reset() volta à criação em branco sem a checagem", () => {
      const { draft } = filledDraft();
      draft.form.value.notes = "  ";
      toLastStep(draft);
      expect(draft.buildPayload(7)?.notes).toBeNull();

      draft.reset();
      expect(draft.form.value.notes).toBe("");
      expect(draft.form.value.meals).toEqual([]);
    });
  });
});
