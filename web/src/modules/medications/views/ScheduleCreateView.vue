<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { isValidDoseQuantity } from "../domain/dose-quantity";
import { useDoseConflict } from "../composables/useDoseConflict";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { createPrescription, getMedication, listMedications } from "../api";
import type { Medication, PrescriptionRouteValue } from "../api";
import { getResident, listResidents } from "@/modules/residentes";
import type { Resident } from "@/modules/residentes";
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
  getStorageConditionsLabelKey,
} from "../constants";

const { t, te } = useTranslator();
const translator = { t, te } satisfies Translator;
const enumLabel = (key: string): string => (te(key) ? t(key) : key);

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { push } = useToast();

const treatmentType = ref<"continuo" | "periodo">("continuo");
const showDuration = ref(false);

const residentQuery = ref("");
const prefilledResidentId = ref<number | null>(null);
const prefilledResidentName = ref("");
const residentSearching = ref(false);
const selectedResidentId = ref<number | null>(null);

const medicationQuery = ref("");
const medicationSearching = ref(false);
const selectedMedicationId = ref<number | null>(null);
const selectedMedicationName = ref("");
const selectedStockUnit = ref("");
const doseQuantity = ref("");
const { doseUnitChanged, doseNeedsReview, handleConflict, consumeReview } = useDoseConflict();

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

const submitting = ref(false);
const submitError = ref<string | null>(null);
const saved = ref(false);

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

