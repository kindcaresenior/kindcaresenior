<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { fetchResidentEmergencyContacts } from "../api";
import ContactActions from "../components/ContactActions.vue";
import OnCallNowCard from "../components/OnCallNowCard.vue";
import SosContactRow from "../components/SosContactRow.vue";
import { CONTACT_TYPES, EMERGENCY_MANAGER_ROLES, PUBLIC_EMERGENCY_NUMBERS } from "../constants";
import { countContactsByType, digitsOnly, otherSosContacts, primaryAmbulance, telHref } from "../domain";
import { emergencyErrorMessage } from "../errors";
import { useEmergencyStore } from "../store";
import type { ContactTypeFilter, ResidentEmergencyContact } from "../types";

const store = useEmergencyStore();
const { t } = useLocale();
const { hasRole } = usePermission();
const filter = ref<ContactTypeFilter>("all");
const search = ref("");
const selectedResident = ref<ResidentEmergencyContact | null>(null);
const generalTypes = CONTACT_TYPES.filter((type) => type !== "family");
const filters: ContactTypeFilter[] = ["all", ...generalTypes];
const residents = ref<ResidentEmergencyContact[]>([]);
const residentsLoading = ref(true);
const residentsError = ref<string | null>(null);
const translator = useTranslator();
const [samu, ...publicSupportNumbers] = PUBLIC_EMERGENCY_NUMBERS;
const ambulance = computed(() => primaryAmbulance(store.contacts));
const others = computed(() => otherSosContacts(store.contacts, ambulance.value?.id ?? null, store.currentShift?.emergency_contact_id ?? null));
const contactsAvailable = computed(() => !store.contactsLoading && !store.contactsError);
const counts = computed(() => countContactsByType(others.value));
const visible = computed(() => others.value.filter((contact) =>
  filter.value === "all" || contact.type === filter.value,
));

const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
async function searchResidents(query: string) {
  const term = normalize(query);
  return residents.value.filter((resident) => normalize(resident.name).includes(term));
}

const selectedContacts = computed(() => {
  const resident = selectedResident.value;
  if (!resident) return null;

  const contacts = contactsAvailable.value
    ? store.contacts.filter((contact) => contact.resident_id === resident.id)
    : [];
  const name = resident.emergency_contact_name?.trim();
  const phone = digitsOnly(resident.emergency_contact_phone);
  const isDuplicate = (contact: typeof contacts[number]) =>
    !!name && !!phone && normalize(contact.name) === normalize(name) && digitsOnly(contact.phone) === phone;
  return {
    additional: contacts.filter((contact) => !isDuplicate(contact)),
    primary: name && phone ? {
      name,
      phone,
      whatsapp: contacts.find((contact) => isDuplicate(contact) && contact.whatsapp)?.whatsapp ?? null,
      type: "family" as const,
      sos_priority: 1 as const,
      resident_id: resident.id,
    } : null,
  };
});

function residentDetails(resident: ResidentEmergencyContact) {
  return [
    resident.room ? t("emergency.form.residentRoom", { room: resident.room }) : null,
    resident.age !== null ? t("emergency.sos.residentAge", { count: resident.age }) : null,
  ].filter(Boolean).join(" · ");
}

function updateResidentSearch(value: string) {
  search.value = value;
  selectedResident.value = null;
}

function selectResident(option: unknown) {
  selectedResident.value = residents.value.find((resident) => resident === option) ?? null;
}

async function loadResidentContacts() {
  residentsLoading.value = true;
  residentsError.value = null;
  try {
    residents.value = await fetchResidentEmergencyContacts();
  } catch (error) {
    residentsError.value = emergencyErrorMessage(translator, error, "emergency.sos.residentContactsError");
  } finally {
    residentsLoading.value = false;
  }
}

