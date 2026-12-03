<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale, useTranslator, type Locale } from "@/i18n";
import { usePermission } from "@/shared/composables/usePermission";
import { translateValidationMessage } from "@/shared/errors";
import ChangePasswordCard from "./components/ChangePasswordCard.vue";
import SessionsCard from "./components/SessionsCard.vue";
import { getSettings, updateSettings, type SystemSettings as Settings } from "./api";

const { t, locale, locales, setLocale } = useLocale();
// Everyone gets the language card; only the admin reads and edits the global
// parameters (the API refuses them to other roles).
const { isAdmin } = usePermission();
const translator = useTranslator();
const fieldErrors = ref<Partial<Record<keyof Settings, string>>>({});
const settings = ref<Settings | null>(null);
const savedSettings = ref<Settings | null>(null);
const busy = ref(false);
const error = ref(false);
const saved = ref(false);
const sessionsCard = ref<InstanceType<typeof SessionsCard> | null>(null);
const timezones = [
  "America/Sao_Paulo", "America/Manaus", "America/Cuiaba", "America/Belem",
  "America/Recife", "America/Noronha", "America/Rio_Branco",
];
const dirty = computed(() => JSON.stringify(settings.value) !== JSON.stringify(savedSettings.value));

function applySettings(value: Settings) {
  settings.value = { ...value };
  savedSettings.value = { ...value };
}

function chooseLocale(code: Locale) {
  setLocale(code);
}

onMounted(async () => {
  if (!isAdmin.value) return;
  try {
    applySettings(await getSettings());
  } catch {
    error.value = true;
  }
});

function discard() {
  if (savedSettings.value) settings.value = { ...savedSettings.value };
  saved.value = false;
  error.value = false;
  fieldErrors.value = {};
}

/** 422 → one translated message per field; anything else → the generic banner. */
function readFieldErrors(err: unknown): boolean {
  const response = (err as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } })
    .response;
  if (response?.status !== 422 || !response.data?.errors) return false;
  const mapped: Partial<Record<keyof Settings, string>> = {};
  for (const [field, messages] of Object.entries(response.data.errors)) {
    mapped[field as keyof Settings] = translateValidationMessage(translator, field, messages[0]);
  }
  fieldErrors.value = mapped;
  return Object.keys(mapped).length > 0;
}

