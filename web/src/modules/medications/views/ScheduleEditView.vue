<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { isValidDoseQuantity } from "../domain/dose-quantity";
import { useDoseConflict } from "../composables/useDoseConflict";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { getMedication, getPrescription, listMedications, updatePrescription } from "../api";
import type { Medication, Prescription, PrescriptionRouteValue } from "../api";
import { useAuthStore } from "@/shared/stores/auth";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized } from "@/shared/errors";
import type { Translator } from "@/shared/errors";
import { useTranslator } from "@/i18n";
import {
  FREQUENCIES,
  INTERVAL_HOURS_BY_OPTION,
  PRESCRIPTION_ROUTE_VALUES,
  SINGLE_DOSE_OPTION,
  getAdministrationRouteLabelKey,
  getFormLabelKey,
  getFrequencyLabelKey,
  getStockUnitLabelKey,
} from "../constants";

const { t, te } = useTranslator();
const translator = { t, te } satisfies Translator;
const enumLabel = (key: string): string => (te(key) ? t(key) : key);

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { push } = useToast();

const residentId = computed(() => Number(route.params.residentId));
const prescriptionId = computed(() => Number(route.params.id));

const treatmentType = ref<"continuo" | "periodo">("continuo");
const showDuration = ref(false);

const selectedResidentId = ref<number | null>(null);
const residentName = ref("");
const residentRoom = ref<string | null>(null);

const selectedMedicationId = ref<number | null>(null);
const medicationName = ref("");
const medicationDetail = ref("");
const selectedStockUnit = ref("");
const unitUnavailable = ref(false);
const originalMedicationId = ref<number | null>(null);
const doseQuantity = ref("");
const medicationQuery = ref("");
const { doseUnitChanged, doseNeedsReview, handleConflict, consumeReview } = useDoseConflict();
const searchMedications = async (query: string) => listMedications({ search: query, page: 1 });
const selectMedication = (item: unknown) => {
  const medication = item as Medication;
  doseNeedsReview.value = false;
  if ((unitUnavailable.value && medication.id !== selectedMedicationId.value) || (selectedStockUnit.value && selectedStockUnit.value !== medication.stock_unit)) {
    doseQuantity.value = "";
    doseUnitChanged.value = true;
  }
  selectedStockUnit.value = medication.stock_unit;
  unitUnavailable.value = false;
  medicationDetail.value = formatMedicationDetail(medication);
  selectedMedicationId.value = medication.id;
  medicationName.value = medication.name;
  medicationQuery.value = medication.name;
};

const dosage = ref("");
const selectedRoute = ref<string>("");

const selectedFrequency = ref<string | null>(null);
const startDate = ref("");
const firstDoseTime = ref("");
const DURATION_OPTIONS = [1, 2, 7, 14];
const ROUTE_GROUPS: { labelKey: string; routes: string[] }[] = [
  {
    labelKey: "medications.scheduleForm.routeMostUsed",
    routes: ["oral", "ophthalmic", "topical", "inhalation", "nasal"],
  },
  {
    labelKey: "medications.scheduleForm.routeInjectable",
    routes: ["intravenous", "intramuscular", "subcutaneous", "intradermal"],
  },
  {
    labelKey: "medications.scheduleForm.routeOther",
    routes: [
      "sublingual",
      "buccal",
      "otic",
      "rectal",
      "vaginal",
      "transdermal",
    ],
  },
];
const selectedDurationDays = ref<number | null>(null);
const customDurationDate = ref("");
const showCustomDate = ref(false);

const notes = ref("");

const loading = ref(true);
const loadError = ref<string | null>(null);
const submitting = ref(false);
const submitError = ref<string | null>(null);

const RECENT_ROUTES_LIMIT = 5;

const routeLabel = (routeValue: string): string =>
  enumLabel(getAdministrationRouteLabelKey(routeValue));

const getStorageKey = () => {
  const userId = authStore.user?.id ?? "anonymous";
  return `kindcare_recent_routes_${userId}`;
};

