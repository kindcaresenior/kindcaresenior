<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import AppModal from "@/shared/components/AppModal.vue";
import { useToast } from "@/shared/composables/useToast";
import {
  fromInputDateTime,
  periodsOverlap,
  toInputDateTime,
  validateShiftFields,
} from "../domain";
import { parseEmergencyErrors } from "../errors";
import { useEmergencyStore } from "../store";
import type { EmergencyContact, OnCallShift, OnCallShiftInput, ShiftField } from "../types";

const props = defineProps<{
  shift: OnCallShift | null;
  doctors: EmergencyContact[];
  shifts: OnCallShift[];
}>();

const emit = defineEmits<{ close: [] }>();

const store = useEmergencyStore();
const { t } = useLocale();
const translator = useTranslator();
const toast = useToast();

const form = reactive({ emergency_contact_id: null as number | null, starts_at: "", ends_at: "" });
const errors = ref<Partial<Record<ShiftField, string>>>({});
const generalError = ref<string | null>(null);
const saving = ref(false);

watch(
  () => props.shift,
  (shift) => {
    errors.value = {};
    generalError.value = null;
    if (!shift) return;
    form.emergency_contact_id = shift.emergency_contact_id;
    form.starts_at = toInputDateTime(shift.starts_at);
    form.ends_at = toInputDateTime(shift.ends_at);
  },
  { immediate: true },
);

// Um plantão antigo pode apontar para um médico que já foi removido.
const doctorMissing = computed(
  () => !!props.shift && !props.doctors.some((d) => d.id === props.shift?.emergency_contact_id),
);

function validate(shift: OnCallShift): boolean {
  const found: Partial<Record<ShiftField, string>> = {};

  for (const [field, code] of Object.entries(validateShiftFields(form))) {
    found[field as ShiftField] = t(`emergency.errors.${code}`);
  }
  if (
    !found.starts_at &&
    !found.ends_at &&
    props.shifts.some((other) => other.id !== shift.id && periodsOverlap(form, other))
  ) {
    found.starts_at = t("emergency.errors.overlap");
  }

  errors.value = found;
  return Object.keys(found).length === 0;
}

/** Só o que mudou: reenviar um médico removido seria recusado pela API. */
function changes(shift: OnCallShift): Partial<OnCallShiftInput> {
  const payload: Partial<OnCallShiftInput> = {};
  const startsAt = fromInputDateTime(form.starts_at);
  const endsAt = fromInputDateTime(form.ends_at);

  if (form.emergency_contact_id !== shift.emergency_contact_id) {
    payload.emergency_contact_id = form.emergency_contact_id as number;
  }
  if (startsAt !== shift.starts_at) payload.starts_at = startsAt;
  if (endsAt !== shift.ends_at) payload.ends_at = endsAt;

  return payload;
}

async function submit() {
  const shift = props.shift;
  if (!shift || saving.value) return;

  generalError.value = null;
  if (!validate(shift)) return;

  const payload = changes(shift);
  if (Object.keys(payload).length === 0) {
    emit("close");
    return;
  }

  saving.value = true;
  try {
    await store.updateShift(shift.id, payload);
    toast.push(t("emergency.onCall.updated"));
    emit("close");
  } catch (error) {
    const parsed = parseEmergencyErrors(translator, error, "emergency.onCall.updateError");
    errors.value = parsed.fields;
    generalError.value = parsed.general.join(" ") || null;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <AppModal :open="shift !== null" :title="t('emergency.onCall.editTitle')" @close="emit('close')">
    <form id="on-call-edit-form" class="space-y-4" novalidate @submit.prevent="submit">
      <p
        v-if="generalError"
        class="rounded-field p-3 bg-error-container text-on-error-container body-sm"
        role="alert"
        data-test="edit-error"
      >
        {{ generalError }}
      </p>

      <div>
        <label for="edit-shift-doctor" class="field-label">{{ t("emergency.onCall.doctor") }}</label>
        <select id="edit-shift-doctor" v-model.number="form.emergency_contact_id" class="field" data-test="edit-doctor">
          <option v-if="doctorMissing && shift" :value="shift.emergency_contact_id">
            {{ shift.contact_name ?? t("emergency.onCall.unknownDoctor") }}
          </option>
          <option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id">
            {{ doctor.name }}{{ doctor.crm ? ` (${doctor.crm})` : "" }}
          </option>
        </select>
        <p v-if="errors.emergency_contact_id" class="mt-1 body-sm text-error" data-test="edit-error-doctor">
          {{ errors.emergency_contact_id }}
        </p>
      </div>

      <div>
        <label for="edit-shift-start" class="field-label">{{ t("emergency.onCall.starts") }}</label>
        <input id="edit-shift-start" v-model="form.starts_at" class="field" type="datetime-local" data-test="edit-start" />
        <p v-if="errors.starts_at" class="mt-1 body-sm text-error" data-test="edit-error-start">{{ errors.starts_at }}</p>
      </div>

      <div>
        <label for="edit-shift-end" class="field-label">{{ t("emergency.onCall.ends") }}</label>
        <input id="edit-shift-end" v-model="form.ends_at" class="field" type="datetime-local" data-test="edit-end" />
        <p v-if="errors.ends_at" class="mt-1 body-sm text-error" data-test="edit-error-end">{{ errors.ends_at }}</p>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" @click="emit('close')">
        {{ t("common.actions.cancel") }}
      </button>
      <button
        type="submit"
        form="on-call-edit-form"
        class="btn-primary w-full sm:w-auto"
        :disabled="saving"
        data-test="edit-save"
      >
        {{ t(saving ? "emergency.onCall.saving" : "common.actions.save") }}
      </button>
    </template>
  </AppModal>
</template>
