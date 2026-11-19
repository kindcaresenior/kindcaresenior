<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import { fetchFacility, type Facility } from "@/modules/facilities/api";
import { useToast } from "@/shared/composables/useToast";
import { useAuthStore } from "@/shared/stores/auth";
import { formatZip } from "../domain";
import { emergencyErrorMessage } from "../errors";

const authStore = useAuthStore();
const { t } = useLocale();
const translator = useTranslator();
const { push } = useToast();

const facilityId = computed(() => authStore.user?.facility_id ?? null);
const facility = ref<Facility | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);

const lines = computed(() => {
  const street = facility.value?.address?.trim();
  if (!street) return [];
  const { address_complement, neighborhood, city, state, zip } = facility.value as Facility;
  return [
    street,
    address_complement?.trim(),
    neighborhood?.trim(),
    [city, state].filter(Boolean).join(" - "),
    zip ? t("emergency.sos.zip", { zip: formatZip(zip) }) : "",
  ].filter(Boolean);
});

async function load() {
  if (facilityId.value === null) return;
  loading.value = true;
  error.value = null;
  try {
    facility.value = await fetchFacility(facilityId.value);
  } catch (err) {
    error.value = emergencyErrorMessage(translator, err, "emergency.sos.facilityAddressError");
  } finally {
    loading.value = false;
  }
}

async function copyAddress() {
  try {
    await navigator.clipboard.writeText(lines.value.join(", "));
    push(t("emergency.sos.addressCopied"));
  } catch {
    push(t("emergency.sos.addressCopyError"), "error");
  }
}

onMounted(load);
</script>

<template>
  <section
    v-if="loading || error || lines.length"
    class="rounded-xl bg-surface-container-lowest shadow-soft p-4 space-y-3"
    data-test="facility-address"
  >
    <h2 class="title-sm flex items-center gap-2">
      <span class="material-symbols-outlined text-primary" aria-hidden="true">location_on</span>
      {{ t("emergency.sos.facilityAddress") }}
    </h2>
    <div v-if="loading" aria-busy="true" class="h-16 rounded-xl bg-surface-container-high animate-pulse" />
    <div v-else-if="error" role="alert" class="space-y-2">
      <p>{{ error }}</p>
      <button type="button" class="btn-secondary min-h-11" data-test="facility-address-retry" @click="load">
        {{ t("common.actions.retry") }}
      </button>
    </div>
    <template v-else>
      <address class="not-italic break-words">
        <p v-for="line in lines" :key="line">{{ line }}</p>
      </address>
      <button type="button" class="btn-secondary min-h-11 inline-flex items-center gap-2" data-test="copy-address" @click="copyAddress">
        <span class="material-symbols-outlined" aria-hidden="true">content_copy</span>
        {{ t("emergency.sos.copyAddress") }}
      </button>
    </template>
  </section>
</template>
