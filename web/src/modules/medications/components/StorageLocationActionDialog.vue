<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import { extractApiErrorLocalized, type ApiErrorLike } from "@/shared/errors";
import { useToast } from "@/shared/composables/useToast";
import AppModal from "@/shared/components/AppModal.vue";
import {
  deleteStorageLocation,
  listLinkedMedications,
  reassignStorageLocation,
  type Medication,
  type StorageLocationWithCount,
} from "../api";
import { getStockUnitLabelKey } from "../constants";
import { useMedicationsModuleStore } from "../store";

const props = defineProps<{
  location: StorageLocationWithCount;
  mode: "move" | "delete";
  lastActive: boolean;
}>();
const emit = defineEmits<{ close: []; create: [] }>();

const { t, te, n } = useLocale();
const store = useMedicationsModuleStore();
const { push } = useToast();
const linked = ref<Medication[]>([]);
const hasLinks = ref(props.location.linked_medications_count > 0);
const selected = ref<number[]>([]);
const target = ref<number | "">("");
const loading = ref(false);
const submitting = ref(false);
const loadFailed = ref(false);
const deleteConflict = ref(false);
const error = ref("");

const destinations = computed(() =>
  store.activeStorageLocations.filter(({ id }) => id !== props.location.id),
);
const canMove = computed(() =>
  !loading.value && !loadFailed.value && !submitting.value && selected.value.length > 0
    && destinations.value.some(({ id }) => id === target.value),
);
const confirmDelete = computed(() => props.mode === "delete" && !hasLinks.value);
const deleteBlocked = computed(() => submitting.value || loading.value || loadFailed.value
  || props.lastActive || deleteConflict.value,
);
const title = computed(() => t(
  props.mode === "delete" ? "medications.storageLocations.deleteTitle" : "medications.storageLocations.moveTitle",
  { name: props.location.name },
));

function stockUnitLabel(unit: string) {
  const key = getStockUnitLabelKey(unit);
  return te(key) ? t(key) : unit;
}

async function loadLinked(selectAll = true) {
  loading.value = true;
  loadFailed.value = false;
  try {
    linked.value = await listLinkedMedications(props.location.id);
    selected.value = linked.value
      .filter(({ id }) => selectAll || selected.value.includes(id))
      .map(({ id }) => id);
    hasLinks.value = linked.value.length > 0;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (hasLinks.value || props.mode === "move") void loadLinked();
});

function close() {
  if (!submitting.value) emit("close");
}

async function move() {
  if (!canMove.value || target.value === "") return;
  const destinationId = target.value;
  error.value = "";
  submitting.value = true;
  try {
    const result = await reassignStorageLocation(props.location.id, {
      target_storage_location_id: destinationId,
      medication_ids: selected.value,
    });
    store.storageLocations = store.storageLocations.map((location) => {
      if (location.id === props.location.id) {
        return { ...location, linked_medications_count: result.linked_medications_count };
      }
      if (location.id === destinationId) {
        return { ...location, linked_medications_count: location.linked_medications_count + result.moved_count };
      }
      return location;
    });
    await Promise.all([store.loadStorageLocations(), loadLinked()]);
    if (!destinations.value.some(({ id }) => id === destinationId)) target.value = "";
    push(t("medications.storageLocations.moveSuccess", result.moved_count), "success");
    if (!hasLinks.value && props.mode === "move") emit("close");
  } catch (e) {
    const status = (e as ApiErrorLike | undefined)?.response?.status;
    error.value = status === 403
      ? t("errors.api.unauthorized")
      : extractApiErrorLocalized({ t, te }, e, "medications.storageLocations.moveError");
    if (status === 422) {
      await Promise.all([store.loadStorageLocations(), loadLinked(false)]);
      if (!destinations.value.some(({ id }) => id === destinationId)) target.value = "";
    }
  } finally {
    submitting.value = false;
  }
}

