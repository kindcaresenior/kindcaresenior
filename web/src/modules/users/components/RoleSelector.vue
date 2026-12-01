<script setup lang="ts">
import { useLocale } from "@/i18n";
import { roleLabelKey } from "@/shared/composables/usePermission";

defineProps<{ roles: string[]; modelValue: string }>();
const emit = defineEmits<{ (event: "update:modelValue", role: string): void }>();
const { t } = useLocale();
</script>

<template>
  <fieldset>
    <legend class="headline-sm font-semibold text-primary mb-4">{{ t("users.form.accessProfile") }}</legend>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label
        v-for="role in roles"
        :key="role"
        class="flex cursor-pointer rounded-lg border-2 p-4 transition-colors focus-within:ring-2 focus-within:ring-primary"
        :class="modelValue === role ? 'border-primary bg-primary/5' : 'border-outline-variant hover:bg-surface-container-low'"
      >
        <input :checked="modelValue === role" type="radio" name="role" :value="role" class="sr-only" data-test="role-option" @change="emit('update:modelValue', role)" />
        <span class="flex flex-col gap-1">
          <span class="label-md text-on-surface">{{ t(roleLabelKey(role)) }}</span>
          <span class="body-sm text-on-surface-variant">{{ t(`users.form.roleDescriptions.${role}`) }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>
