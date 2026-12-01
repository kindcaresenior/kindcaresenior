<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import AppTextField from "@/shared/components/AppTextField.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { WING_STATUSES, WING_TYPES, createWing, fetchWing, updateWing } from "../api";
import type { WingPayload, WingStatus, WingType } from "../types";

const route = useRoute();
const router = useRouter();
const { t } = useLocale();
const translator = useTranslator();
const { push } = useToast();
// Only an admin changes the status (deactivating is admin-only, TASK-711).
const { isAdmin } = usePermission();

const wingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEdit = computed(() => wingId.value !== null);

const form = reactive<{ name: string; type: WingType; floor: string; description: string; status: WingStatus }>({
  name: "",
  type: "wing",
  floor: "",
  description: "",
  status: "active",
});
const fieldErrors = ref<Record<string, string>>({});
const generalError = ref<string | null>(null);
const loadError = ref<string | null>(null);
const loading = ref(false);
const saving = ref(false);

async function load() {
  if (wingId.value === null) return;
  loading.value = true;
  loadError.value = null;
  try {
    const wing = await fetchWing(wingId.value);
    Object.assign(form, {
      name: wing.name,
      type: wing.type,
      floor: wing.floor ?? "",
      description: wing.description ?? "",
      status: wing.status,
    });
  } catch (e) {
    loadError.value = extractApiErrorLocalized(translator, e, "wings.form.loadError");
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (saving.value) return;
  generalError.value = null;
  fieldErrors.value = {};
  if (!form.name.trim()) {
    fieldErrors.value = { name: t("wings.form.nameRequired") };
    return;
  }

  const payload: WingPayload = {
    name: form.name.trim(),
    type: form.type,
    floor: form.floor.trim() || null,
    description: form.description.trim() || null,
  };
  if (isAdmin.value) payload.status = form.status;

  saving.value = true;
  try {
    if (wingId.value === null) await createWing(payload);
    else await updateWing(wingId.value, payload);
    push(t(isEdit.value ? "wings.form.updated" : "wings.form.created"), "success");
    await router.push({ name: "wings" });
  } catch (e) {
    const errors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors;
    if (errors) {
      fieldErrors.value = Object.fromEntries(
        Object.entries(errors).map(([field, messages]) => [field, translateValidationMessage(translator, field, messages[0])]),
      );
      // The form has no facility field: an admin without a facility gets the
      // guidance as a general error (TASK-741).
      if (fieldErrors.value.facility_id) generalError.value = fieldErrors.value.facility_id;
    } else {
      generalError.value = extractApiErrorLocalized(translator, e, "wings.form.saveError");
    }
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="wing-form">
    <header>
      <nav class="body-sm text-on-surface-variant" :aria-label="t('wings.list.title')">
        <RouterLink :to="{ name: 'wings' }" class="text-primary hover:underline">{{ t("wings.list.title") }}</RouterLink>
        <span aria-hidden="true"> / </span>
        <span>{{ t(isEdit ? "common.actions.edit" : "wings.list.new") }}</span>
      </nav>
      <h1 class="headline-lg text-on-surface mt-2">{{ t(isEdit ? "wings.form.editTitle" : "wings.form.newTitle") }}</h1>
      <p class="body-md text-on-surface-variant mt-1">{{ t("wings.form.subtitle") }}</p>
    </header>

    <div v-if="loading" class="h-80 rounded-xl bg-surface-container-high animate-pulse" aria-busy="true" data-test="wing-form-loading" />

    <div v-else-if="loadError" class="rounded-xl p-4 bg-error-container text-on-error-container space-y-3" role="alert" data-test="wing-form-load-error">
      <p class="body-md">{{ loadError }}</p>
      <button type="button" class="btn-secondary" @click="load">{{ t("common.actions.retry") }}</button>
    </div>

    <form v-else class="space-y-5" novalidate @submit.prevent="submit">
      <p v-if="generalError" class="rounded-xl p-4 bg-error-container text-on-error-container body-md" role="alert" data-test="wing-form-error">
        {{ generalError }}
      </p>

      <AppTextField
        id="wing-name"
        v-model="form.name"
        :label="t('wings.form.name')"
        :placeholder="t('wings.form.namePlaceholder')"
        required
        maxlength="255"
        :error="fieldErrors.name"
        data-test="input-name"
      />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="field-label" for="wing-type">{{ t("wings.form.type") }}</label>
          <select id="wing-type" v-model="form.type" class="field" data-test="input-type">
            <option v-for="type in WING_TYPES" :key="type" :value="type">{{ t(`wings.types.${type}`) }}</option>
          </select>
          <p v-if="fieldErrors.type" class="mt-1 body-sm text-error">{{ fieldErrors.type }}</p>
        </div>
        <AppTextField
          id="wing-floor"
          v-model="form.floor"
          :label="t('wings.form.floor')"
          :placeholder="t('wings.form.floorPlaceholder')"
          maxlength="255"
          :error="fieldErrors.floor"
          data-test="input-floor"
        />
      </div>

      <div>
        <label class="field-label" for="wing-description">{{ t("wings.form.description") }}</label>
        <textarea id="wing-description" v-model="form.description" rows="3" class="field" data-test="input-description" />
        <p v-if="fieldErrors.description" class="mt-1 body-sm text-error">{{ fieldErrors.description }}</p>
      </div>

      <div v-if="isAdmin" class="sm:max-w-xs">
        <label class="field-label" for="wing-status">{{ t("wings.form.status") }}</label>
        <select id="wing-status" v-model="form.status" class="field" data-test="input-status">
          <option v-for="status in WING_STATUSES" :key="status" :value="status">{{ t(`wings.status.${status}`) }}</option>
        </select>
      </div>
      <p v-else-if="isEdit" class="body-md text-on-surface-variant" data-test="wing-status-readonly">
        {{ t("wings.form.status") }}: {{ t(`wings.status.${form.status}`) }}
      </p>

      <footer class="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-outline-variant/40">
        <RouterLink :to="{ name: 'wings' }" class="btn-secondary w-full sm:w-auto">{{ t("wings.form.cancel") }}</RouterLink>
        <button type="submit" class="btn-primary w-full sm:w-auto" :disabled="saving" data-test="wing-submit">
          {{ t(saving ? "wings.form.saving" : "wings.form.save") }}
        </button>
      </footer>
    </form>
  </section>
</template>
