<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import type { EmergencyContact, ShiftDraft, ShiftField, ShiftFieldErrors } from "../types";
import { useEmergencyFormat } from "../useEmergencyFormat";

const props = defineProps<{
  draft: ShiftDraft;
  number: number;
  doctors: EmergencyContact[];
  errors: ShiftFieldErrors;
  serverErrors: Partial<Record<ShiftField, string>>;
}>();

const emit = defineEmits<{
  update: [field: ShiftField, value: string | number | null];
  remove: [];
}>();

const { t } = useLocale();
const { duration } = useEmergencyFormat();

const durationLabel = computed(() => duration(props.draft));

function message(field: ShiftField): string {
  const server = props.serverErrors[field];
  if (server) return server;
  const code = props.errors[field];
  return code ? t(`emergency.errors.${code}`) : "";
}

const fieldId = (field: string) => `draft-${props.draft.key}-${field}`;
</script>

<template>
  <li
    class="rounded-xl border border-outline-variant/40 bg-surface-container-low p-3 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_5rem_2.75rem] md:items-start md:gap-3 space-y-3 md:space-y-0"
    :aria-label="t('emergency.onCall.draftLabel', { number })"
    data-test="draft-row"
  >
    <div class="min-w-0">
      <label :for="fieldId('doctor')" class="field-label">{{ t("emergency.onCall.doctor") }}</label>
      <select
        :id="fieldId('doctor')"
        class="field"
        :value="draft.emergency_contact_id ?? ''"
        :aria-invalid="!!message('emergency_contact_id')"
        data-test="draft-doctor"
        @change="emit('update', 'emergency_contact_id', Number(($event.target as HTMLSelectElement).value) || null)"
      >
        <option value="">{{ t("emergency.onCall.selectDoctor") }}</option>
        <option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id">
          {{ doctor.name }}{{ doctor.crm ? ` (${doctor.crm})` : "" }}
        </option>
      </select>
      <p v-if="message('emergency_contact_id')" class="mt-1 body-sm text-error" data-test="draft-error-doctor">
        {{ message("emergency_contact_id") }}
      </p>
    </div>

    <div class="min-w-0">
      <label :for="fieldId('start')" class="field-label">{{ t("emergency.onCall.starts") }}</label>
      <input
        :id="fieldId('start')"
        class="field min-w-0"
        type="datetime-local"
        :value="draft.starts_at"
        :aria-invalid="!!message('starts_at')"
        data-test="draft-start"
        @input="emit('update', 'starts_at', ($event.target as HTMLInputElement).value)"
      />
      <p v-if="message('starts_at')" class="mt-1 body-sm text-error" data-test="draft-error-start">
        {{ message("starts_at") }}
      </p>
    </div>

    <div class="min-w-0">
      <label :for="fieldId('end')" class="field-label">{{ t("emergency.onCall.ends") }}</label>
      <input
        :id="fieldId('end')"
        class="field min-w-0"
        type="datetime-local"
        :value="draft.ends_at"
        :aria-invalid="!!message('ends_at')"
        data-test="draft-end"
        @input="emit('update', 'ends_at', ($event.target as HTMLInputElement).value)"
      />
      <p v-if="message('ends_at')" class="mt-1 body-sm text-error" data-test="draft-error-end">
        {{ message("ends_at") }}
      </p>
    </div>

    <div class="flex items-center justify-between md:block">
      <p class="field-label md:mb-3">{{ t("emergency.onCall.duration") }}</p>
      <p class="text-sm font-semibold text-on-surface tabular-nums" data-test="draft-duration">{{ durationLabel }}</p>
    </div>

    <button
      type="button"
      class="w-full h-11 md:w-11 md:mt-6 inline-flex items-center justify-center rounded-field text-error hover:bg-error-container"
      :aria-label="t('emergency.onCall.removeDraft', { number })"
      data-test="draft-remove"
      @click="emit('remove')"
    >
      <span class="material-symbols-outlined" aria-hidden="true">delete</span>
    </button>
  </li>
</template>
