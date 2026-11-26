<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import ContactCard from "../components/ContactCard.vue";
import EmergencyTabs from "../components/EmergencyTabs.vue";
import OnCallNowCard from "../components/OnCallNowCard.vue";
import { CONTACT_TYPES, EMERGENCY_MANAGER_ROLES } from "../constants";
import { useEmergencyStore } from "../store";
import type { ContactScopeFilter, ContactTypeFilter, EmergencyContact } from "../types";

const store = useEmergencyStore();
const { t } = useLocale();
const { hasRole } = usePermission();
const toast = useToast();

const canManage = computed(() => hasRole(EMERGENCY_MANAGER_ROLES));
const typeFilters: ContactTypeFilter[] = ["all", ...CONTACT_TYPES];
const scopeFilters: ContactScopeFilter[] = ["all", "general", "linked"];

const pendingDelete = ref<EmergencyContact | null>(null);
const deleting = ref(false);

onMounted(() => {
  store.clearContactFilters();
  store.loadContacts();
  store.loadOnCallSummary();
});

async function confirmDelete() {
  const contact = pendingDelete.value;
  if (!contact || deleting.value) return;

  deleting.value = true;
  const error = await store.removeContact(contact.id);
  deleting.value = false;
  pendingDelete.value = null;

  toast.push(error ?? t("emergency.contacts.deleted"), error ? "error" : "success");
}
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="emergency-contacts">
    <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <h1 class="headline-lg text-on-surface">{{ t("emergency.contacts.title") }}</h1>
        <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.contacts.subtitle") }}</p>
      </div>
      <RouterLink
        v-if="canManage"
        :to="{ name: 'emergency-contact-new' }"
        class="btn-primary"
        data-test="new-contact"
      >
        <span class="material-symbols-outlined" aria-hidden="true">add</span>
        {{ t("emergency.contacts.new") }}
      </RouterLink>
    </header>

    <EmergencyTabs active="contacts" />

    <OnCallNowCard
      :current="store.currentShift"
      :upcoming="store.upcomingShifts"
      :loading="store.onCallLoading"
      :error="store.onCallError"
      @retry="store.loadOnCallSummary"
    />

    <div v-if="store.contactsLoading" class="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true" data-test="contacts-loading">
      <div v-for="n in 4" :key="n" class="h-48 rounded-xl bg-surface-container-high animate-pulse" />
    </div>

    <div
      v-else-if="store.contactsError"
      class="rounded-xl p-4 bg-error-container text-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      role="alert"
      data-test="contacts-error"
    >
      <p class="body-md">{{ store.contactsError }}</p>
      <button type="button" class="btn-secondary" data-test="contacts-retry" @click="store.loadContacts">
        {{ t("common.actions.retry") }}
      </button>
    </div>

    <div
      v-else-if="store.contacts.length === 0"
      class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-8 text-center"
      data-test="contacts-empty"
    >
      <span class="material-symbols-outlined text-4xl text-outline" aria-hidden="true">contact_phone</span>
      <h2 class="title-sm text-on-surface mt-2">{{ t("emergency.contacts.empty") }}</h2>
      <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.contacts.emptyHint") }}</p>
      <RouterLink v-if="canManage" :to="{ name: 'emergency-contact-new' }" class="btn-primary mt-4">
        {{ t("emergency.contacts.new") }}
      </RouterLink>
    </div>

    <template v-else>
      <div class="space-y-3">
        <div class="flex flex-wrap gap-2" role="group" :aria-label="t('emergency.filters.label')">
          <button
            v-for="filter in typeFilters"
            :key="filter"
            type="button"
            class="min-h-11 px-3 rounded-full border text-sm font-semibold transition-colors"
            :class="
              store.typeFilter === filter
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
            "
            :aria-pressed="store.typeFilter === filter"
            :data-test="`filter-${filter}`"
            @click="store.typeFilter = filter"
          >
            {{ t(`emergency.filters.${filter}`) }} ({{ store.contactCounts[filter] }})
          </button>
        </div>

        <div class="flex flex-wrap gap-2" role="group" :aria-label="t('emergency.scopes.label')">
          <button
            v-for="scope in scopeFilters"
            :key="scope"
            type="button"
            class="min-h-11 px-3 rounded-field text-sm font-semibold transition-colors"
            :class="
              store.scopeFilter === scope
                ? 'bg-surface-container-high text-on-surface'
                : 'text-on-surface-variant hover:bg-surface-container-low'
            "
            :aria-pressed="store.scopeFilter === scope"
            :data-test="`scope-${scope}`"
            @click="store.scopeFilter = scope"
          >
            {{ t(`emergency.scopes.${scope}`) }}
          </button>
        </div>
      </div>

      <div
        v-if="store.visibleContacts.length === 0"
        class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-8 text-center"
        data-test="contacts-no-match"
      >
        <p class="body-md text-on-surface-variant">{{ t("emergency.contacts.emptyFiltered") }}</p>
        <button type="button" class="btn-secondary mt-4" @click="store.clearContactFilters">
          {{ t("emergency.contacts.clearFilters") }}
        </button>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ContactCard
          v-for="contact in store.visibleContacts"
          :key="contact.id"
          :contact="contact"
          :can-manage="canManage"
          @delete="pendingDelete = $event"
        />
      </div>
    </template>

    <AppConfirmDialog
      :open="pendingDelete !== null"
      :title="t('emergency.contacts.deleteTitle')"
      :message="t('emergency.contacts.deleteMessage', { name: pendingDelete?.name ?? '' })"
      :confirm-text="t('common.actions.delete')"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    />
  </section>
</template>
