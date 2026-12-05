<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { getResident, type Resident } from "@/modules/residentes/api";
import { extractApiErrorLocalized } from "@/shared/errors";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { parseDate } from "@/shared/utils";
import { ageFromBirthDate } from "@/shared/utils/age";
import {
  closeNutritionalPrescription,
  getNutritionalPrescription,
  listNutritionalPrescriptions,
  type NutritionalPrescription,
  type PaginatedResult,
} from "../api";
import { NUTRITION_ROUTES } from "../constants";
import PrescriptionDetails from "./components/PrescriptionDetails.vue";

const route = useRoute();
const { t, d } = useLocale();
const translator = useTranslator();
const { hasRole } = usePermission();
const { push: toast } = useToast();
const canClose = computed(() => hasRole(["admin", "nutritionist"]));
const residentId = computed(() => Number(route.params.residentId));
const prescriptionId = computed(() =>
  route.params.prescriptionId ? Number(route.params.prescriptionId) : null
);
const baseRoute = computed(() => ({
  name: NUTRITION_ROUTES.prescriptionView,
  params: { residentId: residentId.value, prescriptionId: "" },
}));

const resident = ref<Resident | null>(null);
const age = computed(() => ageFromBirthDate(resident.value?.birth_date));
const residentLoading = ref(false);
const residentError = ref("");

const selected = ref<NutritionalPrescription | null>(null);
const detailLoading = ref(false);
const detailError = ref("");
const wrongResident = ref(false);
const detailEmpty = ref(false);
let waitingForHistory = false;

const history = ref<NutritionalPrescription[]>([]);
const historyLoading = ref(false);
const historyError = ref("");
const historyPage = ref(0);
const historyLastPage = ref(1);
let firstHistoryPage: Promise<PaginatedResult<NutritionalPrescription> | null>;

let residentVersion = 0;
let detailVersion = 0;
let historyVersion = 0;

const closeTarget = ref<NutritionalPrescription | null>(null);
const closing = ref(false);

function formatDate(value: string): string {
  const date = parseDate(value);
  return date ? d(date, { year: "numeric", month: "2-digit", day: "2-digit" }) : "—";
}

function validity(prescription: NutritionalPrescription): string {
  const start = formatDate(prescription.valid_from.slice(0, 10));
  if (prescription.valid_until) {
    return t("nutrition.clinical.prescriptionView.closedPeriod", {
      start,
      end: formatDate(prescription.valid_until.slice(0, 10)),
    });
  }
  return t(
    prescription.is_active
      ? "nutrition.clinical.prescriptionView.currentPeriod"
      : "nutrition.clinical.prescriptionView.openPeriod",
    { start }
  );
}

async function loadHistory(page: number) {
  const version = ++historyVersion;
  historyLoading.value = true;
  historyError.value = "";
  try {
    const result = await listNutritionalPrescriptions({
      resident_id: residentId.value,
      page,
      per_page: 20,
    });
    if (version !== historyVersion) return null;
    const rows = new Map(history.value.map((row) => [row.id, row]));
    for (const row of result.items) rows.set(row.id, row);
    history.value = [...rows.values()];
    historyPage.value = result.currentPage;
    historyLastPage.value = result.lastPage;
    return result;
  } catch (error) {
    if (version === historyVersion) {
      historyError.value = extractApiErrorLocalized(
        translator,
        error,
        "nutrition.clinical.prescriptionView.historyError"
      );
    }
    return null;
  } finally {
    if (version === historyVersion) historyLoading.value = false;
  }
}

function loadNextHistoryPage() {
  if (historyLoading.value || historyPage.value >= historyLastPage.value) return;

  if (historyPage.value === 0) {
    firstHistoryPage = loadHistory(1);
    if (waitingForHistory) void loadDetail();
  } else {
    void loadHistory(historyPage.value + 1);
  }
}

async function loadDetail() {
  const version = ++detailVersion;
  const currentResidentId = residentId.value;
  let id = prescriptionId.value;
  selected.value = null;
  detailLoading.value = true;
  detailError.value = "";
  wrongResident.value = false;
  detailEmpty.value = false;
  waitingForHistory = false;

  try {
    if (id === null) {
      const active = await listNutritionalPrescriptions({
        resident_id: currentResidentId,
        is_active: true,
        per_page: 1,
      });
      if (version !== detailVersion) return;
      id = active.items[0]?.id ?? null;

      if (id === null) {
        const firstPage = await firstHistoryPage;
        if (version !== detailVersion) return;
        if (!firstPage) {
          waitingForHistory = true;
          return;
        }
        id = firstPage.items[0]?.id ?? null;
      }
    }

    if (id === null) {
      detailEmpty.value = true;
      return;
    }

    const detail = await getNutritionalPrescription(id);
    if (version !== detailVersion) return;
    if (detail.resident_id !== currentResidentId) {
      wrongResident.value = true;
      return;
    }
    selected.value = detail;
  } catch (error) {
    if (version === detailVersion) {
      detailError.value = extractApiErrorLocalized(
        translator,
        error,
        "nutrition.clinical.prescriptionView.detailError"
      );
    }
  } finally {
    if (version === detailVersion) detailLoading.value = false;
  }
}

