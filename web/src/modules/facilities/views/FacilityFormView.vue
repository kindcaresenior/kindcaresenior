<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTranslator } from "@/i18n";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, translateValidationMessage } from "@/shared/errors";
import { vMask, maskCnpj, maskPhoneBR, maskZip } from "@/shared/directives/mask";
import { createFacility, fetchFacility, updateFacility, type FacilityPayload, type FacilityWingChanges } from "../api";
import { isValidCnpj } from "../cnpj";
import FacilityWingsCard from "../components/FacilityWingsCard.vue";
import { FEDERATIVE_UNITS } from "../constants";

const route = useRoute();
const router = useRouter();
const translator = useTranslator();
const { t, te } = translator;
function facilityFieldKey(key: string) {
  const prefix = "common.fields.";
  return key.startsWith(prefix) ? `facilities.form.fields.${key.slice(prefix.length)}` : key;
}
const validationTranslator = {
  t: (key: string, params?: Record<string, unknown>) => t(facilityFieldKey(key), params ?? {}),
  te: (key: string) => te(facilityFieldKey(key)),
};
const { push } = useToast();

const facilityId = computed(() => route.params.id ? Number(route.params.id) : null);
const loading = ref(false);
const saving = ref(false);
const loadError = ref<string | null>(null);
const saveError = ref<string | null>(null);
const errors = ref<Record<string, string>>({});
const wingChanges = ref<FacilityWingChanges | null>(null);
const wingOptionsVersion = ref(0);
const wingError = computed(() => Object.entries(errors.value)
  .find(([field]) => field.startsWith("attach_wing_ids") || field.startsWith("detach_wing_ids"))?.[1]);
let loadRequest = 0;

const sections = [
  { key: "institution", icon: "domain", fields: ["name", "unit_type", "cnpj", "legal_name", "health_license", "tax_registration"] },
  { key: "location", icon: "location_on", fields: ["zip", "address", "address_complement", "neighborhood", "city", "state"] },
  { key: "communication", icon: "call", fields: ["phone", "whatsapp", "email", "technical_manager"] },
  { key: "operation", icon: "bed", fields: ["bed_capacity", "status"] },
] as const;
const unitTypes = ["headquarters", "branch"] as const;
const statuses = ["active", "inactive"] as const;
const masks: Record<string, typeof maskCnpj> = { cnpj: maskCnpj, zip: maskZip, phone: maskPhoneBR, whatsapp: maskPhoneBR };
const maxLengths: Record<string, number> = { cnpj: 18, zip: 9, phone: 15, whatsapp: 15 };

function emptyForm(): FacilityPayload {
  return {
    name: "", unit_type: null, cnpj: null, legal_name: null, health_license: null, tax_registration: null,
    zip: null, address: null, address_complement: null, neighborhood: null, city: null, state: null,
    phone: null, whatsapp: null, email: null, technical_manager: null, bed_capacity: null, status: "active",
  };
}

const form = reactive(emptyForm());

async function load(id: number | null) {
  const request = ++loadRequest;
  loading.value = id !== null;
  loadError.value = null;
  saveError.value = null;
  errors.value = {};
  wingChanges.value = null;
  const defaults = emptyForm();
  Object.assign(form, defaults);
  if (id === null) return;

  try {
    const facility = await fetchFacility(id);
    if (request !== loadRequest) return;
    for (const key of Object.keys(defaults) as (keyof FacilityPayload)[]) {
      Object.assign(form, { [key]: facility[key] ?? defaults[key] });
    }
  } catch (error) {
    if (request === loadRequest) {
      loadError.value = extractApiErrorLocalized(translator, error, "facilities.messages.loadFailed");
    }
  } finally {
    if (request === loadRequest) loading.value = false;
  }
}

function textValue(value: string | number | null | undefined) {
  return typeof value === "string" ? value.trim() || null : value ?? null;
}

async function submit() {
  if (loading.value || loadError.value || saving.value) return;
  errors.value = {};
  saveError.value = null;
  const id = facilityId.value;
  const request = loadRequest;
  const payload = Object.fromEntries(
    Object.entries(form).map(([key, value]) => [key, textValue(value)]),
  ) as Partial<FacilityPayload>;
  payload.cnpj = payload.cnpj?.toUpperCase() ?? null;

  // A API continua sendo a autoridade, mas aqui mostramos o erro no campo
  // antes de enviar — o mesmo contrato do CPF em funcionários.
  if (payload.cnpj && !isValidCnpj(payload.cnpj)) {
    errors.value = {
      cnpj: t("errors.validation.validCnpj", { field: t("facilities.form.fields.cnpj") }),
    };
    return;
  }

  saving.value = true;
  try {
    const data = { ...payload, ...wingChanges.value };
    if (id === null) await createFacility(data);
    else await updateFacility(id, data);
    if (request !== loadRequest) return;
    push(t(id === null ? "facilities.messages.created" : "facilities.messages.updated"), "success");
    await router.push("/instituicoes");
  } catch (error) {
    if (request !== loadRequest) return;
    const validation = (error as { response?: { data?: { errors?: Record<string, string[]> } } })
      ?.response?.data?.errors;
    if (validation) {
      errors.value = Object.fromEntries(Object.entries(validation).map(([field, messages]) => [
        field, field.startsWith("attach_wing_ids")
          ? t("facilities.wings.attachError")
          : field.startsWith("detach_wing_ids")
            ? t("facilities.wings.detachError")
            : translateValidationMessage(validationTranslator, field, messages[0]),
      ]));
      if (wingError.value) {
        wingChanges.value = null;
        wingOptionsVersion.value += 1;
      }
    } else {
      saveError.value = extractApiErrorLocalized(translator, error, "facilities.messages.saveFailed");
    }
  } finally {
    saving.value = false;
  }
}