async function remove() {
  if (!confirmDelete.value || deleteBlocked.value) return;
  error.value = "";
  submitting.value = true;
  try {
    await deleteStorageLocation(props.location.id);
    store.storageLocations = store.storageLocations.filter(({ id }) => id !== props.location.id);
    push(t("medications.storageLocations.deleteSuccess"), "success");
    emit("close");
    await store.loadStorageLocations();
  } catch (e) {
    const response = (e as ApiErrorLike | undefined)?.response;
    if (response?.status === 409 && response.data?.code === "STORAGE_LOCATION_HAS_MEDICATIONS") {
      hasLinks.value = true;
      await Promise.all([store.loadStorageLocations(), loadLinked()]);
    } else if (response?.status === 409 && response.data?.code === "STORAGE_LOCATION_LAST_ACTIVE") {
      deleteConflict.value = true;
      error.value = t("medications.storageLocations.lastActive");
      await store.loadStorageLocations();
    } else {
      error.value = extractApiErrorLocalized({ t, te }, e, "medications.storageLocations.deleteError");
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AppModal :open="true" :title="title" trap-focus @close="close">
    <div class="space-y-4">
      <p v-if="error" role="alert" class="body-md text-error">{{ error }}</p>
      <p v-if="mode === 'delete' && lastActive && !error" role="status" class="body-md text-error">
        {{ t("medications.storageLocations.lastActive") }}
      </p>
      <p v-if="confirmDelete" class="body-md text-on-surface-variant">
        {{ t("medications.storageLocations.confirmDelete", { name: location.name }) }}
      </p>
      <p v-else-if="mode === 'delete'" class="body-md text-on-surface-variant">
        {{ t("medications.storageLocations.deleteWithMedications") }}
      </p>

      <p v-if="loading" role="status" class="body-md text-on-surface-variant">
        {{ t("medications.storageLocations.loadingMedications") }}
      </p>
      <div v-else-if="loadFailed" class="space-y-2">
        <p role="alert" class="body-md text-error">{{ t("medications.storageLocations.medicationsLoadError") }}</p>
        <button type="button" class="btn-secondary" :disabled="submitting" @click="loadLinked()">
          {{ t("common.actions.retry") }}
        </button>
      </div>
      <p v-else-if="mode === 'move' && !hasLinks" class="body-md text-on-surface-variant">
        {{ t("medications.storageLocations.noLinkedMedications") }}
      </p>
      <fieldset v-else-if="hasLinks" :disabled="submitting" class="space-y-4">
        <legend class="body-md font-semibold text-on-surface">
          {{ t("medications.storageLocations.linkedMedications", linked.length) }}
        </legend>
        <ul class="divide-y divide-outline-variant/40">
          <li v-for="medication in linked" :key="medication.id">
            <label class="flex items-center gap-3 py-2 text-sm text-on-surface">
              <input v-model="selected" type="checkbox" :value="medication.id" class="size-4 accent-primary" />
              <span class="flex-1">{{ medication.name }}</span>
              <span class="text-on-surface-variant">
                {{ n(medication.stock_quantity) }} {{ stockUnitLabel(medication.stock_unit) }}
              </span>
            </label>
          </li>
        </ul>
        <label v-if="destinations.length" class="flex flex-col gap-1.5 text-sm font-semibold text-on-surface">
          {{ t("medications.storageLocations.moveDestination") }}
          <select v-model="target" class="rounded-xl bg-surface-container-low px-4 py-3" data-test="move-destination">
            <option value="" disabled>{{ t("medications.storageLocations.selectDestination") }}</option>
            <option v-for="destination in destinations" :key="destination.id" :value="destination.id">
              {{ destination.name }}
            </option>
          </select>
        </label>
        <p v-else class="body-md text-on-surface-variant">
          {{ t("medications.storageLocations.noMoveDestination") }}
          <a
            href="#new-storage-location"
            class="font-semibold text-primary underline"
            @click.prevent="!submitting && emit('create')"
          >{{ t("medications.storageLocations.addMoveDestination") }}</a>
        </p>
      </fieldset>
    </div>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" :disabled="submitting" @click="close">
        {{ t("medications.storageLocations.cancel") }}
      </button>
      <button
        v-if="confirmDelete"
        type="button"
        class="btn-tertiary text-error w-full sm:w-auto"
        data-test="confirm-delete"
        :disabled="deleteBlocked"
        @click="remove"
      >
        {{ t("medications.storageLocations.deleteButton") }}
      </button>
      <button
        v-else-if="hasLinks && destinations.length"
        type="button"
        class="btn-primary w-full sm:w-auto"
        data-test="confirm-move"
        :disabled="!canMove"
        @click="move"
      >
        {{ t("medications.storageLocations.moveButton") }}
      </button>
    </template>
  </AppModal>
</template>