onMounted(() => {
  store.loadContacts();
  store.loadOnCallSummary();
  loadResidentContacts();
});
</script>
<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-8 space-y-4 sm:space-y-6" data-test="emergency-sos">
    <header class="flex items-center justify-between gap-3"><div><h1 class="headline-lg text-on-surface">{{ t("emergency.sos.title") }}</h1><p class="body-md text-on-surface-variant mt-1">{{ t("emergency.sos.subtitle") }}</p></div><span class="material-symbols-outlined w-11 h-11 shrink-0 rounded-full bg-error-container text-error flex items-center justify-center" aria-hidden="true">e911_emergency</span></header>
    <OnCallNowCard :current="store.currentShift" :upcoming="store.upcomingShifts" :loading="store.onCallLoading" :error="store.onCallError" hide-empty @retry="store.loadOnCallSummary" />
    <section class="rounded-xl bg-surface-container-lowest shadow-soft p-4 space-y-3" data-test="primary-ambulance">
      <h2 class="label-md uppercase tracking-wide text-error flex items-center gap-2"><span class="material-symbols-outlined" aria-hidden="true">ambulance</span>{{ t("emergency.sos.ambulance") }}</h2>
      <div v-if="store.contactsLoading" aria-busy="true" class="h-20 rounded-xl bg-surface-container-high animate-pulse" />
      <div v-else-if="store.contactsError" role="alert"><p>{{ store.contactsError }}</p><button class="btn-secondary min-h-11" @click="store.loadContacts">{{ t("common.actions.retry") }}</button></div>
      <template v-else-if="ambulance">
        <h3 class="font-bold break-words">{{ ambulance.name }}</h3><p>{{ t(`emergency.priorities.${ambulance.sos_priority}`) }}</p>
        <p v-if="ambulance.response_time_notes" class="break-words">{{ t("emergency.contacts.responseTime") }}: {{ ambulance.response_time_notes }}</p>
        <p v-if="ambulance.contract_notes" class="break-words">{{ t("emergency.contacts.contract") }}: {{ ambulance.contract_notes }}</p>
        <ContactActions :name="ambulance.name" :phone="ambulance.phone" :whatsapp="ambulance.whatsapp" />
      </template>
      <template v-else><p>{{ t("emergency.sos.noAmbulance") }}</p><RouterLink v-if="hasRole(EMERGENCY_MANAGER_ROLES)" :to="{ name: 'emergency-contact-new' }" class="btn-secondary min-h-11">{{ t("emergency.contacts.new") }}</RouterLink></template>
    </section>
    <section :aria-label="t('emergency.sos.publicNumbers')" class="space-y-2">
      <article class="rounded-xl bg-secondary-container p-4 text-white shadow-soft">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="label-md uppercase tracking-wider">{{ t("emergency.sos.samuCategory") }}</p>
            <h2 class="headline-lg mt-1 tabular-nums text-white">{{ t("emergency.sos.samu") }} {{ samu.number }}</h2>
          </div>
          <span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-on-secondary/15" aria-hidden="true">
            <span class="material-symbols-outlined text-2xl">{{ samu.icon }}</span>
          </span>
        </div>
        <p class="body-sm mt-1">{{ t("emergency.sos.samuDescription") }}</p>
        <a
          :href="telHref(samu.number)"
          :aria-label="t('emergency.actions.callName', { name: `${t('emergency.sos.samu')} ${samu.number}` })"
          class="focus-ring mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-surface px-3 font-bold text-secondary shadow-sm"
          data-test="public-192"
        >
          <span class="material-symbols-outlined" aria-hidden="true">call</span>
          {{ t("emergency.actions.call") }}
        </a>
      </article>
      <div class="grid grid-cols-2 gap-2">
        <a
          v-for="item in publicSupportNumbers"
          :key="item.number"
          :href="telHref(item.number)"
          class="focus-ring flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-bold shadow-soft"
          :class="item.key === 'firefighters' ? 'bg-secondary-container text-white' : 'bg-surface-container-highest text-on-surface'"
          :data-test="`public-${item.number}`"
        >
          <span class="material-symbols-outlined shrink-0 text-xl" aria-hidden="true">{{ item.icon }}</span>
          <span>{{ t(`emergency.sos.${item.key}`) }} {{ item.number }}</span>
        </a>
      </div>
    </section>
    <section class="space-y-3"><div class="flex flex-wrap justify-between gap-3"><h2 class="title-sm">{{ t("emergency.sos.otherContacts") }}</h2><RouterLink :to="{ name: 'emergency-contacts' }" class="min-h-11 inline-flex items-center text-primary underline">{{ t("emergency.sos.viewAll") }}</RouterLink></div>
      <div v-if="store.contactsLoading" aria-busy="true" class="h-20 rounded-xl bg-surface-container-high animate-pulse" />
      <div v-else-if="store.contactsError" role="alert"><p>{{ store.contactsError }}</p><button class="btn-secondary min-h-11" @click="store.loadContacts">{{ t("common.actions.retry") }}</button></div>
      <div v-if="contactsAvailable" class="flex flex-wrap gap-2" role="group" :aria-label="t('emergency.filters.label')">
        <button
          v-for="item in filters"
          :key="item"
          type="button"
          class="min-h-11 px-4 rounded-full border border-outline-variant"
          :class="filter === item ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'"
          :aria-pressed="filter === item"
          @click="filter = item"
        >{{ t(`emergency.filters.${item}`) }} ({{ counts[item] }})</button>
      </div>
      <template v-if="contactsAvailable">
        <SosContactRow v-for="contact in visible" :key="contact.id" :contact="contact" />
        <p v-if="!visible.length" data-test="other-contacts-empty">{{ t(filter === "all" ? "emergency.sos.noOtherContacts" : "emergency.contacts.emptyFiltered") }}</p>
      </template>
    </section>
    <section class="rounded-xl bg-surface-container-lowest p-4 shadow-soft space-y-3" data-test="resident-contact-search">
      <h2 class="title-sm">{{ t("emergency.sos.familyContacts") }}</h2>
      <div v-if="residentsLoading" aria-busy="true" class="h-12 rounded-xl bg-surface-container-high animate-pulse" />
      <div v-else-if="residentsError" role="alert">
        <p>{{ residentsError }}</p>
        <button type="button" class="btn-secondary min-h-11" @click="loadResidentContacts">{{ t("common.actions.retry") }}</button>
      </div>
      <AutocompleteInput
        v-else
        :model-value="search"
        :search="searchResidents"
        :min-chars="3"
        :label="t('emergency.sos.familySearch')"
        option-label="name"
        option-key="id"
        @update:model-value="updateResidentSearch"
        @select="selectResident"
      >
        <template #item="{ item }">
          <span class="block text-sm text-on-surface">{{ (item as ResidentEmergencyContact).name }}</span>
          <span v-if="residentDetails(item as ResidentEmergencyContact)" class="block body-sm text-on-surface-variant" data-test="resident-option-details">{{ residentDetails(item as ResidentEmergencyContact) }}</span>
        </template>
      </AutocompleteInput>
      <template v-if="selectedContacts">
        <SosContactRow v-if="selectedContacts.primary" :contact="selectedContacts.primary" primary />
        <SosContactRow v-for="contact in selectedContacts.additional" :key="contact.id" :contact="contact" />
        <p v-if="!selectedContacts.primary && !selectedContacts.additional.length && contactsAvailable">
          {{ t("emergency.sos.noResidentContact") }}
        </p>
      </template>
    </section>
  </section>
</template>