watch(facilityId, load, { immediate: true });
</script>

<template>
  <section class="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6">
    <h1 class="headline-md">{{ t(facilityId === null ? "facilities.form.newTitle" : "facilities.form.editTitle") }}</h1>

    <div v-if="loading" class="h-64 animate-pulse rounded-xl bg-surface-container-high" aria-busy="true" />

    <div v-else-if="loadError" class="space-y-3 rounded-xl bg-error-container p-4 text-on-error-container" role="alert">
      <p>{{ loadError }}</p>
      <button type="button" class="btn-secondary min-h-11" @click="load(facilityId)">{{ t("common.actions.retry") }}</button>
    </div>

    <form v-else class="space-y-5" data-test="facility-form" @submit.prevent="submit">
      <p v-if="saveError" class="rounded-xl bg-error-container p-4 text-on-error-container" role="alert">{{ saveError }}</p>

      <section
        v-for="section in sections"
        :key="section.key"
        :aria-labelledby="`section-${section.key}`"
        class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-6"
      >
        <header>
          <h2 :id="`section-${section.key}`" class="title-sm flex items-center gap-2">
            <span class="material-symbols-outlined text-primary" aria-hidden="true">{{ section.icon }}</span>
            {{ t(`facilities.form.sections.${section.key}`) }}
          </h2>
          <p v-if="section.key === 'location'" class="body-sm mt-1 text-on-surface-variant">{{ t("facilities.form.addressHelp") }}</p>
        </header>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div v-for="field in section.fields" :key="field" class="min-w-0">
            <fieldset v-if="field === 'unit_type'" :aria-describedby="errors[field] ? `${field}-error` : undefined">
              <legend class="field-label">{{ t("facilities.form.fields.unit_type") }}</legend>
              <div class="grid grid-cols-2 gap-2">
                <label
                  v-for="type in unitTypes"
                  :key="type"
                  class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-outline-variant px-3"
                  :class="form.unit_type === type ? 'bg-primary-container text-on-primary-container' : 'bg-surface'"
                >
                  <input v-model="form.unit_type" type="radio" name="unit_type" :value="type" class="accent-primary" />
                  {{ t(`facilities.form.unitTypes.${type}`) }}
                </label>
              </div>
            </fieldset>
            <template v-else>
              <label :for="field" class="field-label">{{ t(`facilities.form.fields.${field}`) }}<span v-if="field === 'name'" class="text-error"> *</span></label>
              <select v-if="field === 'state'" id="state" v-model="form.state" name="state" class="field min-h-11" :aria-describedby="errors[field] ? `${field}-error` : undefined">
                <option :value="null">{{ t("facilities.form.fields.statePlaceholder") }}</option>
                <option v-if="form.state && !FEDERATIVE_UNITS.some((uf) => uf === form.state)" :value="form.state">{{ form.state }}</option>
                <option v-for="uf in FEDERATIVE_UNITS" :key="uf" :value="uf">{{ uf }}</option>
              </select>
              <select v-else-if="field === 'status'" id="status" v-model="form.status" name="status" class="field min-h-11" :aria-describedby="errors[field] ? `${field}-error` : undefined">
                <option v-for="status in statuses" :key="status" :value="status">{{ t(`facilities.status.${status}`) }}</option>
              </select>
              <input
                v-else-if="field === 'bed_capacity'"
                id="bed_capacity"
                v-model.number="form.bed_capacity"
                name="bed_capacity"
                type="number"
                inputmode="numeric"
                min="1"
                max="1000"
                step="1"
                class="field min-h-11"
                :aria-describedby="errors[field] ? `${field}-error` : undefined"
              />
              <input
                v-else
                :id="field"
                v-model="form[field]"
                v-mask="masks[field]"
                :name="field"
                :type="field === 'email' ? 'email' : field === 'phone' || field === 'whatsapp' ? 'tel' : 'text'"
                :inputmode="field === 'zip' ? 'numeric' : undefined"
                :maxlength="maxLengths[field] ?? 255"
                :placeholder="te(`facilities.form.fields.${field}Placeholder`) ? t(`facilities.form.fields.${field}Placeholder`) : undefined"
                :required="field === 'name'"
                :aria-invalid="!!errors[field]"
                :aria-describedby="errors[field] ? `${field}-error` : undefined"
                class="field min-h-11"
              />
            </template>
            <p v-if="errors[field]" :id="`${field}-error`" class="body-sm mt-1 text-error" role="alert">{{ errors[field] }}</p>
          </div>
        </div>
      </section>

      <FacilityWingsCard
        :key="`${facilityId ?? 'new'}-${wingOptionsVersion}`"
        :facility-id="facilityId"
        :saving="saving"
        :error="wingError"
        @change="wingChanges = $event"
      />

      <footer class="sticky bottom-mobile-action-offset z-10 flex flex-col-reverse gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-soft md:bottom-0 md:flex-row md:items-center md:justify-between">
        <p class="body-sm text-on-surface-variant">{{ t("facilities.form.authorizedHelp") }}</p>
        <div class="flex flex-wrap gap-2 md:shrink-0">
          <button type="button" class="btn-secondary min-h-11 flex-1" @click="router.push('/instituicoes')">{{ t("facilities.form.actions.cancel") }}</button>
          <button type="submit" class="btn-primary min-h-11 flex-1" data-test="submit-facility" :disabled="saving">{{ t(saving ? "facilities.form.actions.saving" : "facilities.form.actions.save") }}</button>
        </div>
      </footer>
    </form>
  </section>
</template>
