<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppModal from "@/shared/components/AppModal.vue";
import { extractApiErrorLocalized, type ApiErrorLike } from "@/shared/errors";
import { useLocale, useTranslator } from "@/i18n";
import { fetchFacilityClosingReview, type Facility, type FacilityClosingReview } from "../api";

/**
 * Review before closing a facility. Active links block it; warnings only
 * inform. The API checks the links again when confirming, so a refusal
 * reloads the review instead of trusting what is on screen.
 */
const props = defineProps<{ facility: Facility | null }>();
const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", facility: Facility): void;
}>();

const { t, te, n } = useLocale();
const translator = useTranslator();

const review = ref<FacilityClosingReview | null>(null);
const loading = ref(false);
const loadError = ref("");
const changed = ref(false);
const submitting = ref(false);
const submitError = ref("");
// A late answer for a facility that is no longer open in the dialog is ignored.
let requestId = 0;

async function load() {
  const facility = props.facility;
  if (!facility) return;
  const current = ++requestId;
  loading.value = true;
  loadError.value = "";
  try {
    const result = await fetchFacilityClosingReview(facility.id);
    if (current === requestId) review.value = result;
  } catch (e) {
    if (current === requestId) {
      loadError.value = extractApiErrorLocalized(translator, e, "facilities.closing.loadFailed");
    }
  } finally {
    if (current === requestId) loading.value = false;
  }
}

watch(
  () => props.facility?.id,
  (id) => {
    review.value = null;
    changed.value = false;
    submitError.value = "";
    submitting.value = false;
    if (id !== undefined) void load();
  },
  { immediate: true },
);

/** Only the counts above zero are listed. */
function present(counts: Record<string, number> | undefined): [string, number][] {
  return Object.entries(counts ?? {}).filter(([, count]) => count > 0);
}

const blocking = computed(() => present(review.value?.active_links));
const warnings = computed(() => present(review.value?.warnings));
const canConfirm = computed(
  () => review.value !== null && blocking.value.length === 0 && !loading.value && !submitting.value,
);

// Unknown keys from a newer API show the raw key instead of a broken path.
function label(group: "links" | "warnings", key: string, count: number): string {
  const path = `facilities.closing.${group}.${key}`;
  return te(path) ? t(path, { count: n(count) }) : `${key}: ${n(count)}`;
}

/** The parent runs the closing and reports a failure back here. */
async function confirm() {
  if (!props.facility || !canConfirm.value) return;
  submitting.value = true;
  submitError.value = "";
  emit("confirm", props.facility);
}

function fail(error: unknown) {
  submitting.value = false;
  const response = (error as ApiErrorLike | undefined)?.response;
  if (response?.status === 409 && response.data?.code === "FACILITY_IN_USE") {
    changed.value = true;
    void load();
    return;
  }
  submitError.value = extractApiErrorLocalized(translator, error, "facilities.messages.closeFailed");
}

defineExpose({ fail });
</script>

<template>
  <AppModal
    :open="facility !== null"
    :title="t('facilities.closing.title', { name: facility?.name ?? '' })"
    :close-on-backdrop="false"
    @close="emit('close')"
  >
    <!-- Own header: the default one cuts a long facility name. -->
    <template #header>
      <h2 class="headline-md text-on-surface min-w-0 break-words pr-2">
        {{ t("facilities.closing.title", { name: facility?.name ?? "" }) }}
      </h2>
    </template>

    <div class="space-y-4" data-test="facility-closing">
      <p class="body-md text-on-surface-variant">{{ t("facilities.closing.intro") }}</p>

      <p v-if="loading" class="body-sm text-on-surface-variant" data-test="closing-loading">
        {{ t("facilities.closing.loading") }}
      </p>

      <div v-else-if="loadError" class="space-y-2" data-test="closing-load-error">
        <p class="body-sm text-error" role="alert">{{ loadError }}</p>
        <button type="button" class="btn-secondary min-h-11" @click="load">
          {{ t("facilities.closing.retry") }}
        </button>
      </div>

      <template v-else-if="review">
        <p v-if="changed" class="body-sm text-error" role="alert" data-test="closing-changed">
          {{ t("facilities.closing.changed") }}
        </p>

        <section v-if="blocking.length" class="space-y-1" data-test="closing-blocking">
          <h3 class="title-sm text-error">{{ t("facilities.closing.blockingTitle") }}</h3>
          <ul class="body-sm text-on-surface list-disc pl-5">
            <li v-for="[key, count] in blocking" :key="key">{{ label("links", key, count) }}</li>
          </ul>
          <p class="body-sm text-on-surface-variant">{{ t("facilities.closing.blockingHint") }}</p>
        </section>

        <section class="space-y-1" data-test="closing-warnings">
          <h3 class="title-sm text-on-surface">{{ t("facilities.closing.warningsTitle") }}</h3>
          <template v-if="warnings.length">
            <ul class="body-sm text-on-surface list-disc pl-5">
              <li v-for="[key, count] in warnings" :key="key">{{ label("warnings", key, count) }}</li>
            </ul>
            <p class="body-sm text-on-surface-variant">{{ t("facilities.closing.warningsHint") }}</p>
          </template>
          <p v-else class="body-sm text-on-surface-variant">{{ t("facilities.closing.noWarnings") }}</p>
        </section>
      </template>

      <p v-if="submitError" class="body-sm text-error" role="alert" data-test="closing-error">{{ submitError }}</p>
    </div>

    <template #footer>
      <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 w-full">
        <button type="button" class="btn-secondary min-h-11" data-test="closing-cancel" @click="emit('close')">
          {{ t("facilities.closing.cancel") }}
        </button>
        <button
          type="button"
          class="btn-primary min-h-11"
          data-test="closing-confirm"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ t("facilities.closing.confirm") }}
        </button>
      </div>
    </template>
  </AppModal>
</template>
