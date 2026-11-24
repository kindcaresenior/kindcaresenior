<script setup lang="ts">
import { useLocale } from "@/i18n";
import {
  CONSCIOUSNESS_LEVELS,
  GENERAL_CONDITIONS,
  type ConsciousnessLevel,
  type GeneralCondition,
} from "../domain/note-format";
import { CONSCIOUSNESS_LABEL_KEYS, GENERAL_CONDITION_LABEL_KEYS } from "../domain/labels";

// Estado geral e nível de consciência: chips de toque único, sem seleção
// inicial. Tocar de novo no chip selecionado desmarca (nunca se inventa valor).
const props = withDefaults(defineProps<{ disabled?: boolean; idPrefix?: string }>(), {
  disabled: false,
  idPrefix: "assessment",
});

const generalCondition = defineModel<GeneralCondition | null>("generalCondition", { default: null });
const consciousness = defineModel<ConsciousnessLevel | null>("consciousness", { default: null });

const { t } = useLocale();

const chipClass = (selected: boolean) =>
  selected
    ? "bg-primary text-on-primary border-primary"
    : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:bg-surface-variant";
</script>

<template>
  <div class="space-y-4" data-test="assessment-chips">
    <div role="group" :aria-labelledby="`${props.idPrefix}-general-label`">
      <p :id="`${props.idPrefix}-general-label`" class="block label-md font-semibold text-on-surface mb-1.5">
        {{ t("nursingNotes.generalCondition.label") }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="value in GENERAL_CONDITIONS"
          :key="value"
          type="button"
          class="min-h-11 px-3.5 rounded-full border text-sm font-medium transition-colors disabled:opacity-60"
          :class="chipClass(generalCondition === value)"
          :aria-pressed="generalCondition === value"
          :disabled="disabled"
          :data-test="`chip-general-${value}`"
          @click="generalCondition = generalCondition === value ? null : value"
        >
          {{ t(GENERAL_CONDITION_LABEL_KEYS[value]) }}
        </button>
      </div>
    </div>

    <div role="group" :aria-labelledby="`${props.idPrefix}-consciousness-label`">
      <p :id="`${props.idPrefix}-consciousness-label`" class="block label-md font-semibold text-on-surface mb-1.5">
        {{ t("residents.nursingNotes.fields.consciousness") }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="value in CONSCIOUSNESS_LEVELS"
          :key="value"
          type="button"
          class="min-h-11 px-3.5 rounded-full border text-sm font-medium transition-colors disabled:opacity-60"
          :class="chipClass(consciousness === value)"
          :aria-pressed="consciousness === value"
          :disabled="disabled"
          :data-test="`chip-consciousness-${value}`"
          @click="consciousness = consciousness === value ? null : value"
        >
          {{ t(CONSCIOUSNESS_LABEL_KEYS[value]) }}
        </button>
      </div>
    </div>
  </div>
</template>
