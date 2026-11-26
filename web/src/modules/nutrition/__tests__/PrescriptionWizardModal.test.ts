import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { setTestLocale } from "@/test/i18n";
import type { Resident } from "@/modules/residentes/api";
import type { NutritionalPrescription } from "../api";

import PrescriptionWizardModal from "../components/PrescriptionWizardModal.vue";

const resident: Resident = {
  id: 7,
  name: "João Silva",
  birth_date: "1948-03-12",
  cpf: null,
  admission_date: "2025-06-01",
  discharge_date: null,
  room: "204-A",
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
};

const activePrescription: NutritionalPrescription = {
  id: 12,
  facility_id: 1,
  resident_id: 7,
  dietitian_id: 3,
  diet_type: "pureed",
  route: "oral",
  thickening_level: "level_2",
  caloric_target_kcal: 1500,
  hydration_target_ml: 1600,
  valid_from: "2026-09-01T00:00:00.000000Z",
  valid_until: null,
  is_active: true,
  notes: null,
  created_at: "2026-09-01T10:00:00.000000Z",
};

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const mountWizard = (options: { open?: boolean } = {}) =>
  mount(PrescriptionWizardModal, {
    props: {
      open: options.open ?? true,
      resident,
      activePrescription: null,
      submitting: false,
    },
  });

