<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { CONTACT_TYPE_ICONS } from "../constants";
import { formatPhone } from "../domain";
import type { EmergencyContact } from "../types";
import ContactActions from "./ContactActions.vue";
const props = defineProps<{
  contact: Pick<EmergencyContact, "name" | "type" | "sos_priority" | "resident_id" | "phone" | "whatsapp">;
  primary?: boolean;
}>();
const { t } = useLocale();
const typeKey = computed(() =>
  props.contact.type === "on_call_doctor" && props.contact.resident_id !== null
    ? "emergency.sos.privateDoctor"
    : `emergency.types.${props.contact.type}`,
);
</script>
<template>
  <article class="rounded-xl border border-outline-variant bg-surface-container-lowest p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 shadow-soft" data-test="sos-contact">
    <div class="min-w-0">
      <p class="font-bold break-words"><span class="material-symbols-outlined align-middle" aria-hidden="true">{{ CONTACT_TYPE_ICONS[contact.type] }}</span> {{ contact.name }}</p>
      <p class="body-sm text-on-surface-variant">
        {{ primary ? t("emergency.sos.primaryResidentContact") : t(typeKey) + " · " + t(`emergency.priorities.${contact.sos_priority}`) }}
      </p>
      <p v-if="contact.resident_id !== null" class="body-sm break-words">
        {{ t("emergency.contacts.linked") }}
      </p>
      <p class="tabular-nums">{{ formatPhone(contact.phone) }}</p>
    </div>
    <ContactActions :name="contact.name" :phone="contact.phone" :whatsapp="contact.whatsapp" />
  </article>
</template>