function clearHistory() {
  historyVersion++;
  history.value = [];
  historyPage.value = 0;
  historyLastPage.value = 1;
  historyError.value = "";
  historyLoading.value = false;
}

async function loadResident() {
  const version = ++residentVersion;
  detailVersion++;
  const id = residentId.value;
  resident.value = null;
  residentError.value = "";
  residentLoading.value = true;
  selected.value = null;
  clearHistory();
  try {
    const loadedResident = await getResident(id);
    if (version !== residentVersion) return;
    resident.value = loadedResident;
    firstHistoryPage = loadHistory(1);
    void loadDetail();
  } catch (error) {
    if (version === residentVersion) {
      residentError.value = extractApiErrorLocalized(
        translator,
        error,
        "nutrition.clinical.prescriptionView.residentError"
      );
    }
  } finally {
    if (version === residentVersion) residentLoading.value = false;
  }
}

function openCloseDialog() {
  if (canClose.value && selected.value?.is_active && !closing.value) {
    closeTarget.value = selected.value;
  }
}

async function confirmClose() {
  const target = closeTarget.value;
  if (!canClose.value || !target || closing.value) return;
  const version = residentVersion;
  closeTarget.value = null;
  closing.value = true;

  try {
    const updated = await closeNutritionalPrescription(target.id);
    toast(t("nutrition.clinical.prescriptionView.closeSuccess"));
    if (version !== residentVersion || residentId.value !== target.resident_id) return;

    const stillSelected = selected.value?.id === target.id || prescriptionId.value === target.id;
    if (stillSelected) {
      detailVersion++;
      selected.value = updated;
      detailLoading.value = false;
      detailError.value = "";
      wrongResident.value = false;
    }
    clearHistory();
    firstHistoryPage = loadHistory(1);
    if (!stillSelected && prescriptionId.value === null) void loadDetail();
  } catch (error) {
    toast(
      extractApiErrorLocalized(translator, error, "nutrition.clinical.prescriptionView.closeError"),
      "error"
    );
  } finally {
    closing.value = false;
  }
}

watch(
  [residentId, prescriptionId],
  ([id], [previousId]) => {
    if (route.name !== NUTRITION_ROUTES.prescriptionView) return;
    closeTarget.value = null;
    if (id !== previousId) void loadResident();
    else if (resident.value) void loadDetail();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  residentVersion++;
  detailVersion++;
  historyVersion++;
});
</script>

