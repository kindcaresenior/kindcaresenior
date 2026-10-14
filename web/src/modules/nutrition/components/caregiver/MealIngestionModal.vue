<script setup lang="ts">
import { ref, watch } from "vue";
import { useLocale } from "@/i18n";
import AppModal from "@/shared/components/AppModal.vue";
import { INGESTION_STATUSES, INCIDENT_TYPES } from "../../constants";
import type { IngestionStatus, MealIngestionLogPayload } from "../../api";
import type { Resident } from "@/modules/residentes/api";

// Registro rápido de refeição à beira do leito (TASK-309). O formulário é
// DUMBO de propósito: emite o payload pronto e a view pai faz o POST + toast
// (mesma convenção do PrescriptionWizardModal), passando `submitting` para o
// botão não duplique envio.
const props = defineProps<{
  open: boolean;
  resident: Resident | null;
  submitting?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: MealIngestionLogPayload): void;
}>();

const { t } = useLocale();

const selectedStatus = ref<IngestionStatus | null>(null);
const incident = ref<string | null>(null);
const notes = ref("");

// Limpa o formulário toda vez que o modal abre: um registo anterior não pode
// vazar para o próximo utente (o cuidador pode registrar vários seguidos).
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedStatus.value = null;
      incident.value = null;
      notes.value = "";
    }
  },
);

function selectStatus(status: IngestionStatus) {
  selectedStatus.value = status;
}

function toggleIncident(type: string) {
  incident.value = incident.value === type ? null : type;
}

function save() {
  if (!props.resident || !selectedStatus.value || props.submitting) return;
  emit("submit", {
    resident_id: props.resident.id,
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
        :disabled="!selectedStatus || submitting"
        :aria-disabled="!selectedStatus || submitting"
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
