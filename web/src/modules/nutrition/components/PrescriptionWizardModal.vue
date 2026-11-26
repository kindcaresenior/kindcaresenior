<script setup lang="ts">
import { onUnmounted, watch } from "vue";
import { useLocale } from "@/i18n";
import type { Resident } from "@/modules/residentes/api";
import type { NutritionalPrescription, NutritionalPrescriptionPayload } from "../api";
import { PRESCRIPTION_STEPS, usePrescriptionDraft } from "../composables/usePrescriptionDraft";
import PrescriptionTargetsStep from "./prescription/PrescriptionTargetsStep.vue";
import PrescriptionSpecificationStep from "./prescription/PrescriptionSpecificationStep.vue";
import PrescriptionScheduleStep from "./prescription/PrescriptionScheduleStep.vue";
import PrescriptionItemsStep from "./prescription/PrescriptionItemsStep.vue";
import PrescriptionStepIndicator from "./prescription/PrescriptionStepIndicator.vue";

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

const {
  form,
  step,
  stepErrorKey,
  reset,
  next,
  back,
  goTo,
  addMeal,
  removeMeal,
  addItem,
  removeItem,
  buildPayload,
} = usePrescriptionDraft();

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) reset();
  },
);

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

function close() {
  if (!props.submitting) {
    emit("close");
  }
}

function submit() {
  if (!props.resident || props.submitting) return;

  const payload = buildPayload(props.resident.id);
  if (payload) emit("submit", payload);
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

      <PrescriptionStepIndicator :step="step" @go-to="goTo" />

      <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
        <div
          v-if="stepErrorKey"
          class="rounded-lg bg-error-container text-on-error-container body-sm p-3 mb-4"
          role="alert"
          data-test="wizard-step-error"
        >
          {{ t(stepErrorKey) }}
        </div>

        <PrescriptionTargetsStep
          v-if="step === 1"
          v-model="form"
          :birth-date="resident?.birth_date"
          :active-prescription="activePrescription"
        />
        <PrescriptionSpecificationStep v-else-if="step === 2" v-model="form" />
        <PrescriptionScheduleStep
          v-else-if="step === 3"
          v-model="form"
          @add-meal="addMeal"
          @remove-meal="removeMeal"
        />
        <PrescriptionItemsStep
          v-else
          v-model="form"
          @add-item="addItem"
          @remove-item="removeItem"
        />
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
          v-if="step < PRESCRIPTION_STEPS.length"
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