const loadRecentRoutes = (): string[] => {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (r) => typeof r === "string" && PRESCRIPTION_ROUTE_VALUES.includes(r),
      );
    }
    return [];
  } catch {
    return [];
  }
};

const recentRoutes = ref<string[]>(loadRecentRoutes());

const saveRecentRoute = (routeValue: string) => {
  if (!routeValue || !PRESCRIPTION_ROUTE_VALUES.includes(routeValue)) return;
  const filtered = recentRoutes.value.filter((r) => r !== routeValue);
  const updated = [routeValue, ...filtered].slice(0, RECENT_ROUTES_LIMIT);
  recentRoutes.value = updated;
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(updated));
  } catch {
    // ignore storage write errors
  }
};

const onRouteChange = () => {
  if (selectedRoute.value) {
    saveRecentRoute(selectedRoute.value);
  }
};

const toggleTreatment = (type: "continuo" | "periodo") => {
  treatmentType.value = type;
  showDuration.value = type === "periodo";
};

const selectDurationDays = (days: number) => {
  selectedDurationDays.value = days;
  showCustomDate.value = false;
};

const selectCustomDate = () => {
  showCustomDate.value = true;
  selectedDurationDays.value = null;
};

const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const datePart = (iso: string | null | undefined): string =>
  iso ? iso.slice(0, 10) : "";

const daysBetween = (start: string, end: string): number | null => {
  if (!start || !end) return null;
  const s = new Date(`${start}T00:00:00`);
  const e = new Date(`${end}T00:00:00`);
  const diff = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
  return diff > 0 ? diff : null;
};

const toFrequencyKey = (p: Prescription): string | null => {
  if (p.frequency_type === "sos") return "sos";
  const start = datePart(p.start_date);
  const end = datePart(p.end_date);
  if (start && end && end === start) return SINGLE_DOSE_OPTION;
  switch (p.interval_hours) {
    case 48:
      return "alternate_days";
    case 12:
      return "every_12h";
    case 8:
      return "every_8h";
    case 24:
    default:
      return "daily";
  }
};

const formatMedicationDetail = (medication: { dosage?: string | null; form?: string | null } | null | undefined): string => {
  const parts: string[] = [];
  if (medication?.dosage) parts.push(medication.dosage);
  if (medication?.form) parts.push(enumLabel(getFormLabelKey(medication.form) || medication.form));
  return parts.join(" • ");
};

const loadPrescription = async () => {
  loading.value = true;
  loadError.value = null;
  try {
    const p = await getPrescription(residentId.value, prescriptionId.value);
    selectedResidentId.value = p.resident_id;
    residentName.value = p.resident?.name ?? "";
    residentRoom.value = p.resident?.room ?? null;
    selectedMedicationId.value = p.medication_id;
    originalMedicationId.value = p.medication_id;
    try {
      selectedStockUnit.value = (await getMedication(p.medication_id)).stock_unit;
      unitUnavailable.value = false;
    } catch {
      selectedStockUnit.value = "";
      unitUnavailable.value = true;
    }
    doseQuantity.value = p.dose_quantity == null ? "" : String(p.dose_quantity);
    medicationName.value = p.medication?.name ?? "";
    medicationDetail.value = formatMedicationDetail(p.medication);
    medicationQuery.value = medicationName.value;

    dosage.value = p.dosage ?? "";
    selectedRoute.value =
      p.route && PRESCRIPTION_ROUTE_VALUES.includes(p.route) ? p.route : "";
    selectedFrequency.value = toFrequencyKey(p);
    const start = datePart(p.start_date);
    startDate.value = start;
    firstDoseTime.value = p.first_dose_time ? p.first_dose_time.slice(0, 5) : "";
    notes.value = p.instructions ?? "";

    if (selectedFrequency.value === SINGLE_DOSE_OPTION) {
      treatmentType.value = "continuo";
      showDuration.value = false;
      selectedDurationDays.value = null;
      showCustomDate.value = false;
    } else {
      const end = datePart(p.end_date);
      if (start && end && end !== start) {
        treatmentType.value = "periodo";
        showDuration.value = true;
        const days = daysBetween(start, end);
        if (days !== null && DURATION_OPTIONS.includes(days)) {
          selectedDurationDays.value = days;
          showCustomDate.value = false;
        } else {
          customDurationDate.value = end;
          showCustomDate.value = true;
        }
      } else if (start && end) {
        treatmentType.value = "periodo";
        showDuration.value = true;
        selectedDurationDays.value = 1;
        showCustomDate.value = false;
      } else {
        treatmentType.value = "continuo";
        showDuration.value = false;
      }
    }
  } catch (error: unknown) {
    loadError.value = extractApiErrorLocalized(
      translator,
      error,
      "medications.messages.scheduleLoadError",
    );
  } finally {
    loading.value = false;
  }
};

