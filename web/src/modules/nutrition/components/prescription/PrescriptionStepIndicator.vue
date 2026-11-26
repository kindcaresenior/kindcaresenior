<script setup lang="ts">
import { useLocale } from "@/i18n";
import { PRESCRIPTION_STEPS } from "../../composables/usePrescriptionDraft";

defineProps<{ step: number }>();
const emit = defineEmits<{ goTo: [step: number] }>();
const { t } = useLocale();
</script>

<template>
  <nav class="px-5 sm:px-6 pt-4">
    <ol class="flex flex-wrap items-center gap-x-4 gap-y-2" data-test="wizard-steps">
      <li v-for="(item, index) in PRESCRIPTION_STEPS" :key="item.labelKey">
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
          @click="emit('goTo', index + 1)"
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
          total: PRESCRIPTION_STEPS.length,
        })
      }}
    </p>
  </nav>
</template>