const saveRecentRoute = (route: string) => {
  if (!route || !PRESCRIPTION_ROUTE_VALUES.includes(route)) return;
  const filtered = recentRoutes.value.filter((r) => r !== route);
  const updated = [route, ...filtered].slice(0, RECENT_ROUTES_LIMIT);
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

const onResidentSearch = async (q: string) => {
  if (q.length < 3) return [];
  residentSearching.value = true;
  try {
    const res = await listResidents(1, { search: q, status: "active" });
    return res.data.slice(0, 5);
  } catch {
    return [];
  } finally {
    residentSearching.value = false;
  }
};

const onResidentSelect = (item: unknown) => {
  const resident = item as Resident;
  selectedResidentId.value = resident.id;
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

const onMedicationSearch = async (q: string) => {
  if (q.length < 2) return [];
  medicationSearching.value = true;
  try {
    const meds = await listMedications({ search: q, page: 1 });
    return meds.slice(0, 5);
  } catch {
    return [];
  } finally {
    medicationSearching.value = false;
  }
};

const onMedicationSelect = (item: unknown) => {
  const medication = item as Medication;
  doseNeedsReview.value = false;
  if (selectedStockUnit.value && selectedStockUnit.value !== medication.stock_unit) {
    doseQuantity.value = "";
    doseUnitChanged.value = true;
  }
  selectedStockUnit.value = medication.stock_unit;
  selectedMedicationId.value = medication.id;
  selectedMedicationName.value = medication.name;
};

const isSelectedMedication = (item: unknown): boolean =>
  (item as Medication).id === selectedMedicationId.value;

const medicationIcon = (item: unknown): string => {
  const med = item as Medication;
  if (med.form === "injectable") return "vaccines";
  if (med.form === "topical") return "medication_liquid";
  return "pill";
};

const medicationBadge = (item: unknown): string => {
  const med = item as Medication;
  const formLabel = getFormLabelKey(med.form);
  if (formLabel) return enumLabel(formLabel);
  const storageLabel = getStorageConditionsLabelKey(med.storage_conditions);
  if (storageLabel) return enumLabel(storageLabel);
  return t("medications.terms.medicationFallback");
};

const medicationSubtitle = (item: unknown): string => {
  const med = item as Medication;
  const parts: string[] = [];
  const detail = med.active_ingredient || med.dosage;
  if (detail) parts.push(detail);
  if (med.stock_quantity != null) {
    parts.push(
      t("medications.messages.stockSummary", {
        quantity: med.stock_quantity,
        unit: enumLabel(getStockUnitLabelKey(med.stock_unit)),
      }),
    );
  }
  return parts.join(" • ");
};

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

const buildEndDate = (): string | null => {
  if (selectedFrequency.value === SINGLE_DOSE_OPTION) {
    return startDate.value;
  }
  if (treatmentType.value === "periodo") {
    if (showCustomDate.value) return customDurationDate.value;
    if (selectedDurationDays.value !== null) {
      return addDays(startDate.value, selectedDurationDays.value - 1);
    }
  }
  return null;
};

const validate = (): string | null => {
  if (selectedResidentId.value === null) return t("medications.messages.selectResident");
  if (selectedMedicationId.value === null || medicationQuery.value.trim() !== selectedMedicationName.value) return t("medications.messages.selectMedication");
  if (!dosage.value.trim()) return t("medications.messages.informDosage");
  if (!selectedRoute.value) return t("medications.messages.selectRoute");
  if (!selectedFrequency.value) return t("medications.messages.selectFrequency");
  if (!startDate.value) return t("medications.messages.informStartDate");
  if (selectedFrequency.value !== "sos" && !firstDoseTime.value) return t("medications.messages.informFirstDose");
  if (treatmentType.value === "periodo" && selectedFrequency.value !== SINGLE_DOSE_OPTION) {
    if (showCustomDate.value) {
      if (!customDurationDate.value) return t("medications.messages.informEndDate");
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

const applyResidentPrefill = async () => {
  const raw = route.query.resident;
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(id) || id <= 0) return;

  try {
    const resident = await getResident(id);
    prefilledResidentId.value = resident.id;
    prefilledResidentName.value = resident.name;
    selectedResidentId.value = resident.id;
    residentQuery.value = resident.name;
  } catch {
    // leave empty so the user can search manually
  }
};

const resetForm = () => {
  treatmentType.value = "continuo";
  showDuration.value = false;
  residentQuery.value = prefilledResidentName.value;
  selectedResidentId.value = prefilledResidentId.value;
  medicationQuery.value = "";
  selectedMedicationId.value = null;
  selectedMedicationName.value = "";
  selectedStockUnit.value = "";
  doseQuantity.value = "";
  doseUnitChanged.value = false;
  doseNeedsReview.value = false;
  dosage.value = "";
  selectedRoute.value = "";
  selectedFrequency.value = null;
  startDate.value = "";
  firstDoseTime.value = "";
  selectedDurationDays.value = null;
  customDurationDate.value = "";
  showCustomDate.value = false;
  notes.value = "";
  submitError.value = null;
  submitting.value = false;
  saved.value = false;
};

onMounted(() => {
  void applyResidentPrefill();
});

const submit = async () => {
  if (submitting.value || saved.value) return;
  submitError.value = null;

  const validationError = validate();
  if (validationError) {
    submitError.value = validationError;
    return;
  }

  const residentId = selectedResidentId.value;
  const medicationId = selectedMedicationId.value;
  const frequency = selectedFrequency.value;
  const route = selectedRoute.value;
  if (residentId === null || medicationId === null || !frequency || !route) {
    submitError.value = t("medications.messages.requiredFields");
    return;
  }

  submitting.value = true;
  try {
    await createPrescription(residentId, {
      medication_id: medicationId,
      dosage: dosage.value.trim(),
      dose_quantity: doseQuantity.value !== "" ? Number(doseQuantity.value) : null,
      ...(doseQuantity.value !== "" ? { expected_stock_unit: selectedStockUnit.value } : {}),
      route: route as PrescriptionRouteValue,
      frequency_type: frequency === "sos" ? "sos" : "fixed",
      ...(frequency === "sos" ? {} : { interval_hours: INTERVAL_HOURS_BY_OPTION[frequency], first_dose_time: firstDoseTime.value }),
      start_date: startDate.value,
      end_date: buildEndDate(),
      instructions: notes.value.trim() || null,
    });
    push(t("medications.messages.scheduleCreated"), "success");
    saved.value = true;
  } catch (error: unknown) {
    await handleConflict(error, () => { doseQuantity.value = ""; }, async () => {
      selectedStockUnit.value = (await getMedication(medicationId)).stock_unit;
    }, () => { selectedMedicationId.value = null; selectedStockUnit.value = ""; });
    push(
      extractApiErrorLocalized(
        translator,
        error,
        "medications.messages.scheduleCreateError",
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
    class="schedule-create max-w-4xl mx-auto w-full px-4 py-6 md:px-10 md:py-10"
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
            {{ t("medications.scheduleForm.createTitle") }}
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            {{ t("medications.scheduleForm.createSubtitle") }}
          </p>
        </div>
      </div>
    </div>

    <form class="space-y-6" data-test="schedule-form" @submit.prevent="submit">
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
            <label class="field-label" for="residente">{{
              t("medications.scheduleForm.residentLabel")
            }}</label>
            <AutocompleteInput
              v-model="residentQuery"
              input-id="residente"
              option-label="name"
              :search="onResidentSearch"
              :min-chars="3"
              :debounce-ms="300"
              :loading="residentSearching"
              :placeholder="t('medications.scheduleForm.residentPlaceholder')"
              data-test="schedule-resident"
              @select="onResidentSelect"
            >
              <template #item="{ item }">
                <div class="flex items-center justify-between gap-2 w-full">
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center text-xs font-bold flex-shrink-0">
                      {{ getInitials((item as Resident).name) }}
                    </div>
                    <div class="flex flex-col">
                      <span class="text-sm font-semibold text-on-surface leading-tight">{{ (item as Resident).name }}</span>
                      <span v-if="(item as Resident).room" class="text-xs text-on-surface-variant">
                        {{ t("medications.scheduleForm.roomLabel") }}
                        {{ (item as Resident).room }}
                      </span>
                    </div>
                  </div>
                </div>
              </template>
            </AutocompleteInput>
          </div>
          <div class="form-group">
            <label class="field-label" for="medicamento">{{
              t("medications.scheduleForm.medicationLabel")
            }}</label>
            <AutocompleteInput
              v-model="medicationQuery"
              input-id="medicamento"
              option-label="name"
              :search="onMedicationSearch"
              :min-chars="2"
              :debounce-ms="300"
              :loading="medicationSearching"
              :placeholder="t('medications.scheduleForm.medicationPlaceholder')"
              data-test="schedule-medication"
              @select="onMedicationSelect"
            >
              <template #item="{ item }">
                <div class="flex items-center justify-between gap-2 w-full">
                  <div class="flex items-center gap-3">
                    <div
                      class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      :class="
                        isSelectedMedication(item)
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'bg-surface-container-high text-on-surface-variant'
                      "
                    >
                      <span class="material-symbols-outlined text-base">{{
                        medicationIcon(item)
                      }}</span>
                    </div>
                    <div class="flex flex-col">
                      <span
                        class="body-md font-semibold text-on-surface leading-tight"
                        >{{ (item as Medication).name }}</span
                      >
                      <span class="body-sm text-on-surface-variant text-xs">{{
                        medicationSubtitle(item)
                      }}</span>
                    </div>
                  </div>
                  <span
                    v-if="isSelectedMedication(item)"
                    class="material-symbols-outlined text-primary text-lg"
                    >check_circle</span
                  >
                  <span
                    v-else
                    class="text-xs text-outline font-medium px-2 py-0.5 rounded bg-surface-container-low"
                    >{{ medicationBadge(item) }}</span
                  >
                </div>
              </template>
            </AutocompleteInput>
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
            <input id="dose-quantity" v-model="doseQuantity" class="field" type="number" min="0.01" step="0.01" :disabled="selectedMedicationId === null" data-test="dose-quantity" @input="doseNeedsReview = false" />
            <span v-if="selectedStockUnit">{{ enumLabel(getStockUnitLabelKey(selectedStockUnit)) }}</span>
            <p class="body-sm">{{ t("medications.scheduleForm.doseQuantityHelp") }}</p>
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
                  v-for="route in recentRoutes"
                  :key="`recent-${route}`"
                  :value="route"
                >
                  {{ routeLabel(route) }}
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
            <label class="field-label">{{ t("medications.scheduleForm.treatmentLabel") }}</label>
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
            <label class="field-label">{{ t("medications.scheduleForm.durationLabel") }}</label>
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
                {{ t("medications.scheduleForm.durationDays", { count: days }) }}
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
          :disabled="submitting || saved"
          class="w-full sm:w-auto bg-primary text-on-primary label-md px-6 py-2 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container transition-all h-12 flex items-center justify-center min-w-[200px] disabled:opacity-60"
          data-test="btn-submit-schedule"
        >
          {{ submitting ? t("medications.actions.saving") : t("medications.actions.submitCreate") }}
        </button>
        <button
          v-if="saved"
          type="button"
          class="w-full sm:w-auto border border-primary text-primary label-md px-6 py-2 rounded-lg bg-transparent hover:bg-primary/5 transition-colors h-12 flex items-center justify-center min-w-[200px] gap-1.5"
          data-test="btn-new-schedule"
          @click="resetForm"
        >
          <span class="material-symbols-outlined text-[18px]">add</span>
          {{ t("medications.actions.newRecord") }}
        </button>
      </div>
    </form>
  </div>
</template>