onMounted(() => loadPrescription());

const buildEndDate = (): string | null => {
  if (selectedFrequency.value === SINGLE_DOSE_OPTION) {
    return startDate.value;
  }
  if (treatmentType.value === "periodo") {
    if (showCustomDate.value) return customDurationDate.value;
    if (selectedDurationDays.value !== null) {
      const [y, m, d] = startDate.value.split("-").map(Number);
      const date = new Date(y, m - 1, d);
      date.setDate(date.getDate() + selectedDurationDays.value - 1);
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const dd = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}-${mm}-${dd}`;
    }
  }
  return null;
};

const validate = (): string | null => {
  if (selectedResidentId.value === null)
    return t("medications.messages.selectResident");
  if (selectedMedicationId.value === null)
    return t("medications.messages.selectMedication");
  if (medicationQuery.value.trim() && medicationQuery.value.trim() !== medicationName.value)
    return t("medications.messages.selectMedication");
  if (!dosage.value.trim()) return t("medications.messages.informDosage");
  if (!selectedRoute.value) return t("medications.messages.selectRoute");
  if (!selectedFrequency.value) return t("medications.messages.selectFrequency");
  if (!startDate.value) return t("medications.messages.informStartDate");
  if (selectedFrequency.value !== "sos" && !firstDoseTime.value) return t("medications.messages.informFirstDose");
  if (treatmentType.value === "periodo" && selectedFrequency.value !== SINGLE_DOSE_OPTION) {
    if (showCustomDate.value) {
      if (!customDurationDate.value)
        return t("medications.messages.informEndDate");
      if (customDurationDate.value < startDate.value)
        return t("medications.messages.endDateAfterStart");
    } else if (selectedDurationDays.value === null) {
      return t("medications.messages.selectDuration");
    }
  }
  if (consumeReview()) return t("medications.scheduleForm.doseUnitChanged");
  if (!isValidDoseQuantity(doseQuantity.value)) return t("medications.scheduleForm.doseQuantityInvalid");
  return null;
};

const submit = async () => {
  if (submitting.value) return;
  submitError.value = null;

  const validationError = validate();
  if (validationError) {
    submitError.value = validationError;
    return;
  }

  const resident = residentId.value;
  const prescription = prescriptionId.value;
  const medicationId = selectedMedicationId.value;
  const frequency = selectedFrequency.value;
  const routeValue = selectedRoute.value;
  if (resident === 0 || prescription === 0 || medicationId === null || !frequency || !routeValue) {
    submitError.value = t("medications.messages.requiredFields");
    return;
  }

  submitting.value = true;
  try {
    await updatePrescription(resident, prescription, {
      medication_id: medicationId,
      dosage: dosage.value.trim(),
      ...(!unitUnavailable.value || medicationId !== originalMedicationId.value ? {
        dose_quantity: doseQuantity.value !== "" ? Number(doseQuantity.value) : null,
        ...(doseQuantity.value !== "" ? { expected_stock_unit: selectedStockUnit.value } : {}),
      } : {}),
      route: routeValue as PrescriptionRouteValue,
      frequency_type: frequency === "sos" ? "sos" : "fixed",
      ...(frequency === "sos" ? { interval_hours: null, first_dose_time: null } : { interval_hours: INTERVAL_HOURS_BY_OPTION[frequency], first_dose_time: firstDoseTime.value }),
      start_date: startDate.value,
      end_date: buildEndDate(),
      instructions: notes.value.trim() || null,
    });
    push(t("medications.messages.scheduleUpdated"), "success");
  } catch (error: unknown) {
    await handleConflict(error, () => { doseQuantity.value = ""; }, async () => {
      const latest = await getPrescription(resident, prescription);
      selectedMedicationId.value = latest.medication_id;
      medicationName.value = latest.medication?.name ?? "";
      medicationDetail.value = formatMedicationDetail(latest.medication);
      medicationQuery.value = medicationName.value;
      selectedStockUnit.value = (await getMedication(latest.medication_id)).stock_unit;
      unitUnavailable.value = false;
    }, () => { selectedMedicationId.value = null; selectedStockUnit.value = ""; unitUnavailable.value = true; });
    push(
      extractApiErrorLocalized(
        translator,
        error,
        "medications.messages.scheduleUpdateError",
      ),
      "error",
    );
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <div
    class="schedule-edit max-w-4xl mx-auto w-full px-4 py-6 md:px-10 md:py-10"
  >
    <!-- Cabeçalho -->
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <a
          class="inline-flex items-center text-sm font-semibold text-primary hover:underline gap-1 cursor-pointer"
          data-test="btn-back"
          @click="router.push('/medicamentos')"
        >
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          {{ t("medications.actions.backToMedications") }}
        </a>
        <span class="text-outline-variant">•</span>
        <span class="text-xs text-on-surface-variant"
          >{{ t("medications.scheduleForm.badge") }}</span
        >
      </div>
      <div
        class="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-1 gap-4"
      >
        <div>
          <h2 class="headline-lg text-on-background" data-test="page-title">
            {{ t("medications.scheduleForm.editTitle") }}
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            {{ t("medications.scheduleForm.editSubtitle") }}
          </p>
        </div>
      </div>
    </div>

    <!-- Estado de carregamento -->
    <section
      v-if="loading"
      aria-busy="true"
      class="space-y-6 mt-6"
      data-test="schedule-edit-loading"
    >
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse" />
    </section>

    <!-- Estado de erro ao carregar -->
    <section
      v-else-if="loadError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md border border-error/30 mt-6"
      role="alert"
      data-test="schedule-edit-load-error"
    >
      {{ loadError }}
    </section>

    <form
      v-else
      class="space-y-6"
      data-test="schedule-form"
      @submit.prevent="submit"
    >
      <!-- Seção 1: Identificação -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">person</span>
          {{ t("medications.scheduleForm.stepIdentification") }}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label">{{
              t("medications.scheduleForm.residentLabel")
            }}</label>
            <div
              class="flex items-center gap-3 rounded-lg border border-outline-variant/60 bg-surface px-4 py-3"
              data-test="schedule-resident-readonly"
            >
              <div
                class="w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center text-xs font-bold flex-shrink-0"
              >
                {{ getInitials(residentName) }}
              </div>
              <div class="flex flex-col">
                <span class="text-sm font-semibold text-on-surface leading-tight">{{ residentName }}</span>
                <span v-if="residentRoom" class="text-xs text-on-surface-variant">
                  {{ t("medications.scheduleForm.roomLabel") }}
                  {{ residentRoom }}
                </span>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label class="field-label">{{
              t("medications.scheduleForm.medicationLabel")
            }}</label>
            <AutocompleteInput v-model="medicationQuery" option-label="name" :search="searchMedications" :min-chars="2" :placeholder="t('medications.scheduleForm.medicationPlaceholder')" data-test="schedule-medication-search" @select="selectMedication" />
            <p v-if="medicationDetail" class="body-sm text-on-surface-variant" data-test="schedule-medication-detail">{{ medicationDetail }}</p>
          </div>
        </div>
      </section>

      <!-- Seção 2: Prescrição Técnica -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">science</span>
          {{ t("medications.scheduleForm.stepPrescription") }}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label" for="dosagem">{{
              t("medications.scheduleForm.dosageLabel")
            }}</label>
            <input
              id="dosagem"
              v-model="dosage"
              class="field"
              :placeholder="t('medications.scheduleForm.dosagePlaceholder')"
              type="text"
              data-test="schedule-dosage"
            />
            <p
              class="text-[12px] text-on-surface-variant flex items-center mt-1.5 gap-1"
              data-test="dosage-ftu-help"
            >
              <span class="material-symbols-outlined text-[15px] text-primary"
                >info</span
              >
              {{ t("medications.scheduleForm.ftuHelp") }}
            </p>
          </div>
          <div class="form-group">
            <label class="field-label" for="dose-quantity">{{ t("medications.scheduleForm.doseQuantityLabel") }}</label>
            <input id="dose-quantity" v-model="doseQuantity" class="field" type="number" min="0.01" step="0.01" :disabled="selectedMedicationId === null || unitUnavailable" data-test="dose-quantity" @input="doseNeedsReview = false" />
            <span v-if="selectedStockUnit">{{ enumLabel(getStockUnitLabelKey(selectedStockUnit)) }}</span>
            <p class="body-sm">{{ t("medications.scheduleForm.doseQuantityHelp") }}</p>
            <p v-if="unitUnavailable" class="body-sm text-error">{{ t("medications.scheduleForm.doseUnitUnavailable") }}</p>
            <p v-if="doseUnitChanged" class="body-sm text-error">{{ t("medications.scheduleForm.doseUnitChanged") }}</p>
          </div>
          <div class="form-group">
            <label class="field-label" for="via">{{
              t("medications.scheduleForm.routeLabel")
            }}</label>
            <select
              id="via"
              v-model="selectedRoute"
              class="field"
              data-test="schedule-route"
              @change="onRouteChange"
            >
              <option selected disabled value="">
                {{ t("medications.scheduleForm.routePlaceholder") }}
              </option>

              <optgroup
                v-if="recentRoutes.length > 0"
                :label="t('medications.scheduleForm.routeRecentlyUsed')"
                data-test="recent-routes-group"
              >
                <option
                  v-for="recentRoute in recentRoutes"
                  :key="`recent-${recentRoute}`"
                  :value="recentRoute"
                >
                  {{ routeLabel(recentRoute) }}
                </option>
              </optgroup>

              <optgroup
                v-for="group in ROUTE_GROUPS"
                :key="group.labelKey"
                :label="t(group.labelKey)"
              >
                <option
                  v-for="groupRoute in group.routes"
                  :key="groupRoute"
                  :value="groupRoute"
                >
                  {{ routeLabel(groupRoute) }}
                </option>
              </optgroup>
            </select>
          </div>
        </div>
      </section>

      <!-- Seção 3: Agendamento -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">schedule</span>
          {{ t("medications.scheduleForm.stepScheduling") }}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="col-span-full flex flex-col gap-2 mb-2">
            <label class="field-label">{{
              t("medications.scheduleForm.treatmentLabel")
            }}</label>
            <div class="flex p-1 bg-surface-container-low rounded-lg w-fit">
              <button
                type="button"
                class="px-4 py-2 rounded-md label-md font-semibold transition-all"
                :class="
                  treatmentType === 'continuo'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                "
                data-test="btn-continuous"
                @click="toggleTreatment('continuo')"
              >
                {{ t("medications.scheduleForm.treatmentContinuous") }}
              </button>
              <button
                type="button"
                class="px-4 py-2 rounded-md label-md font-semibold transition-all"
                :class="
                  treatmentType === 'periodo'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                "
                data-test="btn-period"
                @click="toggleTreatment('periodo')"
              >
                {{ t("medications.scheduleForm.treatmentPeriod") }}
              </button>
            </div>
          </div>

          <div
            v-if="showDuration"
            class="col-span-full flex flex-col gap-2 mb-4 p-4 bg-surface rounded-lg border border-outline-variant/30"
            data-test="duration-row"
          >
            <label class="field-label">{{
              t("medications.scheduleForm.durationLabel")
            }}</label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="days in DURATION_OPTIONS"
                :key="days"
                type="button"
                class="px-4 py-1.5 rounded-full border body-sm transition-colors"
                :class="
                  selectedDurationDays === days && !showCustomDate
                    ? 'border-primary bg-primary/10 text-primary font-semibold'
                    : 'border-outline-variant hover:bg-primary hover:text-on-primary hover:border-primary'
                "
                :data-test="`btn-duration-${days}`"
                @click="selectDurationDays(days)"
              >
                {{
                  t("medications.scheduleForm.durationDays", { count: days })
                }}
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border body-sm transition-colors flex items-center gap-1"
                :class="
                  showCustomDate
                    ? 'border-primary bg-primary/10 text-primary font-semibold'
                    : 'border-outline-variant hover:bg-primary hover:text-on-primary hover:border-primary'
                "
                data-test="btn-other-date"
                @click="selectCustomDate"
              >
                <span class="material-symbols-outlined text-sm">calendar_today</span>
                {{ t("medications.scheduleForm.durationOtherDate") }}
              </button>
              <input
                v-if="showCustomDate"
                v-model="customDurationDate"
                class="field !w-auto"
                type="date"
                data-test="other-date"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="field-label" for="frequencia">{{
              t("medications.scheduleForm.frequencyLabel")
            }}</label>
            <select
              id="frequencia"
              v-model="selectedFrequency"
              class="field"
              data-test="schedule-frequency"
            >
              <option value="" disabled>{{ t("medications.actions.select") }}</option>
              <option value="sos">{{ t("medications.scheduleForm.asNeeded") }}</option>
              <option
                v-for="freq in FREQUENCIES"
                :key="freq.value"
                :value="freq.value"
              >
                {{ enumLabel(getFrequencyLabelKey(freq.value)) }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label class="field-label" for="data-inicio">{{
              t("medications.scheduleForm.startDateLabel")
            }}</label>
            <input
              id="data-inicio"
              v-model="startDate"
              class="field"
              type="date"
              data-test="schedule-start"
            />
          </div>
          <div class="form-group">
            <label class="field-label" for="hora-primeira">{{
              t("medications.scheduleForm.firstDoseTimeLabel")
            }}</label>
            <input
              id="hora-primeira"
              v-model="firstDoseTime"
              class="field"
              type="time"
              :disabled="selectedFrequency === 'sos'"
              data-test="schedule-first-time"
            />
          </div>
        </div>
      </section>

      <!-- Seção 4: Observações Especiais -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">note_alt</span>
          {{ t("medications.scheduleForm.stepNotes") }}
        </h3>
        <div class="form-group">
          <label class="field-label" for="notas">{{
            t("medications.scheduleForm.notesLabel")
          }}</label>
          <textarea
            id="notas"
            v-model="notes"
            class="field resize-y"
            rows="3"
            :placeholder="t('medications.scheduleForm.notesPlaceholder')"
            data-test="schedule-notes"
          ></textarea>
        </div>
      </section>

      <!-- Botões de ação -->
      <div class="flex flex-col sm:flex-row justify-end items-stretch sm:items-center gap-3 pt-2">
        <p
          v-if="submitError"
          class="body-sm text-error sm:mr-auto"
          data-test="schedule-submit-error"
        >
          {{ submitError }}
        </p>
        <button
          type="button"
          class="w-full sm:w-auto px-6 py-2 rounded-lg label-md text-on-surface-variant hover:bg-surface-container-high transition-colors"
          data-test="btn-cancel"
          @click="router.push('/medicamentos')"
        >
          {{ t("medications.actions.cancel") }}
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="w-full sm:w-auto bg-primary text-on-primary label-md px-6 py-2 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container transition-all h-12 flex items-center justify-center min-w-[200px] disabled:opacity-60"
          data-test="btn-submit-schedule"
        >
          {{
            submitting
              ? t("medications.actions.saving")
              : t("medications.actions.submitEdit")
          }}
        </button>
      </div>
    </form>
  </div>
</template>
