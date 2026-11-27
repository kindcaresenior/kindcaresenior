<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import AppModal from "@/shared/components/AppModal.vue";
import { INGESTION_STATUSES, INCIDENT_TYPES } from "../../constants";
import type { IngestionStatus, MealIngestionLogPayload, PrescribedMeal } from "../../api";
import type { Resident } from "@/modules/residentes/api";

// Registro rápido de refeição à beira do leito (TASK-309). O formulário é
// DUMBO de propósito: emite o payload pronto e a view pai faz o POST + toast,
// passando `submitting` para que o botão não duplique o envio.
const props = defineProps<{
  open: boolean;
  resident: Resident | null;
  meals?: PrescribedMeal[];
  prescriptionConfirmed: boolean;
  timezone: string | null;
  submitting?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: MealIngestionLogPayload): void;
}>();

const { t } = useLocale();

const selectedStatus = ref<IngestionStatus | null>(null);
const selectedMealId = ref<number | null>(null);
const openedAt = ref<Date | null>(null);
const incident = ref<string | null>(null);
const notes = ref("");

function sortableTime(meal: PrescribedMeal): string {
  const time = meal.scheduled_time;
  return time.length === 5 ? `${time}:00` : time;
}

const mealsByTime = computed(() =>
  (props.meals ?? [])
    .filter((meal): meal is PrescribedMeal & { id: number } => meal.id !== undefined)
    .sort((a, b) => sortableTime(a).localeCompare(sortableTime(b))),
);

