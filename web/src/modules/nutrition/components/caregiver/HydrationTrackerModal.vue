<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import AppModal from "@/shared/components/AppModal.vue";
import type { Resident } from "@/modules/residentes/api";

// Registro rápido de hidratação (TASK-309). Um único "volume a registrar"
// (`pendingMl`): os chips +100/+200/+300 somam nele e o campo numérico
// permite ajustar à mão. A barra de progresso é o total do dia (carregado
// pela view ao abrir) sobre a meta hídrica da prescrição ativa.
const props = defineProps<{
  open: boolean;
  resident: Resident | null;
  // `hydration_target_ml` da prescrição ativa; `null` quando não há meta.
  goalMl: number | null;
  todayMl: number | null;
  submitting?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", amountMl: number): void;
}>();

const { t } = useLocale();

const pendingMl = ref(0);

// Limpa o volume a cada abertura para não reaproveitar o valor do utente
// anterior por engano.
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      pendingMl.value = 0;
    }
  },
);

const hasGoal = computed(() => props.goalMl !== null && props.goalMl > 0);

// Progresso do dia (0–100) e rótulo "X ml de Y ml".
const progressPercent = computed(() => {
  if (!hasGoal.value) return 0;
  return Math.min(100, Math.round(((props.todayMl ?? 0) / props.goalMl!) * 100));
});

const progressText = computed(() =>
  t("nutrition.caregiver.hydration.progress", {
    today: props.todayMl ?? 0,
    goal: props.goalMl,
  }),
);

const canSave = computed(() => pendingMl.value > 0 && !props.submitting);

function add(ml: number) {
  pendingMl.value = Math.max(0, pendingMl.value + ml);
}

function save() {
  if (!canSave.value) return;
  emit("submit", pendingMl.value);
}
</script>

<template>
  <AppModal
    :open="open"
    :title="t('nutrition.caregiver.hydration.title')"
    data-test="hydration-tracker-modal"
    @close="emit('close')"
  >
    <p
      v-if="resident"
      class="body-md text-on-surface-variant mb-4"
      data-test="hydration-modal-resident"
    >
      {{ t("nutrition.caregiver.hydration.forResident", { name: resident.name }) }}
    </p>

    <!-- Total do dia × meta diária -->
    <div class="mb-5" data-test="hydration-progress-block">
      <div class="flex items-baseline justify-between mb-1.5">
        <span class="label-md text-on-surface-variant">
          {{ t("nutrition.caregiver.hydration.today") }}
        </span>
        <span class="title-md text-on-surface" data-test="hydration-today-amount">
          {{
            todayMl != null
              ? t("nutrition.caregiver.hydration.todayAmount", { ml: todayMl })
              : "—"
          }}
        </span>
      </div>

      <template v-if="hasGoal">
        <div
          class="h-3 rounded-full bg-surface-container-highest overflow-hidden"
          role="progressbar"
          :aria-valuenow="progressPercent"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="progressText"
          data-test="hydration-progress"
        >
          <div
            class="h-full rounded-full bg-primary transition-all"
            :style="{ width: `${progressPercent}%` }"
            data-test="hydration-progress-fill"
          ></div>
        </div>
        <p class="body-sm text-on-surface-variant mt-1.5" data-test="hydration-progress-text">
          {{ progressText }}
        </p>
      </template>
      <p v-else class="body-sm text-on-surface-variant" data-test="hydration-no-goal">
        {{ t("nutrition.caregiver.hydration.noGoal") }}
      </p>
    </div>

    <!-- Volume a registrar: chips de incremento + ajuste manual -->
    <div class="mb-4">
      <p class="field-label mb-2" data-test="hydration-quick-add-label">
        {{ t("nutrition.caregiver.hydration.quickAdd") }}
      </p>
      <div class="flex flex-wrap gap-2 mb-3">
        <button
          v-for="ml in [100, 200, 300]"
          :key="ml"
          type="button"
          class="min-h-[48px] px-4 rounded-lg border-2 border-outline-variant bg-surface-container-low body-md font-semibold text-on-surface hover:bg-surface-container-high transition-colors focus-ring"
          :data-test="`hydration-quick-add-${ml}`"
          @click="add(ml)"
        >
          +{{ ml }}ml
        </button>
      </div>

      <label class="field-label" for="hydration-amount">
        {{ t("nutrition.caregiver.hydration.amountLabel") }}
      </label>
      <input
        id="hydration-amount"
        v-model.number="pendingMl"
        type="number"
        inputmode="numeric"
        min="0"
        step="10"
        class="field"
        :placeholder="t('nutrition.caregiver.hydration.amountPlaceholder')"
        data-test="hydration-amount"
      />
      <p
        v-if="pendingMl > 0"
        class="body-sm text-on-surface-variant mt-1.5"
        data-test="hydration-pending"
      >
        {{ t("nutrition.caregiver.hydration.pending", { ml: pendingMl }) }}
      </p>
    </div>

    <template #footer>
      <button
        type="button"
        class="btn-secondary min-h-[48px]"
        data-test="hydration-cancel"
        @click="emit('close')"
      >
        {{ t("common.actions.cancel") }}
      </button>
      <button
        type="button"
        class="btn-primary min-h-[48px]"
        :disabled="!canSave"
        :aria-disabled="!canSave"
        data-test="hydration-save"
        @click="save"
      >
        <span
          v-if="submitting"
          class="material-symbols-outlined animate-spin"
          aria-hidden="true"
        >progress_activity</span>
        {{
          submitting
            ? t("nutrition.caregiver.hydration.saving")
            : t("nutrition.caregiver.hydration.save", { ml: pendingMl })
        }}
      </button>
    </template>
  </AppModal>
</template>
