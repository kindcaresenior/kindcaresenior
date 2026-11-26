<script setup lang="ts">
import { useLocale } from "@/i18n";
import { PRESCRIPTION_STEPS } from "../../composables/usePrescriptionDraft";

defineProps<{ step: number }>();
const emit = defineEmits<{ goTo: [step: number] }>();
const { t } = useLocale();
</script>

<template>
  <!-- `@container`: the labels depend on the width of the card, not of the
       window (the open sidebar narrows the card even on desktop). Number and
       label side by side would need ~670 px of card, more than the ~630 px left
       at 1024 px with the sidebar open; with the label UNDER its number each
       step is only as wide as its label (~530 px for the four, pt-BR), so from
       `@xl` (36rem of card) the four steps fit in one row, each label on a
       single line. Below that: numbers only, current label under the row. -->
  <nav
    class="@container px-4 sm:px-6 pt-4"
    :aria-label="t('nutrition.clinical.wizard.stepsNav')"
  >
    <ol
      class="flex flex-nowrap items-start gap-2 @xl:justify-between"
      data-test="wizard-steps"
    >
      <li
        v-for="(item, index) in PRESCRIPTION_STEPS"
        :key="item.labelKey"
        class="shrink-0"
      >
        <button
          type="button"
          class="flex flex-col items-center gap-1 rounded-lg p-1 focus-ring"
          :class="
            index + 1 === step
              ? 'text-primary'
              : index + 1 < step
                ? 'text-on-surface-variant hover:text-on-surface'
                : 'text-outline cursor-not-allowed'
          "
          :data-test="`wizard-step-${index + 1}`"
          :aria-current="index + 1 === step ? 'step' : undefined"
          :aria-label="t(item.labelKey)"
          :disabled="index + 1 > step"
          @click="emit('goTo', index + 1)"
        >
          <span
            aria-hidden="true"
            class="flex shrink-0 items-center justify-center w-8 h-8 rounded-full text-sm font-semibold border-2"
            :class="
              index + 1 === step
                ? 'border-primary bg-primary/10 text-primary'
                : index + 1 < step
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant text-outline'
            "
          >
            {{ index + 1 }}
          </span>
          <span
            aria-hidden="true"
            class="label-sm whitespace-nowrap hidden @xl:block"
          >
            {{ t(item.labelKey) }}
          </span>
        </button>
      </li>
    </ol>
    <!-- Narrower cards (phone): only the numbers fit, so the current step's
         label goes under the row, in full. Screen readers get every label from
         the button's `aria-label`. -->
    <p
      class="@xl:hidden mt-2 body-sm font-medium text-primary"
      aria-hidden="true"
      data-test="wizard-current-step-label"
    >
      {{ t(PRESCRIPTION_STEPS[step - 1].labelKey) }}
    </p>
    <p
      class="sr-only"
      role="status"
      aria-live="polite"
      data-test="wizard-step-indicator"
    >
      {{
        t("nutrition.clinical.wizard.stepIndicator", {
          current: step,
          total: PRESCRIPTION_STEPS.length,
        })
      }}
    </p>
  </nav>
</template>
