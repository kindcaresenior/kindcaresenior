<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { CONTACT_TYPE_ICONS } from "../constants";
import { formatPhone, hasContactDetails } from "../domain";
import type { EmergencyContact } from "../types";
import ContactActions from "./ContactActions.vue";

const props = defineProps<{
  contact: EmergencyContact;
  canManage: boolean;
}>();

const emit = defineEmits<{ delete: [contact: EmergencyContact] }>();

const { t } = useLocale();

const details = computed(() =>
  [
    { labelKey: "emergency.contacts.email", value: props.contact.email },
    { labelKey: "emergency.contacts.responseTime", value: props.contact.response_time_notes },
    { labelKey: "emergency.contacts.contract", value: props.contact.contract_notes },
    { labelKey: "emergency.contacts.notes", value: props.contact.operational_notes },
  ].filter((item) => item.value),
);
</script>

<template>
  <article
    class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-soft p-4 flex flex-col gap-4 min-w-0"
    data-test="contact-card"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="badge badge-muted gap-1">
          <span class="material-symbols-outlined text-sm" aria-hidden="true">
            {{ CONTACT_TYPE_ICONS[contact.type] }}
          </span>
          {{ t(`emergency.types.${contact.type}`) }}
        </span>
        <span class="badge badge-warning">{{ t(`emergency.priorities.${contact.sos_priority}`) }}</span>
        <span v-if="contact.resident_id !== null" class="badge badge-success" data-test="linked-badge">
          {{ t("emergency.contacts.linked") }}
        </span>
      </div>

      <div v-if="canManage" class="flex shrink-0" data-test="contact-manage">
        <RouterLink
          :to="{ name: 'emergency-contact-edit', params: { id: contact.id } }"
          class="w-11 h-11 inline-flex items-center justify-center rounded-field text-on-surface-variant hover:bg-surface-container"
          :aria-label="t('emergency.actions.editName', { name: contact.name })"
          data-test="edit-contact"
        >
          <span class="material-symbols-outlined" aria-hidden="true">edit</span>
        </RouterLink>
        <button
          type="button"
          class="w-11 h-11 inline-flex items-center justify-center rounded-field text-error hover:bg-error-container"
          :aria-label="t('emergency.actions.deleteName', { name: contact.name })"
          data-test="delete-contact"
          @click="emit('delete', contact)"
        >
          <span class="material-symbols-outlined" aria-hidden="true">delete</span>
        </button>
      </div>
    </div>

    <div class="min-w-0">
      <h3 class="title-sm text-on-surface break-words" data-test="contact-name">{{ contact.name }}</h3>
      <p v-if="contact.crm" class="body-sm text-on-surface-variant break-words">
        {{ t("emergency.contacts.crm", { crm: contact.crm }) }}
        <template v-if="contact.medical_specialty"> · {{ contact.medical_specialty }}</template>
      </p>
      <p class="body-md text-on-surface mt-2 tabular-nums" data-test="contact-phone">
        {{ formatPhone(contact.phone) }}
      </p>
    </div>

    <details v-if="hasContactDetails(contact)" class="group" data-test="contact-details">
      <summary
        class="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-primary"
      >
        {{ t("emergency.contacts.details") }}
        <span class="material-symbols-outlined group-open:rotate-180 transition-transform" aria-hidden="true">
          expand_more
        </span>
      </summary>
      <dl class="space-y-2 pt-1">
        <div v-for="item in details" :key="item.labelKey">
          <dt class="text-xs font-semibold text-on-surface-variant">{{ t(item.labelKey) }}</dt>
          <dd class="body-sm text-on-surface break-words whitespace-pre-line">{{ item.value }}</dd>
        </div>
      </dl>
    </details>

    <ContactActions
      class="mt-auto"
      :name="contact.name"
      :phone="contact.phone"
      :whatsapp="contact.whatsapp"
    />
  </article>
</template>