async function save() {
  busy.value = true;
  error.value = false;
  saved.value = false;
  fieldErrors.value = {};
  try {
    if (settings.value) applySettings(await updateSettings(settings.value));
    saved.value = true;
  } catch (err) {
    if (!readFieldErrors(err)) error.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
    <header class="border-b border-outline-variant/50 pb-5 mb-6">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="headline-lg text-on-surface">{{ t("settings.title") }}</h1>
        <span v-if="isAdmin" class="rounded-md border border-outline-variant/60 bg-surface-container px-2.5 py-1 label-sm text-on-surface-variant">
          {{ t("settings.global") }}
        </span>
      </div>
      <p class="body-md text-on-surface-variant mt-2">
        {{ isAdmin ? t("settings.description") : t("settings.personalDescription") }}
      </p>
    </header>

    <section
      aria-labelledby="language-settings-title"
      data-test="language-card"
      class="mb-6 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-6 shadow-[var(--shadow-soft)]"
    >
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/30 pb-4">
        <div class="flex items-start gap-3">
          <span aria-hidden="true" class="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/10 text-primary">language</span>
          <div>
            <h2 id="language-settings-title" class="headline-md text-on-surface">{{ t("settings.language") }}</h2>
            <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.languageDescription") }}</p>
          </div>
        </div>
        <span class="rounded-md bg-surface-container px-2 py-1 label-sm text-on-surface-variant">{{ t("settings.personal") }}</span>
      </div>
      <fieldset class="pt-6">
        <legend class="sr-only">{{ t("settings.language") }}</legend>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            v-for="option in locales"
            :key="option.code"
            :data-test="`locale-option-${option.code}`"
            class="flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-primary"
            :class="
              locale === option.code
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-outline-variant/50 text-on-surface hover:bg-surface-container'
            "
          >
            <input
              type="radio"
              name="locale"
              class="sr-only"
              :value="option.code"
              :checked="locale === option.code"
              @change="chooseLocale(option.code)"
            />
            <span aria-hidden="true" class="material-symbols-outlined">{{
              locale === option.code ? "radio_button_checked" : "radio_button_unchecked"
            }}</span>
            <span class="label-md">{{ option.label }}</span>
          </label>
        </div>
        <p class="mt-4 body-sm text-on-surface-variant">{{ t("settings.languageHelp") }}</p>
      </fieldset>
    </section>

    <!-- Changing the password ends the other sessions: refresh the list. -->
    <ChangePasswordCard @changed="sessionsCard?.reload()" />

    <SessionsCard ref="sessionsCard" />

    <template v-if="isAdmin">
    <p v-if="error" role="alert" class="rounded-xl bg-error-container text-on-error-container p-4 mb-6 body-sm">{{ t("settings.error") }}</p>
    <p v-if="saved" role="status" class="rounded-xl bg-primary-container/10 text-primary p-4 mb-6 body-sm">{{ t("settings.saved") }}</p>

    <form v-if="settings" data-test="settings-form" class="space-y-6" @submit.prevent="save">
      <section aria-labelledby="medication-settings-title" class="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-6 shadow-[var(--shadow-soft)]">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div class="flex items-start gap-3">
            <span aria-hidden="true" class="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/10 text-primary">medication</span>
            <div>
              <h2 id="medication-settings-title" class="headline-md text-on-surface">{{ t("settings.medication") }}</h2>
              <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.medicationDescription") }}</p>
            </div>
          </div>
          <span class="rounded-md bg-tertiary-fixed px-2 py-1 label-sm text-on-tertiary-fixed-variant">{{ t("settings.clinical") }}</span>
        </div>
        <div class="grid grid-cols-1 gap-5 pt-6 md:grid-cols-2">
          <div>
            <label for="medication-early" class="label-md text-on-surface block mb-2">{{ t("settings.early") }}</label>
            <input id="medication-early" v-model.number="settings.medication_early_minutes" class="field w-full" type="number" min="0" max="1440" required :aria-invalid="!!fieldErrors.medication_early_minutes" aria-describedby="medication-early-error" />
            <p v-if="fieldErrors.medication_early_minutes" id="medication-early-error" role="alert" class="body-sm text-error mt-2" data-test="error-medication_early_minutes">{{ fieldErrors.medication_early_minutes }}</p>
            <p class="body-sm text-on-surface-variant mt-2">{{ t("settings.earlyHelp") }}</p>
          </div>
          <div>
            <label for="medication-late" class="label-md text-on-surface block mb-2">{{ t("settings.late") }}</label>
            <input id="medication-late" v-model.number="settings.medication_late_minutes" class="field w-full" type="number" min="0" max="1440" required :aria-invalid="!!fieldErrors.medication_late_minutes" aria-describedby="medication-late-error" />
            <p v-if="fieldErrors.medication_late_minutes" id="medication-late-error" role="alert" class="body-sm text-error mt-2" data-test="error-medication_late_minutes">{{ fieldErrors.medication_late_minutes }}</p>
            <p class="body-sm text-on-surface-variant mt-2">{{ t("settings.lateHelp") }}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="regional-settings-title" class="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-6 shadow-[var(--shadow-soft)]">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/30 pb-4">
          <div class="flex items-start gap-3">
            <span aria-hidden="true" class="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/10 text-primary">public</span>
            <div>
              <h2 id="regional-settings-title" class="headline-md text-on-surface">{{ t("settings.facility") }}</h2>
              <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.regionalDescription") }}</p>
            </div>
          </div>
          <span class="rounded-md bg-primary-container/10 px-2 py-1 label-sm text-primary">{{ t("settings.iana") }}</span>
        </div>
        <div class="pt-6">
          <div class="max-w-md">
            <label for="default-timezone" class="label-md text-on-surface block mb-2">{{ t("settings.timezone") }}</label>
            <input id="default-timezone" v-model="settings.default_timezone" list="timezone-options" class="field w-full" required :aria-invalid="!!fieldErrors.default_timezone" aria-describedby="default-timezone-error" />
            <p v-if="fieldErrors.default_timezone" id="default-timezone-error" role="alert" class="body-sm text-error mt-2" data-test="error-default_timezone">{{ fieldErrors.default_timezone }}</p>
            <datalist id="timezone-options">
              <option v-for="zone in timezones" :key="zone" :value="zone" />
            </datalist>
          </div>
          <p class="mt-5 flex items-start gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-low p-3 body-sm text-on-surface-variant">
            <span aria-hidden="true" class="material-symbols-outlined text-lg">info</span>
            {{ t("settings.timezoneHelp") }}
          </p>
        </div>
      </section>

      <div class="flex flex-col-reverse gap-3 border-t border-outline-variant/50 pt-5 sm:flex-row sm:justify-end">
        <button type="button" data-test="settings-discard" class="btn-secondary" :disabled="busy || !dirty" @click="discard">{{ t("settings.discard") }}</button>
        <button class="btn-primary flex items-center justify-center gap-2" :disabled="busy" type="submit">
          <span aria-hidden="true" class="material-symbols-outlined text-lg">check</span>
          {{ t("settings.save") }}
        </button>
      </div>
    </form>
    </template>
  </div>
</template>
