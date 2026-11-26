<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { getResident, type Resident } from "@/modules/residentes/api";
import { extractApiErrorLocalized } from "@/shared/errors";
import { useToast } from "@/shared/composables/useToast";
import { parseDate } from "@/shared/utils";
import { ageFromBirthDate } from "@/shared/utils/age";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import {
  createNutritionalPrescription,
  listNutritionalPrescriptions,
  type NutritionalPrescription,
  type NutritionalPrescriptionPayload,
} from "../api";
import { NUTRITION_ROUTES } from "../constants";
import {
  PRESCRIPTION_STEPS,
  usePrescriptionDraft,
} from "../composables/usePrescriptionDraft";
import PrescriptionTargetsStep from "../components/prescription/PrescriptionTargetsStep.vue";
import PrescriptionSpecificationStep from "../components/prescription/PrescriptionSpecificationStep.vue";
import PrescriptionScheduleStep from "../components/prescription/PrescriptionScheduleStep.vue";
import PrescriptionItemsStep from "../components/prescription/PrescriptionItemsStep.vue";
import PrescriptionStepIndicator from "../components/prescription/PrescriptionStepIndicator.vue";

// Nova Prescrição Dietética (TASK-725c): página própria no lugar do modal da
// Visão Clínica. O rascunho e as etapas vêm da TASK-725b; aqui ficam a carga
// do residente, a confirmação de encerramento da prescrição ativa, o POST e a
// proteção contra perda de alterações.
const { t, d } = useLocale();
const translator = useTranslator();
const { push: toast } = useToast();
const route = useRoute();
const router = useRouter();

const {
  form,
  step,
  stepErrorKey,
  isDirty,
  reset,
  next,
  back,
  goTo,
  addMeal,
  removeMeal,
  addItem,
  removeItem,
  buildPayload,
} = usePrescriptionDraft();

const residentId = computed(() => Number(route.params.residentId));

const resident = ref<Resident | null>(null);
const activePrescription = ref<NutritionalPrescription | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const submitting = ref(false);

// Descarta a resposta de uma carga antiga (troca de residente na URL).
let loadVersion = 0;

async function fetchActive(id: number): Promise<NutritionalPrescription | null> {
  const result = await listNutritionalPrescriptions({
    resident_id: id,
    is_active: true,
  });
  return result.items[0] ?? null;
}

async function load() {
  const version = ++loadVersion;
  const id = residentId.value;
  loading.value = true;
  loadError.value = null;
  resident.value = null;
  activePrescription.value = null;
  try {
    const [loadedResident, active] = await Promise.all([
      getResident(id),
      fetchActive(id),
    ]);
    if (version !== loadVersion) return;
    resident.value = loadedResident;
    activePrescription.value = active;
  } catch (e) {
    if (version !== loadVersion) return;
    loadError.value = extractApiErrorLocalized(
      translator,
      e,
      "nutrition.clinical.wizard.page.loadError",
    );
  } finally {
    if (version === loadVersion) loading.value = false;
  }
}

// O componente é reaproveitado quando só o `:residentId` muda. A navegação já
// foi aceita (`onBeforeRouteUpdate`) quando este watch roda: só agora o
// rascunho é reiniciado e o novo residente carregado.
watch(residentId, () => {
  cancelSaveAttempt();
  reset();
  void load();
});

onMounted(() => {
  window.addEventListener("beforeunload", onBeforeUnload);
  void load();
});
onUnmounted(() => window.removeEventListener("beforeunload", onBeforeUnload));

const age = computed(() => ageFromBirthDate(resident.value?.birth_date));

// ---------------------------------------------------------------------------
// Alterações não salvas
// ---------------------------------------------------------------------------
let saved = false;
const leaveOpen = ref(false);
let leaveResolver: ((ok: boolean) => void) | null = null;

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (isDirty.value && !saved) event.preventDefault();
}

function confirmLeave(): Promise<boolean> {
  leaveResolver?.(false);
  return new Promise((resolve) => {
    leaveResolver = resolve;
    leaveOpen.value = true;
  });
}

function answerLeave(ok: boolean) {
  leaveOpen.value = false;
  leaveResolver?.(ok);
  leaveResolver = null;
}

// Leaving (or switching resident) while a save is in progress:
// - the POST is already on its way: stay on the page until it answers (it then
//   navigates on its own), so the result is never left ambiguous;
// - only the check of the active prescription is pending: cancel the attempt
//   BEFORE asking, so it cannot POST while "Descartar alterações?" is open.
//   If the user stays, they click "Salvar" again.
function allowLeave(): boolean | Promise<boolean> {
  if (saved) return true;
  if (posting) return false;
  cancelSaveAttempt();
  return !isDirty.value || confirmLeave();
}

