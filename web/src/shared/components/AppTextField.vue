<script setup lang="ts">
import { computed } from "vue";
import type { FactoryOpts } from "imask";
import { vMask } from "@/shared/directives/mask";

interface Props {
  /** Id do input — usado no `for` do label e como base do id do erro. */
  id: string;
  label: string;
  modelValue?: string;
  type?: string;
  /** Nome do ícone Material Symbols (ex.: "person"). Vazio = sem ícone. */
  icon?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string;
  autocomplete?: string;
  inputmode?: "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
  autofocus?: boolean;
  minlength?: string;
  maxlength?: string;
  /** Opções de máscara (IMask) — vazio deixa o campo sem máscara. */
  mask?: FactoryOpts;
  /** `data-test` do input; o elemento de erro deriva `error-*`. */
  dataTest?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  type: "text",
  icon: "",
  placeholder: "",
  required: false,
  disabled: false,
  readOnly: false,
  error: "",
  autocomplete: "",
  autofocus: false,
  minlength: "",
  maxlength: "",
  dataTest: "",
});

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const value = computed({
  get: () => props.modelValue,
  set: (newValue: string) => emit("update:modelValue", newValue),
});

const errorId = computed(() => `${props.id}-error`);
const errorTest = computed(() =>
  props.dataTest ? props.dataTest.replace(/^input-/, "error-") : "",
);
</script>

<template>
  <div class="space-y-1.5">
    <label :for="id" class="block text-xs font-bold text-on-surface">
      {{ label }} <span v-if="required" class="text-error">*</span>
    </label>

    <!-- A linha interativa é um container próprio: o ícone é centralizado por
         flex APENAS aqui, então label, required e erro nunca influenciam o
         alinhamento vertical. As classes são próprias (não reutilizam os
         utilitários globais `form-field`/`form-icon`) para que nada do
         style.css vaze para este componente. -->
    <div
      class="field-box"
      :class="{
        'field-box--error': !!error,
        'field-box--disabled': disabled,
      }"
    >
      <span v-if="icon" class="field-icon material-symbols-outlined" aria-hidden="true">
        {{ icon }}
      </span>

      <slot>
        <input
          :id="id"
          v-model="value"
          v-mask="mask"
          :type="type"
          class="field-input"
          :class="{ 'field-input--icon': !!icon }"
          :placeholder="placeholder"
          :disabled="disabled"
          :readonly="readOnly"
          :autocomplete="autocomplete || undefined"
          :inputmode="inputmode || undefined"
          :autofocus="autofocus || undefined"
          :minlength="minlength || undefined"
          :maxlength="maxlength || undefined"
          :aria-invalid="!!error"
          :aria-describedby="error ? errorId : undefined"
          :data-test="dataTest || undefined"
        />
      </slot>
    </div>

    <p
      v-if="error"
      :id="errorId"
      class="mt-1 body-sm text-error"
      :data-test="errorTest || undefined"
    >
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.field-box {
  display: flex;
  align-items: center;
  width: 100%;
  border: 1px solid var(--color-outline-variant);
  border-radius: var(--radius-field);
  background-color: var(--color-surface-input);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.field-box:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.field-box--error {
  border-color: var(--color-error);
}

.field-box--error:focus-within {
  border-color: var(--color-error);
  box-shadow: 0 0 0 1px var(--color-error);
}

.field-box--disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.field-icon {
  width: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  align-self: stretch;
  pointer-events: none;
  font-size: 1.125rem;
  line-height: 1;
  color: color-mix(in srgb, var(--color-on-surface-variant) 70%, transparent);
}

.field-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  padding: 0.625rem 0.75rem;
  font-family: var(--font-sans);
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--color-on-surface);
}

.field-input::placeholder {
  color: var(--color-outline);
}

.field-input--icon {
  padding-left: 0;
}

.field-input:disabled {
  cursor: not-allowed;
}
</style>