const suggestedMeal = computed(() => {
  if (!openedAt.value || !props.timezone) return undefined;

  try {
    const parts = new Intl.DateTimeFormat(undefined, {
      timeZone: props.timezone,
      hourCycle: "h23",
      numberingSystem: "latn",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(openedAt.value);
    const localTime = ["hour", "minute", "second"]
      .map((unit) => parts.find((part) => part.type === unit)?.value)
      .join(":");
    const eligible = mealsByTime.value.filter((meal) => sortableTime(meal) <= localTime);
    const last = eligible.at(-1);
    const previous = eligible.at(-2);

    return last && previous && sortableTime(last) === sortableTime(previous) ? undefined : last;
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
});

const selectedMeal = computed(() => mealsByTime.value.find((meal) => meal.id === selectedMealId.value));
const previewMeal = computed(() => selectedMeal.value ?? suggestedMeal.value);
const canSave = computed(() =>
  props.open && props.resident && props.prescriptionConfirmed && selectedStatus.value !== null &&
  !props.submitting && (mealsByTime.value.length === 0 || selectedMeal.value !== undefined),
);

watch(
  [() => props.open, () => props.resident?.id],
  ([isOpen]) => {
    if (isOpen) {
      openedAt.value = new Date();
      selectedMealId.value = null;
      selectedStatus.value = null;
      incident.value = null;
      notes.value = "";
    }
  },
  { immediate: true },
);

function selectStatus(status: IngestionStatus) {
  selectedStatus.value = status;
}

function toggleIncident(type: string) {
  incident.value = incident.value === type ? null : type;
}

function save() {
  if (!canSave.value || !props.resident || !selectedStatus.value) return;
  emit("submit", {
    resident_id: props.resident.id,
    prescribed_meal_id: selectedMeal.value?.id ?? null,
    ingestion_status: selectedStatus.value,
    // Sem intercorrência selecionada, o backend recebe `false`/`null` (o
    // FormRequest tem `has_incident` como `sometimes`/boolean).
    has_incident: incident.value !== null,
    incident_type: incident.value,
    notes: notes.value.trim() === "" ? null : notes.value.trim(),
  });
}
</script>

<template>
  <AppModal
    :open="open"
    :title="t('nutrition.caregiver.meal.title')"
    data-test="meal-ingestion-modal"
    @close="emit('close')"
  >
    <p
      class="body-md text-on-surface-variant mb-4"
      data-test="meal-modal-resident"
      v-if="resident"
    >
      {{ t("nutrition.caregiver.meal.forResident", { name: resident.name }) }}
    </p>

    <p v-if="!prescriptionConfirmed" class="mb-4 badge badge-warning" role="status">
      {{ t("nutrition.caregiver.card.prescriptionUnconfirmed") }}
    </p>

    <fieldset v-if="mealsByTime.length" class="border-0 p-0 m-0 mb-5">
      <legend class="field-label mb-2">{{ t("nutrition.caregiver.meal.prescribedMeal") }}</legend>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="meal in mealsByTime"
          :key="meal.id"
          type="button"
          class="min-h-[56px] rounded-lg border-2 p-2 body-md focus-ring"
          :class="selectedMealId === meal.id
            ? 'border-primary bg-primary text-on-primary'
            : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high'"
          :aria-pressed="selectedMealId === meal.id"
          :data-test="`meal-choice-${meal.id}`"
          @click="selectedMealId = meal.id"
        >
          {{ t(`nutrition.clinical.wizard.mealTypes.${meal.meal_type}`) }}
          <span class="block body-sm">{{ meal.scheduled_time.slice(0, 5) }}</span>
          <span v-if="!selectedMeal && suggestedMeal?.id === meal.id" class="block body-sm" data-test="meal-suggested">
            {{ t("nutrition.caregiver.meal.suggestedMeal") }}
          </span>
        </button>
      </div>
      <p v-if="!selectedMeal" class="body-sm text-on-surface-variant mt-2">
        {{ t("nutrition.caregiver.meal.selectMeal") }}
      </p>
      <div v-if="previewMeal?.caregiver_instructions || previewMeal?.items?.length" class="mt-3 rounded-lg bg-surface-container-low p-3" data-test="meal-details">
        <p v-if="previewMeal.caregiver_instructions" class="body-md whitespace-pre-line">
          <strong>{{ t("nutrition.clinical.wizard.fields.caregiverInstructions") }}</strong>
          <br />
          {{ previewMeal.caregiver_instructions }}
        </p>
        <ul v-if="previewMeal.items?.length" class="mt-2 space-y-2 list-none p-0">
          <li v-for="(item, index) in previewMeal.items" :key="item.id ?? index" class="body-md">
            {{ item.item_description }}
            <span v-if="item.is_substitution" class="badge badge-warning label-sm">{{ t("nutrition.caregiver.meal.substitution") }}</span>
            <p v-if="item.preparation_notes" class="body-sm text-on-surface-variant whitespace-pre-line">{{ item.preparation_notes }}</p>
          </li>
        </ul>
      </div>
    </fieldset>

    <!-- Aceitação: botões de 1 toque (5 opções do enum IngestionStatus) -->
    <fieldset class="border-0 p-0 m-0 mb-5">
      <legend class="field-label mb-2" data-test="meal-status-label">
        {{ t("nutrition.caregiver.meal.statusLabel") }}
      </legend>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button
          v-for="status in INGESTION_STATUSES"
          :key="status"
          type="button"
          class="min-h-[56px] rounded-lg border-2 title-md transition-colors focus-ring"
          :class="
            selectedStatus === status
              ? status === 'refused'
                ? 'border-error bg-error-container text-on-error-container'
                : 'border-primary bg-primary text-on-primary'
              : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high'
          "
          :aria-pressed="selectedStatus === status"
          :data-test="`meal-status-${status}`"
          @click="selectStatus(status)"
        >
          {{ t(`nutrition.caregiver.meal.ingestionStatuses.${status}`) }}
        </button>
      </div>
      <p
        v-if="!selectedStatus"
        class="body-sm text-on-surface-variant mt-2"
        data-test="meal-status-hint"
      >
        {{ t("nutrition.caregiver.meal.selectStatus") }}
      </p>
    </fieldset>

    <!-- Intercorrências: um token estável por registo (o backend guarda
         `incident_type` como string única) -->
    <fieldset class="border-0 p-0 m-0 mb-5">
      <legend class="field-label mb-2" data-test="meal-incidents-label">
        {{ t("nutrition.caregiver.meal.incidentsLabel") }}
      </legend>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="type in INCIDENT_TYPES"
          :key="type"
          type="button"
          class="min-h-[48px] px-4 rounded-lg border-2 body-md transition-colors focus-ring"
          :class="
            incident === type
              ? 'border-error bg-error-container text-on-error-container'
              : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high'
          "
          :aria-pressed="incident === type"
          :data-test="`meal-incident-${type}`"
          @click="toggleIncident(type)"
        >
          {{ t(`nutrition.caregiver.meal.incidents.${type}`) }}
        </button>
      </div>
    </fieldset>

    <div class="form-group mb-0">
      <label class="field-label" for="meal-notes">
        {{ t("nutrition.caregiver.meal.notesLabel") }}
      </label>
      <textarea
        id="meal-notes"
        v-model="notes"
        rows="2"
        class="field"
        :placeholder="t('nutrition.caregiver.meal.notesPlaceholder')"
        data-test="meal-notes"
      ></textarea>
    </div>

    <template #footer>
      <button
        type="button"
        class="btn-secondary min-h-[48px]"
        data-test="meal-cancel"
        @click="emit('close')"
      >
        {{ t("common.actions.cancel") }}
      </button>
      <button
        type="button"
        class="btn-primary min-h-[48px]"
        :disabled="!canSave"
        data-test="meal-save"
        @click="save"
      >
        <span
          v-if="submitting"
          class="material-symbols-outlined animate-spin"
          aria-hidden="true"
        >progress_activity</span>
        {{ submitting ? t("nutrition.caregiver.meal.saving") : t("nutrition.caregiver.meal.save") }}
      </button>
    </template>
  </AppModal>
</template>