onBeforeRouteLeave(() => allowLeave());

onBeforeRouteUpdate((to) => {
  if (to.params.residentId === route.params.residentId) return true;
  return allowLeave();
});

// ---------------------------------------------------------------------------
// Envio
// ---------------------------------------------------------------------------
const confirmOpen = ref(false);
const activeChanged = ref(false);

// Each save attempt (the "Salvar" click, then each "Confirmar") gets a number.
// Cancelling the dialog, leaving the page or switching resident bumps it, so a
// check or POST that is still pending for the old attempt stops where it is.
let saveAttempt = 0;
let posting = false;

// The re-confirmation must show what will be closed now, not repeat the
// generic text: when the active prescription was replaced, name the current one.
const confirmMessage = computed(() => {
  const active = activePrescription.value;
  if (!activeChanged.value) return t("nutrition.clinical.wizard.confirm.message");
  if (!active) return t("nutrition.clinical.wizard.confirm.activeChanged");
  // `valid_from` comes as midnight UTC; only the date part matters.
  const since = parseDate(active.valid_from.slice(0, 10));
  return t("nutrition.clinical.wizard.confirm.activeReplaced", {
    diet: t(`nutrition.clinical.dietTypes.${active.diet_type}`),
    since: since ? d(since) : "—",
  });
});

function cancelSaveAttempt() {
  saveAttempt++;
  confirmOpen.value = false;
  activeChanged.value = false;
  submitting.value = false;
}

function onSave() {
  if (!resident.value || submitting.value) return;
  // Validates the last step; the payload itself is built right before the POST.
  if (!buildPayload(resident.value.id)) return;
  void checkActiveAndSave(false);
}

function onConfirm() {
  if (submitting.value) return;
  void checkActiveAndSave(true);
}

// The active prescription may change at any moment before the POST (another
// session): it is fetched again on "Salvar" and again on "Confirmar". If it is
// not the one the user saw, the context is updated and confirmation is asked
// with the current data, without sending. A small window between this check
// and the POST remains (the backend closes whatever is active at that time).
async function checkActiveAndSave(confirmed: boolean) {
  const current = resident.value;
  if (!current) return;
  const attempt = ++saveAttempt;
  const shownId = activePrescription.value?.id ?? null;
  submitting.value = true;

  let fresh: NutritionalPrescription | null;
  try {
    fresh = await fetchActive(current.id);
  } catch (e) {
    if (attempt !== saveAttempt) return;
    submitting.value = false;
    toast(
      extractApiErrorLocalized(
        translator,
        e,
        "nutrition.clinical.wizard.messages.createError",
      ),
      "error",
    );
    return;
  }
  if (attempt !== saveAttempt) return;

  const changed = (fresh?.id ?? null) !== shownId;
  activePrescription.value = fresh;
  if (changed || (fresh && !confirmed)) {
    submitting.value = false;
    activeChanged.value = changed;
    confirmOpen.value = true;
    return;
  }

  confirmOpen.value = false;
  // Built from the form as it is now: edits are blocked while `submitting`.
  const payload = buildPayload(current.id);
  if (!payload) {
    submitting.value = false;
    return;
  }
  await save(payload, attempt);
}

async function save(payload: NutritionalPrescriptionPayload, attempt: number) {
  posting = true;
  try {
    await createNutritionalPrescription(payload);
    // Created even if the user has left meanwhile: say so, but do not navigate.
    toast(t("nutrition.clinical.wizard.messages.created"), "success");
    if (attempt !== saveAttempt) return;
    saved = true;
    await router.push({ name: NUTRITION_ROUTES.prescriptionNew });
  } catch (e) {
    if (attempt !== saveAttempt) return;
    toast(
      extractApiErrorLocalized(
        translator,
        e,
        "nutrition.clinical.wizard.messages.createError",
      ),
      "error",
    );
  } finally {
    posting = false;
    if (attempt === saveAttempt) submitting.value = false;
  }
}
</script>

