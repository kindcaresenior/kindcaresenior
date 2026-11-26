import { enableAutoUnmount, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import { usePrescriptionDraft } from "../composables/usePrescriptionDraft";

enableAutoUnmount(afterEach);

function mountDraft() {
  let draft!: ReturnType<typeof usePrescriptionDraft>;
  mount({
    setup() {
      draft = usePrescriptionDraft();
      return () => null;
    },
  });
  return draft;
}

describe("usePrescriptionDraft", () => {
  it("valida data e metas na primeira etapa e limpa o erro após edição", async () => {
    const draft = mountDraft();
    const initialDate = draft.form.value.valid_from;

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
});
