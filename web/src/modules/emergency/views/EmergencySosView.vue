<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useLocale } from "@/i18n";
import ContactCard from "../components/ContactCard.vue";
import OnCallNowCard from "../components/OnCallNowCard.vue";
import { contactsByPriority } from "../domain";
import { useEmergencyStore } from "../store";

const store = useEmergencyStore();
const { t } = useLocale();

const groups = computed(() => contactsByPriority(store.contacts));

onMounted(() => {
  store.loadContacts();
  store.loadOnCallSummary();
});
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="emergency-sos">
    <header>
      <h1 class="headline-lg text-on-surface">{{ t("emergency.sos.title") }}</h1>
      <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.sos.subtitle") }}</p>
    </header>

    <OnCallNowCard
      :current="store.currentShift"
      :upcoming="store.upcomingShifts"
      :loading="store.onCallLoading"
      :error="store.onCallError"
      @retry="store.loadOnCallSummary"
    />

    <div v-if="store.contactsLoading" class="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true" data-test="sos-loading">
      <div v-for="n in 4" :key="n" class="h-48 rounded-xl bg-surface-container-high animate-pulse" />
    </div>

    <div
      v-else-if="store.contactsError"
      class="rounded-xl p-4 bg-error-container text-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      role="alert"
      data-test="sos-error"
    >
      <p class="body-md">{{ store.contactsError }}</p>
      <button type="button" class="btn-secondary" data-test="sos-retry" @click="store.loadContacts">
        {{ t("common.actions.retry") }}
      </button>
    </div>

    <div
      v-else-if="groups.length === 0"
      class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-8 text-center"
      data-test="sos-empty"
    >
      <span class="material-symbols-outlined text-4xl text-outline" aria-hidden="true">contact_phone</span>
      <h2 class="title-sm text-on-surface mt-2">{{ t("emergency.contacts.empty") }}</h2>
      <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.contacts.emptyHint") }}</p>
    </div>

    <section
      v-for="group in groups"
      v-else
      :key="group.priority"
      class="space-y-3"
      :data-test="`sos-priority-${group.priority}`"
    >
      <div>
        <h2 class="title-sm text-on-surface">{{ t(`emergency.priorities.${group.priority}`) }}</h2>
        <p class="body-sm text-on-surface-variant">{{ t(`emergency.priorityHints.${group.priority}`) }}</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ContactCard
          v-for="contact in group.contacts"
          :key="contact.id"
          :contact="contact"
          :can-manage="false"
        />
      </div>
    </section>
  </section>
</template>
