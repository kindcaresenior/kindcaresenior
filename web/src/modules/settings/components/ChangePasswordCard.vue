<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { changeOwnPassword, type ChangePasswordPayload } from "../api";

type Field = keyof ChangePasswordPayload;

const { t } = useLocale();
const translator = useTranslator();

const fields: { name: Field; label: string; autocomplete: string; help?: string }[] = [
  { name: "current_password", label: "settings.password.current", autocomplete: "current-password" },
  { name: "password", label: "settings.password.new", autocomplete: "new-password", help: "settings.password.newHelp" },
  { name: "password_confirmation", label: "settings.password.confirm", autocomplete: "new-password" },
];

const emptyForm = (): ChangePasswordPayload => ({
  current_password: "",
  password: "",
  password_confirmation: "",
});

const form = reactive(emptyForm());
const fieldErrors = ref<Partial<Record<Field, string>>>({});
const error = ref("");
const saved = ref(false);
const busy = ref(false);
const visible = reactive<Partial<Record<Field, boolean>>>({});

// Checked here while typing: the API reports it under `password`, not the confirmation.
const mismatch = computed(() => form.password_confirmation !== "" && form.password !== form.password_confirmation);
const canSubmit = computed(() => !busy.value && form.password !== "" && form.password === form.password_confirmation);

function errorOf(name: Field): string | undefined {
  if (name === "password_confirmation" && mismatch.value) return t("settings.password.mismatch");
  return fieldErrors.value[name];
}

/** 422 → one translated message per field; anything else → the card banner. */
function readError(err: unknown) {
  const response = (err as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } })
    .response;
  const errors = response?.status === 422 ? response.data?.errors : undefined;
  for (const { name } of fields) {
    const message = errors?.[name]?.[0];
    if (message) fieldErrors.value[name] = translateValidationMessage(translator, name, message);
  }
  if (Object.keys(fieldErrors.value).length === 0) {
    error.value = extractApiErrorLocalized(translator, err, "settings.password.error");
  }
}

async function submit() {
  if (!canSubmit.value) return;
  error.value = "";
  saved.value = false;
  fieldErrors.value = {};
  busy.value = true;
  try {
    await changeOwnPassword({ ...form });
    Object.assign(form, emptyForm());
    for (const { name } of fields) visible[name] = false;
    saved.value = true;
  } catch (err) {
    readError(err);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section
    aria-labelledby="password-settings-title"
    data-test="password-card"
    class="mb-6 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-6 shadow-[var(--shadow-soft)]"
  >
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/30 pb-4">
      <div class="flex items-start gap-3">
        <span aria-hidden="true" class="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/10 text-primary">lock</span>
        <div>
          <h2 id="password-settings-title" class="headline-md text-on-surface">{{ t("settings.password.title") }}</h2>
          <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.password.description") }}</p>
        </div>
      </div>
      <span class="rounded-md bg-surface-container px-2 py-1 label-sm text-on-surface-variant">{{ t("settings.personal") }}</span>
    </div>

    <form class="pt-6" data-test="password-form" @submit.prevent="submit">
      <p v-if="error" role="alert" data-test="password-error" class="rounded-xl bg-error-container text-on-error-container p-4 mb-5 body-sm">{{ error }}</p>
      <p v-if="saved" role="status" data-test="password-saved" class="rounded-xl bg-primary-container/10 text-primary p-4 mb-5 body-sm">{{ t("settings.password.saved") }}</p>

      <div class="max-w-md space-y-5">
        <div v-for="field in fields" :key="field.name">
          <label :for="`own-${field.name}`" class="label-md text-on-surface block mb-2">{{ t(field.label) }}</label>
          <div class="relative">
            <!-- ms-reveal: Edge adds its own eye button to password inputs. -->
            <input
              :id="`own-${field.name}`"
              v-model="form[field.name]"
              :name="field.name"
              :type="visible[field.name] ? 'text' : 'password'"
              class="field w-full pr-12 [&::-ms-reveal]:hidden"
              required
              :autocomplete="field.autocomplete"
              :aria-invalid="!!errorOf(field.name)"
              :aria-describedby="`own-${field.name}-error own-${field.name}-help`"
            />
            <button
              type="button"
              class="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary"
              :aria-label="t(visible[field.name] ? 'settings.password.hide' : 'settings.password.show', { field: t(field.label) })"
              :data-test="`toggle-${field.name}`"
              @click="visible[field.name] = !visible[field.name]"
            >
              <span aria-hidden="true" class="material-symbols-outlined text-[20px]">{{ visible[field.name] ? "visibility_off" : "visibility" }}</span>
            </button>
          </div>
          <p v-if="errorOf(field.name)" :id="`own-${field.name}-error`" role="alert" :data-test="`error-${field.name}`" class="body-sm text-error mt-2">{{ errorOf(field.name) }}</p>
          <p v-if="field.help" :id="`own-${field.name}-help`" class="body-sm text-on-surface-variant mt-2">{{ t(field.help) }}</p>
        </div>
      </div>

      <div class="mt-6 flex flex-col sm:flex-row sm:justify-end">
        <button type="submit" class="btn-primary" :disabled="!canSubmit">{{ t("settings.password.submit") }}</button>
      </div>
    </form>
  </section>
</template>