<template>
  <section class="mx-auto w-full max-w-7xl px-4 py-6 md:px-10 md:py-8">
    <RouterLink
      :to="{ name: NUTRITION_ROUTES.prescriptionNew }"
      class="inline-flex items-center gap-1 rounded body-md text-primary hover:underline focus-ring"
    >
      <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
      {{ t("nutrition.clinical.prescriptionView.back") }}
    </RouterLink>

    <header class="my-6 flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <h1 class="m-0 headline-lg text-on-surface">
          {{ t("nutrition.clinical.prescriptionView.title") }}
        </h1>
        <p
          v-if="resident"
          class="mt-2 body-md text-on-surface-variant"
          data-test="prescription-resident"
        >
          {{ resident.name
          }}<span v-if="resident.room">
            · {{ t("nutrition.clinical.room", { room: resident.room }) }}</span
          ><span v-if="age !== null">
            · {{ t("nutrition.clinical.wizard.context.age", { age }) }}</span
          >
        </p>
      </div>

      <div v-if="resident" class="flex flex-wrap gap-2">
        <button
          v-if="canClose && selected?.is_active"
          type="button"
          class="btn-tertiary"
          :disabled="closing"
          data-test="prescription-close"
          @click="openCloseDialog"
        >
          {{
            t(
              closing
                ? "nutrition.clinical.prescriptionView.closing"
                : "nutrition.clinical.prescriptionView.close"
            )
          }}
        </button>
        <!-- Only the active prescription is a base for a new version (TASK-726b);
             hidden while it is being closed, since it will stop being active. -->
        <RouterLink
          v-if="selected?.is_active && !closing"
          :to="{
            name: NUTRITION_ROUTES.prescriptionCreate,
            params: { residentId },
            query: { from: selected.id },
          }"
          class="btn-secondary"
          data-test="prescription-new-version-link"
        >
          {{ t("nutrition.clinical.prescriptionView.newVersion") }}
        </RouterLink>
        <RouterLink
          :to="{ name: NUTRITION_ROUTES.prescriptionCreate, params: { residentId } }"
          class="btn-primary"
          data-test="prescription-create-link"
        >
          {{ t("nutrition.clinical.row.prescribe") }}
        </RouterLink>
      </div>
    </header>

    <p v-if="residentLoading" class="body-md text-on-surface-variant" role="status">
      {{ t("nutrition.clinical.prescriptionView.loadingResident") }}
    </p>
    <div
      v-else-if="residentError"
      class="rounded-lg bg-error-container p-4 text-on-error-container"
    >
      <p role="alert">{{ residentError }}</p>
      <button
        type="button"
        class="btn-secondary mt-3"
        data-test="prescription-retry-resident"
        @click="loadResident"
      >
        {{ t("nutrition.clinical.retry") }}
      </button>
    </div>

    <div v-else-if="resident" class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div class="min-w-0">
        <p v-if="detailLoading" class="body-md text-on-surface-variant" role="status">
          {{ t("nutrition.clinical.prescriptionView.loadingDetail") }}
        </p>
        <div
          v-else-if="wrongResident || detailError"
          class="rounded-lg bg-error-container p-4 text-on-error-container"
          data-test="prescription-detail-error"
        >
          <p role="alert">
            {{
              wrongResident ? t("nutrition.clinical.prescriptionView.wrongResident") : detailError
            }}
          </p>
          <RouterLink v-if="wrongResident" :to="baseRoute" class="btn-secondary mt-3">
            {{ t("nutrition.clinical.prescriptionView.backToHistory") }}
          </RouterLink>
          <button
            v-else
            type="button"
            class="btn-secondary mt-3"
            data-test="prescription-retry-detail"
            @click="loadDetail"
          >
            {{ t("nutrition.clinical.retry") }}
          </button>
        </div>
        <PrescriptionDetails
          v-else-if="selected"
          :prescription="selected"
          :validity="validity(selected)"
        />
        <p
          v-else-if="detailEmpty"
          class="rounded-xl bg-surface-container-lowest p-5 body-md"
          data-test="prescription-empty"
        >
          {{ t("nutrition.clinical.prescriptionView.empty") }}
        </p>
      </div>

      <section
        v-if="history.length || historyLoading || historyError || !detailEmpty"
        class="min-w-0 self-start rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5"
        aria-labelledby="prescription-history-title"
      >
        <h2 id="prescription-history-title" class="title-md text-on-surface">
          {{ t("nutrition.clinical.prescriptionView.history") }}
        </h2>
        <ul v-if="history.length" class="mt-3 grid gap-2">
          <li v-for="row in history" :key="row.id">
            <RouterLink
              :to="{
                name: NUTRITION_ROUTES.prescriptionView,
                params: { residentId, prescriptionId: row.id },
              }"
              :aria-current="selected?.id === row.id ? 'true' : undefined"
              class="block rounded-lg border p-3 focus-ring"
              :class="
                selected?.id === row.id
                  ? 'border-primary bg-primary/5'
                  : 'border-outline-variant/40 hover:bg-surface-container-low'
              "
              data-test="prescription-history-row"
            >
              <span class="flex flex-wrap items-center justify-between gap-2">
                <span class="title-sm text-on-surface">{{
                  t(`nutrition.clinical.dietTypes.${row.diet_type}`)
                }}</span>
                <span class="badge" :class="row.is_active ? 'badge-success' : 'badge-muted'">
                  {{
                    t(
                      row.is_active
                        ? "nutrition.clinical.prescriptionView.active"
                        : "nutrition.clinical.prescriptionView.closed"
                    )
                  }}
                </span>
              </span>
              <span class="mt-1 block body-sm text-on-surface-variant">{{ validity(row) }}</span>
            </RouterLink>
          </li>
        </ul>

        <p v-if="historyLoading" class="mt-3 body-sm text-on-surface-variant" role="status">
          {{ t("nutrition.clinical.prescriptionView.loadingHistory") }}
        </p>
        <p
          v-if="historyError"
          class="mt-3 body-sm text-error"
          role="alert"
          data-test="prescription-history-error"
        >
          {{ historyError }}
        </p>
        <button
          v-if="historyError || (historyPage > 0 && historyPage < historyLastPage)"
          type="button"
          class="btn-secondary mt-3 w-full"
          :disabled="historyLoading"
          data-test="prescription-more"
          @click="loadNextHistoryPage"
        >
          {{
            t(
              historyError
                ? "nutrition.clinical.retry"
                : "nutrition.clinical.prescriptionView.loadMore"
            )
          }}
        </button>
      </section>
    </div>
    <AppConfirmDialog
      :open="closeTarget !== null"
      :title="t('nutrition.clinical.prescriptionView.closeTitle')"
      :message="t('nutrition.clinical.prescriptionView.closeMessage')"
      :confirm-text="t('nutrition.clinical.prescriptionView.close')"
      tone="danger"
      data-test="prescription-close-dialog"
      @confirm="confirmClose"
      @close="closeTarget = null"
    />
  </section>
</template>
