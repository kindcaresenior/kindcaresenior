<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { getResident, listResidents, type Resident } from "@/modules/residentes/api";
import AppTextField from "@/shared/components/AppTextField.vue";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { useToast } from "@/shared/composables/useToast";
import {
  createEmergencyContact,
  fetchEmergencyContact,
  updateEmergencyContact,
} from "../api";
import { CONTACT_TYPE_ICONS, CONTACT_TYPES, SOS_PRIORITIES } from "../constants";
import {
  contactToForm,
  emergencyPhoneMask,
  emptyContactForm,
  toContactPayload,
  validateContactForm,
} from "../domain";
import { emergencyErrorMessage, parseEmergencyErrors } from "../errors";

const route = useRoute();
const router = useRouter();
const { t } = useLocale();
const translator = useTranslator();
const toast = useToast();

const contactId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEdit = computed(() => contactId.value !== null);

const form = ref(emptyContactForm());
const fieldErrors = ref<Record<string, string>>({});
const generalError = ref<string | null>(null);
const loadError = ref<string | null>(null);
const loading = ref(false);
const saving = ref(false);
const detailsOpen = ref(false);

const residentQuery = ref("");
const residentLabel = ref("");

const isDoctor = computed(() => form.value.type === "on_call_doctor");
const isFamily = computed(() => form.value.type === "family");
const whatsappValue = computed(() => (form.value.same_as_phone ? form.value.phone : form.value.whatsapp));