describe("PrescriptionWizardModal", () => {
  it("não renderiza nada enquanto o modal está fechado", () => {
    const wrapper = mountWizard({ open: false });

    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(
      false,
    );
  });

  it("navega pelas 4 etapas e volta pela anterior", async () => {
    const wrapper = mountWizard();

    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='wizard-step-indicator']").text(),
    ).toContain("Etapa 1 de 4");

    // Etapa 1: valid_from já vem com hoje e metas são opcionais → avança.
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-2']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='wizard-step-indicator']").text(),
    ).toContain("Etapa 2 de 4");

    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-3']").exists()).toBe(true);

    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-0']").setValue("12:30");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-4']").exists()).toBe(true);
    expect(wrapper.find("[data-test='wizard-save']").exists()).toBe(true);

    // Voltar pela etapa anterior preserva o preenchimento.
    await wrapper.find("[data-test='wizard-back']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-3']").exists()).toBe(true);
    expect(
      (wrapper.find("[data-test='meal-type-0']").element as HTMLSelectElement)
        .value,
    ).toBe("lunch");
  });

  it("remove somente a refeição escolhida e preserva os dados da outra", async () => {
    const wrapper = mountWizard();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("breakfast");
    await wrapper.find("[data-test='meal-time-0']").setValue("08:00");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-1']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-1']").setValue("12:30");

    const removeButtons = wrapper.findAll("[data-test^='remove-meal-']");
    expect(removeButtons[0].classes()).toContain("btn");
    expect(removeButtons[0].classes()).not.toContain("btn-tertiary");
    await removeButtons[0].trigger("click");

    expect(wrapper.findAll("[data-test='meal-row']")).toHaveLength(1);
    expect(
      (wrapper.find("[data-test='meal-type-0']").element as HTMLSelectElement)
        .value,
    ).toBe("lunch");
    expect(
      (wrapper.find("[data-test='meal-time-0']").element as HTMLInputElement)
        .value,
    ).toBe("12:30");
  });

  it("remove somente o item escolhido e preserva a descrição restante", async () => {
    const wrapper = mountWizard();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-0']").setValue("12:30");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-item-0']").trigger("click");
    await wrapper
      .find("[data-test='item-description-0-0']")
      .setValue("Purê de abóbora");
    await wrapper.find("[data-test='add-item-0']").trigger("click");
    await wrapper
      .find("[data-test='item-description-0-1']")
      .setValue("Frango desfiado");

    const removeButtons = wrapper.findAll("[data-test^='remove-item-']");
    expect(removeButtons[0].classes()).toContain("btn");
    expect(removeButtons[0].classes()).not.toContain("btn-tertiary");
    await removeButtons[0].trigger("click");

    expect(wrapper.findAll("[data-test^='item-row-']")).toHaveLength(1);
    expect(
      (
        wrapper.find("[data-test='item-description-0-0']")
          .element as HTMLInputElement
      ).value,
    ).toBe("Frango desfiado");
  });

  it("traduz o erro da etapa no idioma atual, mesmo após trocar o idioma", async () => {
    const wrapper = mountWizard();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "Selecione o tipo de dieta.",
    );

    setTestLocale("en");
    await nextTick();
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "Select the diet type.",
    );
  });

  it("impede avançar a etapa 2 com o tipo de dieta vazio", async () => {
    const wrapper = mountWizard();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-2']").exists()).toBe(true);

    await wrapper.find("[data-test='wizard-next']").trigger("click");

    const error = wrapper.find("[data-test='wizard-step-error']");
    expect(error.exists()).toBe(true);
    expect(error.text()).toBe("Selecione o tipo de dieta.");
    expect(wrapper.find("[data-test='wizard-panel-2']").exists()).toBe(true);
  });

  it("rejeita metas negativas e sem refeições no cronograma", async () => {
    const wrapper = mountWizard();

    await wrapper
      .find("[data-test='field-caloric']")
      .setValue("-100");
    await wrapper.find("[data-test='wizard-next']").trigger("click");

    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toContain(
      "inteiros maiores ou iguais a zero",
    );

    // Corrige a meta e segue: etapa 3 sem refeição também bloqueia.
    await wrapper.find("[data-test='field-caloric']").setValue("1800");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='wizard-next']").trigger("click");

    expect(wrapper.find("[data-test='wizard-panel-3']").exists()).toBe(true);
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "Adicione pelo menos uma refeição ao cronograma.",
    );
  });

  it("emite o payload JSON aninhado completo ao salvar", async () => {
    const wrapper = mountWizard();

    await wrapper.find("[data-test='field-caloric']").setValue(1800);
    await wrapper.find("[data-test='field-hydration']").setValue(2000);
    await wrapper.find("[data-test='wizard-next']").trigger("click");

    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='field-thickening']").setValue("level_1");
    await wrapper.find("[data-test='wizard-next']").trigger("click");

    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-0']").setValue("12:30");
    await wrapper
      .find("[data-test='meal-instructions-0']")
      .setValue("Postura 90 graus");
    await wrapper.find("[data-test='wizard-next']").trigger("click");

    await wrapper.find("[data-test='add-item-0']").trigger("click");
    await wrapper
      .find("[data-test='item-description-0-0']")
      .setValue("Purê de mandioquinha");
    await wrapper
      .find("[data-test='item-notes-0-0']")
      .setValue("Cozinhar até ficar macio");
    await wrapper
      .find("[data-test='item-substitution-0-0']")
      .setValue(true);

    await wrapper.find("[data-test='wizard-save']").trigger("click");

    const emitted = wrapper.emitted("submit");
    expect(emitted).toHaveLength(1);
    expect(emitted![0][0]).toEqual({
      resident_id: 7,
      diet_type: "soft",
      route: "oral",
      thickening_level: "level_1",
      caloric_target_kcal: 1800,
      hydration_target_ml: 2000,
      valid_from: todayIso(),
      meals: [
        {
          meal_type: "lunch",
          scheduled_time: "12:30",
          caregiver_instructions: "Postura 90 graus",
          items: [
            {
              item_description: "Purê de mandioquinha",
              preparation_notes: "Cozinhar até ficar macio",
              is_substitution: true,
            },
          ],
        },
      ],
    });
  });

  it("não descarta o rascunho com Esc enquanto a confirmação está aberta (locked)", async () => {
    const wrapper = mountWizard({ open: false });
    // Abre como na view (transição false -> true registra o listener de Esc).
    await wrapper.setProps({ open: true });

    // Pai exibindo a confirmação de encerramento por cima: o Esc fecha SÓ o
    // diálogo de cima; o rascunho do wizard precisa sobreviver.
    await wrapper.setProps({ locked: true });
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(wrapper.emitted("close")).toBeUndefined();

    await wrapper.setProps({ locked: false });
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("mostra o contexto da prescrição que será encerrada no passo 1", () => {
    const wrapper = mount(PrescriptionWizardModal, {
      props: { open: true, resident, activePrescription, submitting: false },
    });

    const context = wrapper.find("[data-test='wizard-context']");
    expect(context.exists()).toBe(true);
    expect(context.text()).toContain("Purê");
    expect(context.text()).toContain("1500 kcal · 1600 ml");
    expect(
      wrapper.find("[data-test='context-will-close']").exists(),
    ).toBe(true);
  });
});
