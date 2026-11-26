<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { fetchFacilityWingOptions, type FacilityWingChanges, type FacilityWingOption } from "../api";

const props = defineProps<{ facilityId: number | null; saving: boolean; error?: string }>();
const emit = defineEmits<{ change: [changes: FacilityWingChanges] }>();
const { t } = useLocale();

const options = ref<FacilityWingOption[]>([]);
const changes = ref<FacilityWingChanges>({ attach_wing_ids: [], detach_wing_ids: [] });
const search = ref("");
const loading = ref(true);
const loadFailed = ref(false);
const linked = computed(() => options.value.filter((wing) =>
  wing.linked ? !changes.value.detach_wing_ids.includes(wing.id) : changes.value.attach_wing_ids.includes(wing.id),
));
const available = computed(() => options.value.filter((wing) =>
  !wing.in_use && !linked.value.some((selected) => selected.id === wing.id),
));

function details(wing: FacilityWingOption) {
  return [t(`wings.types.${wing.type}`), wing.floor].filter(Boolean).join(" · ");
}

function update(next: FacilityWingChanges) {
  changes.value = next;
  emit("change", next);
}

function attach(option: unknown) {
  const wing = available.value.find((item) => item === option);
  if (!wing || props.saving) return;
  const { attach_wing_ids, detach_wing_ids } = changes.value;
  update({
    attach_wing_ids: wing.linked ? attach_wing_ids : [...attach_wing_ids, wing.id],
    detach_wing_ids: detach_wing_ids.filter((id) => id !== wing.id),
  });
  search.value = "";
}

function detach(wing: FacilityWingOption) {
  if (wing.in_use || props.saving) return;
  const { attach_wing_ids, detach_wing_ids } = changes.value;
  update({
    attach_wing_ids: attach_wing_ids.filter((id) => id !== wing.id),
    detach_wing_ids: wing.linked ? [...detach_wing_ids, wing.id] : detach_wing_ids,
  });
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    options.value = await fetchFacilityWingOptions(props.facilityId);
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-6" aria-labelledby="facility-wings-title">
    <h2 id="facility-wings-title" class="title-sm flex items-center gap-2">
      <span class="material-symbols-outlined text-primary" aria-hidden="true">meeting_room</span>
      {{ t("facilities.wings.title") }}
    </h2>
    <p v-if="error" class="body-sm text-error" role="alert">{{ error }}</p>
    <p v-if="loading" class="body-sm" role="status">{{ t("common.states.loading") }}</p>
    <div v-else-if="loadFailed" class="space-y-2" role="alert">
      <p class="body-sm text-error">{{ t("facilities.wings.loadError") }}</p>
      <button type="button" class="btn-secondary min-h-11" @click="load">{{ t("common.actions.retry") }}</button>
    </div>
    <template v-else>
      <fieldset :disabled="saving">
        <AutocompleteInput
          v-model="search"
          :options="available"
          :label="t('facilities.wings.search')"
          :empty-text="t('facilities.wings.noOptions')"
          option-label="name"
          option-key="id"
          @select="attach"
        >
          <template #item="{ item }">
            <div class="min-w-0 break-words">
              <p class="font-semibold">{{ (item as FacilityWingOption).name }}</p>
              <p class="body-sm text-on-surface-variant">{{ details(item as FacilityWingOption) }}</p>
            </div>
          </template>
        </AutocompleteInput>
      </fieldset>
      <p v-if="!linked.length" class="body-sm text-on-surface-variant">{{ t("facilities.wings.empty") }}</p>
      <ul v-else class="space-y-2">
        <li v-for="wing in linked" :key="wing.id" class="flex flex-col gap-2 rounded-lg bg-surface-container-low p-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0 break-words">
            <p class="font-semibold">{{ wing.name }}</p>
            <p class="body-sm text-on-surface-variant">{{ details(wing) }}</p>
            <p v-if="wing.in_use" class="body-sm text-on-surface-variant">{{ t("facilities.wings.inUse") }}</p>
          </div>
          <button v-if="!wing.in_use" type="button" class="btn-secondary min-h-11 sm:shrink-0" :disabled="saving" @click="detach(wing)">
            {{ t("facilities.wings.unlink") }}
          </button>
        </li>
      </ul>
    </template>
  </section>
</template>