async function load() {
  if (contactId.value === null) return;

  loading.value = true;
  loadError.value = null;
  try {
    const contact = await fetchEmergencyContact(contactId.value);
    form.value = contactToForm(contact);
    detailsOpen.value = Boolean(
      contact.email ||
        contact.response_time_notes ||
        contact.contract_notes ||
        contact.operational_notes,
    );

    if (contact.resident_id !== null) {
      residentLabel.value = await getResident(contact.resident_id)
        .then((resident) => resident.name)
        .catch(() => t("emergency.form.residentSaved"));
      residentQuery.value = residentLabel.value;
    }
  } catch (error) {
    loadError.value = emergencyErrorMessage(translator, error, "emergency.form.loadError");
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function searchResidents(search: string): Promise<Resident[]> {
  const result = await listResidents(1, { search });
  return result.data;
}

function onResidentQuery(value: string) {
  residentQuery.value = value;
  // Texto alterado deixa de representar o residente escolhido.
  if (value !== residentLabel.value) {
    form.value.resident_id = null;
    residentLabel.value = "";
  }
}

function onResidentSelect(item: unknown) {
  const resident = item as Resident;
  form.value.resident_id = resident.id;
  residentLabel.value = resident.name;
  residentQuery.value = resident.name;
  delete fieldErrors.value.resident_id;
}

function useAllResidents() {
  form.value.resident_id = null;
  residentLabel.value = "";
  residentQuery.value = "";
}

function validate(): boolean {
  const errors: Record<string, string> = {};

  for (const [field, code] of Object.entries(validateContactForm(form.value))) {
    errors[field] = t(`emergency.errors.${code}`);
  }
  if (residentQuery.value.trim() && form.value.resident_id === null) {
    errors.resident_id = t("emergency.errors.residentSelect");
  }

  fieldErrors.value = errors;
  return Object.keys(errors).length === 0;
}

const DETAIL_FIELDS = ["email", "response_time_notes", "contract_notes", "operational_notes"];

async function submit() {
  if (saving.value) return;

  generalError.value = null;
  if (!validate()) {
    generalError.value = t("emergency.form.summaryError");
    detailsOpen.value ||= DETAIL_FIELDS.some((field) => fieldErrors.value[field]);
    return;
  }

  saving.value = true;
  try {
    const payload = toContactPayload(form.value);
    if (contactId.value === null) await createEmergencyContact(payload);
    else await updateEmergencyContact(contactId.value, payload);

    toast.push(t(isEdit.value ? "emergency.form.updated" : "emergency.form.created"));
    await router.push({ name: "emergency-contacts" });
  } catch (error) {
    const parsed = parseEmergencyErrors(translator, error, "emergency.form.saveError");
    fieldErrors.value = parsed.fields;
    generalError.value =
      parsed.general.join(" ") ||
      (Object.keys(parsed.fields).length > 0 ? t("emergency.form.summaryError") : null);
    detailsOpen.value ||= DETAIL_FIELDS.some((field) => parsed.fields[field]);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="emergency-contact-form">
    <header>
      <nav class="body-sm text-on-surface-variant" :aria-label="t('emergency.form.breadcrumb')">
        <RouterLink :to="{ name: 'emergency-contacts' }" class="text-primary hover:underline">
          {{ t("emergency.contacts.title") }}
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span>{{ t(isEdit ? "common.actions.edit" : "emergency.contacts.new") }}</span>
      </nav>
      <h1 class="headline-lg text-on-surface mt-2">
        {{ t(isEdit ? "emergency.form.editTitle" : "emergency.form.newTitle") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.form.subtitle") }}</p>
    </header>

    <div v-if="loading" class="h-96 rounded-xl bg-surface-container-high animate-pulse" aria-busy="true" data-test="form-loading" />

    <div
      v-else-if="loadError"
      class="rounded-xl p-4 bg-error-container text-on-error-container space-y-3"
      role="alert"
      data-test="form-load-error"
    >
      <p class="body-md">{{ loadError }}</p>
      <button type="button" class="btn-secondary" data-test="form-retry" @click="load">
        {{ t("common.actions.retry") }}
      </button>
    </div>

    <form v-else class="space-y-6" novalidate @submit.prevent="submit">
      <p
        v-if="generalError"
        class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
        role="alert"
        data-test="form-error"
      >
        {{ generalError }}
      </p>

      <fieldset>
        <legend class="field-label">{{ t("emergency.form.type") }} <span class="text-error">*</span></legend>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label
            v-for="type in CONTACT_TYPES"
            :key="type"
            class="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center text-sm font-semibold focus-within:ring-2 focus-within:ring-primary"
            :class="form.type === type ? 'border-primary bg-primary/5 text-primary' : 'border-outline-variant text-on-surface-variant'"
          >
            <input v-model="form.type" class="sr-only" type="radio" name="type" :value="type" :data-test="`type-${type}`" />
            <span class="material-symbols-outlined" aria-hidden="true">{{ CONTACT_TYPE_ICONS[type] }}</span>
            {{ t(`emergency.types.${type}`) }}
          </label>
        </div>
        <p v-if="fieldErrors.type" class="mt-1 body-sm text-error" data-test="error-type">{{ fieldErrors.type }}</p>
      </fieldset>

      <fieldset v-if="isDoctor" class="rounded-xl bg-surface-container-low p-4 grid grid-cols-1 sm:grid-cols-2 gap-4" data-test="doctor-fields">
        <legend class="sr-only">{{ t("emergency.form.doctorData") }}</legend>
        <AppTextField
          id="contact-crm"
          v-model="form.crm"
          :label="t('emergency.form.crm')"
          :placeholder="t('emergency.form.crmPlaceholder')"
          required
          maxlength="20"
          :error="fieldErrors.crm"
          data-test="input-crm"
        />
        <AppTextField
          id="contact-specialty"
          v-model="form.medical_specialty"
          :label="t('emergency.form.specialty')"
          :placeholder="t('emergency.form.specialtyPlaceholder')"
          maxlength="255"
          :error="fieldErrors.medical_specialty"
          data-test="input-specialty"
        />
      </fieldset>

      <AppTextField
        id="contact-name"
        v-model="form.name"
        :label="t('emergency.form.name')"
        :placeholder="t('emergency.form.namePlaceholder')"
        required
        maxlength="255"
        :error="fieldErrors.name"
        data-test="input-name"
      />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <AppTextField
            id="contact-phone"
            v-model="form.phone"
            :label="t('emergency.form.phone')"
            type="tel"
            inputmode="tel"
            icon="call"
            :placeholder="t('emergency.form.phonePlaceholder')"
            :mask="emergencyPhoneMask"
            required
            :error="fieldErrors.phone"
            data-test="input-phone"
          />
          <p class="body-sm text-on-surface-variant mt-1">{{ t("emergency.form.phoneHint") }}</p>
        </div>
        <div>
          <AppTextField
            id="contact-whatsapp"
            :model-value="whatsappValue"
            :label="t('emergency.form.whatsapp')"
            type="tel"
            inputmode="tel"
            icon="chat"
            :placeholder="t('emergency.form.phonePlaceholder')"
            :mask="emergencyPhoneMask"
            :disabled="form.same_as_phone"
            :error="fieldErrors.whatsapp"
            data-test="input-whatsapp"
            @update:model-value="form.whatsapp = $event"
          />
          <label class="mt-1 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-on-surface">
            <input v-model="form.same_as_phone" type="checkbox" class="h-5 w-5 accent-primary" data-test="same-as-phone" />
            {{ t("emergency.form.sameAsPhone") }}
          </label>
        </div>
      </div>

      <div data-test="resident-field">
        <p class="field-label">
          {{ t(isFamily ? "emergency.form.resident" : "emergency.form.residentLink") }}
          <span v-if="isFamily" class="text-error">*</span>
        </p>
        <AutocompleteInput
          :model-value="residentQuery"
          :search="searchResidents"
          option-label="name"
          option-key="id"
          :placeholder="t('emergency.form.residentPlaceholder')"
          :empty-text="t('emergency.form.residentEmpty')"
          @update:model-value="onResidentQuery"
          @select="onResidentSelect"
        >
          <template #item="{ item }">
            <span class="text-sm text-on-surface">
              {{ (item as Resident).name }}
              <span v-if="(item as Resident).room" class="text-on-surface-variant">
                · {{ t("emergency.form.residentRoom", { room: (item as Resident).room ?? "" }) }}
              </span>
            </span>
          </template>
        </AutocompleteInput>
        <p v-if="fieldErrors.resident_id" class="mt-1 body-sm text-error" data-test="error-resident">
          {{ fieldErrors.resident_id }}
        </p>
        <template v-if="!isFamily">
          <p v-if="form.resident_id === null" class="body-sm text-on-surface-variant mt-1" data-test="all-residents">
            <strong>{{ t("emergency.form.allResidents") }}.</strong>
            {{ t("emergency.form.allResidentsHint") }}
          </p>
          <button
            v-else
            type="button"
            class="mt-1 min-h-11 text-sm font-semibold text-primary hover:underline"
            data-test="use-all-residents"
            @click="useAllResidents"
          >
            {{ t("emergency.form.useAllResidents") }}
          </button>
        </template>
      </div>

      <fieldset>
        <legend class="field-label">{{ t("emergency.form.priority") }} <span class="text-error">*</span></legend>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label
            v-for="priority in SOS_PRIORITIES"
            :key="priority"
            class="flex min-h-16 cursor-pointer flex-col justify-center rounded-xl border-2 p-3 focus-within:ring-2 focus-within:ring-primary"
            :class="form.sos_priority === priority ? 'border-primary bg-primary/5' : 'border-outline-variant'"
          >
            <input v-model="form.sos_priority" class="sr-only" type="radio" name="sos_priority" :value="priority" :data-test="`priority-${priority}`" />
            <span class="text-sm font-semibold text-on-surface">{{ t(`emergency.priorities.${priority}`) }}</span>
            <span class="text-xs text-on-surface-variant">{{ t(`emergency.priorityHints.${priority}`) }}</span>
          </label>
        </div>
        <p v-if="fieldErrors.sos_priority" class="mt-1 body-sm text-error" data-test="error-priority">
          {{ fieldErrors.sos_priority }}
        </p>
      </fieldset>

      <details
        class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4"
        :open="detailsOpen"
        data-test="form-details"
        @toggle="detailsOpen = ($event.target as HTMLDetailsElement).open"
      >
        <summary class="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-on-surface">
          {{ t("emergency.form.details") }}
        </summary>
        <div class="space-y-4 pt-3">
          <AppTextField
            id="contact-email"
            v-model="form.email"
            :label="t('emergency.form.email')"
            type="email"
            inputmode="email"
            maxlength="255"
            :error="fieldErrors.email"
            data-test="input-email"
          />
          <AppTextField
            id="contact-response-time"
            v-model="form.response_time_notes"
            :label="t('emergency.form.responseTime')"
            :placeholder="t('emergency.form.responseTimePlaceholder')"
            maxlength="2000"
            :error="fieldErrors.response_time_notes"
            data-test="input-response-time"
          />
          <AppTextField
            id="contact-contract"
            v-model="form.contract_notes"
            :label="t('emergency.form.contract')"
            maxlength="2000"
            :error="fieldErrors.contract_notes"
            data-test="input-contract"
          />
          <div>
            <label for="contact-notes" class="field-label">{{ t("emergency.form.notes") }}</label>
            <textarea
              id="contact-notes"
              v-model="form.operational_notes"
              class="field"
              rows="3"
              maxlength="2000"
              :aria-invalid="!!fieldErrors.operational_notes"
              data-test="input-notes"
            />
            <p v-if="fieldErrors.operational_notes" class="mt-1 body-sm text-error">
              {{ fieldErrors.operational_notes }}
            </p>
          </div>
        </div>
      </details>

      <div class="flex flex-col-reverse sm:flex-row justify-end gap-3">
        <RouterLink :to="{ name: 'emergency-contacts' }" class="btn-secondary">
          {{ t("common.actions.cancel") }}
        </RouterLink>
        <button type="submit" class="btn-primary" :disabled="saving" data-test="save-contact">
          <span class="material-symbols-outlined" aria-hidden="true">save</span>
          {{ t(saving ? "emergency.form.saving" : "emergency.form.save") }}
        </button>
      </div>
    </form>
  </section>
</template>
