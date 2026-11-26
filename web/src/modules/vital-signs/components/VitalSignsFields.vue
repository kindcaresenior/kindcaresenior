<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import {
  VITAL_SIGN_DISPLAY_ORDER,
  VITAL_SIGN_FIELDS,
  VITAL_SIGN_FIELD_DISPLAY_KEY,
  type VitalSignDisplayKey,
  type VitalSignField,
  type VitalSignsForm,
} from "../domain/fields";

const props = withDefaults(
  defineProps<{
    modelValue: VitalSignsForm;
    /** Mensagens JÁ traduzidas, por campo. */
    errors?: Partial<Record<VitalSignField, string>>;
    placeholders?: Record<VitalSignField, string>;
    disabled?: boolean;
    idPrefix?: string;
    /** Inputs maiores, para uso com o dedo (formulário rápido no celular). */
    large?: boolean;
  }>(),
  { errors: () => ({}), disabled: false, idPrefix: "vital", large: false },
);

const emit = defineEmits<{ "update:modelValue": [value: VitalSignsForm] }>();

const { t } = useLocale();
const root = ref<HTMLElement | null>(null);

// Uma célula por item de exibição: a pressão arterial agrupa sistólica e
// diastólica ("120 / 80"); os demais itens têm um campo só. Seis células
// fecham a grade sem sobra (2 colunas no celular, 3 a partir de `sm`).
const cells = computed(() =>
  VITAL_SIGN_DISPLAY_ORDER.map((key) => ({
    key,
    fields: VITAL_SIGN_FIELDS.filter((field) => VITAL_SIGN_FIELD_DISPLAY_KEY[field] === key),
  })),
);

const inputId = (field: VitalSignField) => `${props.idPrefix}-${field}`;
const labelId = (key: VitalSignDisplayKey) => `${props.idPrefix}-${key}-label`;
const errorId = (key: VitalSignDisplayKey) => `${props.idPrefix}-${key}-error`;

// Temperatura é decimal; os demais sinais são inteiros.
const inputMode = (field: VitalSignField) => (field === "temperature" ? "decimal" : "numeric");

// Erros da célula sem repetição (sistólica e diastólica podem ter o mesmo texto).
const cellErrors = (fields: VitalSignField[]): string[] => [
  ...new Set(fields.map((field) => props.errors[field]).filter((message): message is string => !!message)),
];

const update = (field: VitalSignField, event: Event) => {
  emit("update:modelValue", {
    ...props.modelValue,
    [field]: (event.target as HTMLInputElement).value,
  });
};

const focusField = (field: VitalSignField) => {
  root.value?.querySelector<HTMLInputElement>(`#${inputId(field)}`)?.focus();
};

defineExpose({ focusField });
</script>

<template>
  <div
    ref="root"
    class="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3"
    data-test="vital-signs-fields"
  >
    <div
      v-for="cell in cells"
      :key="cell.key"
      role="group"
      :aria-labelledby="labelId(cell.key)"
      class="min-w-0"
      :data-test="`vital-cell-${cell.key}`"
    >
      <component
        :is="cell.fields.length === 1 ? 'label' : 'span'"
        :id="labelId(cell.key)"
        :for="cell.fields.length === 1 ? inputId(cell.fields[0]) : undefined"
        class="flex items-baseline gap-1 mb-1 text-xs font-medium text-on-surface-variant whitespace-nowrap overflow-hidden"
        :title="t(`vitalSigns.labels.${cell.key}`)"
      >
        <span aria-hidden="true">{{ t(`vitalSigns.abbreviations.${cell.key}`) }}</span>
        <span class="sr-only">{{ t(`vitalSigns.labels.${cell.key}`) }}</span>
        <span class="text-outline truncate">{{ t(`vitalSigns.units.${cell.key}`) }}</span>
      </component>

      <div class="flex items-center gap-1.5">
        <template v-for="(field, index) in cell.fields" :key="field">
          <span
            v-if="index > 0"
            class="text-on-surface-variant font-medium"
            aria-hidden="true"
          >/</span>
          <input
            :id="inputId(field)"
            :value="modelValue[field]"
            :placeholder="placeholders?.[field]"
            class="w-full min-w-0 bg-surface-container-lowest border rounded-lg text-on-surface text-center placeholder:text-on-surface-variant/70 focus:placeholder:text-transparent focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            :class="[
              errors[field] ? 'border-error' : 'border-outline-variant/30',
              large ? 'px-1 py-2 min-h-12 body-md tabular-nums' : 'px-3 py-2 body-sm',
            ]"
            type="text"
            :inputmode="inputMode(field)"
            autocomplete="off"
            :disabled="disabled"
            :aria-label="cell.fields.length > 1 ? t(`vitalSigns.fields.${field}`) : undefined"
            :aria-invalid="errors[field] ? 'true' : undefined"
            :aria-describedby="errors[field] ? errorId(cell.key) : undefined"
            :data-test="`vital-${field}`"
            @input="update(field, $event)"
          />
        </template>
      </div>

      <p
        v-if="cellErrors(cell.fields).length"
        :id="errorId(cell.key)"
        class="mt-1 text-[11px] font-medium text-error"
        :data-test="`vital-error-${cell.key}`"
      >
        {{ cellErrors(cell.fields).join(" ") }}
      </p>
    </div>
  </div>
</template>