<template>
  <section class="flex flex-col">
    <div class="px-4 pt-6 md:px-10 md:pt-8 max-w-4xl mx-auto w-full flex-1">
      <router-link
        :to="{ name: NUTRITION_ROUTES.prescriptionNew }"
        class="inline-flex items-center gap-1 body-md text-primary hover:underline mb-4 focus-ring rounded"
        data-test="wizard-back-link"
      >
        <span class="material-symbols-outlined text-lg">arrow_back</span>
        {{ t("nutrition.clinical.wizard.page.back") }}
      </router-link>

      <header class="mb-6">
        <h1 class="headline-lg text-on-surface m-0" data-test="wizard-title">
          {{ t("nutrition.clinical.wizard.title") }}
        </h1>
        <p
          v-if="resident"
          class="body-md text-on-surface-variant mt-2"
          data-test="wizard-resident"
        >
          {{ resident.name
          }}<template v-if="resident.room">
            · {{ t("nutrition.clinical.room", { room: resident.room }) }}</template
          ><template v-if="age !== null">
            · {{ t("nutrition.clinical.wizard.context.age", { age }) }}</template
          >
        </p>
      </header>

      <div
        v-if="loadError"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="wizard-load-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0"
          >error_outline</span
        >
        <p class="body-md flex-1">{{ loadError }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="wizard-retry"
          @click="load()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.clinical.retry") }}
        </button>
      </div>

      <div
        v-else-if="loading"
        class="bg-surface-container-lowest rounded-md shadow-sm p-6 body-md text-on-surface-variant"
        data-test="wizard-loading"
        role="status"
      >
        {{ t("nutrition.clinical.wizard.page.loading") }}
      </div>

      <div
        v-else-if="resident"
        class="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 pb-6"
        data-test="prescription-wizard"
      >
        <!-- Disabled while saving, so the draft cannot change between the
             check of the active prescription and the POST. -->
        <fieldset
          :disabled="submitting"
          class="m-0 min-w-0 border-0 p-0"
          data-test="wizard-fields"
        >
          <PrescriptionStepIndicator :step="step" @go-to="goTo" />

          <div class="px-5 sm:px-6 py-5">
            <div
              v-if="stepErrorKey"
              class="rounded-lg bg-error-container text-on-error-container body-sm p-3 mb-4"
              role="alert"
              data-test="wizard-step-error"
            >
              {{ t(stepErrorKey) }}
            </div>

            <PrescriptionTargetsStep
              v-if="step === 1"
              v-model="form"
              :birth-date="resident.birth_date"
              :active-prescription="activePrescription"
            />
            <PrescriptionSpecificationStep v-else-if="step === 2" v-model="form" />
            <PrescriptionScheduleStep
              v-else-if="step === 3"
              v-model="form"
              @add-meal="addMeal"
              @remove-meal="removeMeal"
            />
            <PrescriptionItemsStep
              v-else
              v-model="form"
              @add-item="addItem"
              @remove-item="removeItem"
            />
          </div>
        </fieldset>
      </div>
    </div>

    <!-- Barra de ações: sticky no fim do conteúdo. Desktop: gruda no fundo do
         `<main>` (que rola). Celular: a janela rola e o AppBottomNav (h-16 +
         área segura) é fixo na base, então a barra gruda logo acima dele. -->
    <div
      v-if="resident && !loadError && !loading"
      class="sticky z-30 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] md:bottom-0 bg-surface-container-low border-t border-outline-variant/40"
      data-test="wizard-actions"
    >
      <div
        class="px-4 md:px-10 py-3 md:py-4 max-w-4xl mx-auto w-full flex items-center justify-between gap-3 [&>button]:flex-1 md:[&>button]:flex-none"
      >
        <button
          v-if="step > 1"
          type="button"
          class="btn-secondary"
          data-test="wizard-back"
          :disabled="submitting"
          @click="back"
        >
          {{ t("nutrition.clinical.wizard.actions.back") }}
        </button>
        <span v-else class="hidden md:block" />

        <button
          v-if="step < PRESCRIPTION_STEPS.length"
          type="button"
          class="btn-primary"
          data-test="wizard-next"
          @click="next"
        >
          {{ t("nutrition.clinical.wizard.actions.next") }}
        </button>
        <button
          v-else
          type="button"
          class="btn-primary"
          data-test="wizard-save"
          :disabled="submitting"
          @click="onSave"
        >
          {{
            submitting
              ? t("nutrition.clinical.wizard.actions.saving")
              : t("nutrition.clinical.wizard.actions.save")
          }}
        </button>
      </div>
    </div>

    <AppConfirmDialog
      :open="confirmOpen"
      :title="t('nutrition.clinical.wizard.confirm.title')"
      :message="confirmMessage"
      :confirm-text="t('nutrition.clinical.wizard.actions.save')"
      tone="danger"
      data-test="close-previous-confirm"
      @confirm="onConfirm"
      @close="cancelSaveAttempt"
    />

    <AppConfirmDialog
      :open="leaveOpen"
      :title="t('nutrition.clinical.wizard.leave.title')"
      :message="t('nutrition.clinical.wizard.leave.message')"
      :confirm-text="t('nutrition.clinical.wizard.leave.confirm')"
      :cancel-text="t('nutrition.clinical.wizard.leave.cancel')"
      tone="danger"
      data-test="leave-confirm"
      @confirm="answerLeave(true)"
      @close="answerLeave(false)"
    />
  </section>
</template>
