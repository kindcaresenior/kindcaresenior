<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";
import { createPrescription, listMedications } from "../api";
import type { Medication, PrescriptionRouteValue } from "../api";
import { getResident, listResidents } from "@/modules/residentes";
import type { Resident } from "@/modules/residentes";
import { useAuthStore } from "@/shared/stores/auth";
import { useToast } from "@/shared/composables/useToast";
import { extractApiError } from "@/shared/errors";
import {
  ADMINISTRATION_ROUTE_LABELS,
  FREQUENCIES,
  INTERVAL_HOURS_BY_OPTION,
  PRESCRIPTION_ROUTE_VALUES,
  SINGLE_DOSE_OPTION,
  getFormLabel,
  getStockUnitLabel,
  getStorageConditionsLabel,
} from "../constants";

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

const dosage = ref("");
const selectedRoute = ref<string>("");

const selectedFrequency = ref<string | null>(null);
const startDate = ref("");
const firstDoseTime = ref("");
const DURATION_OPTIONS = [1, 2, 7, 14];
const selectedDurationDays = ref<number | null>(null);
const customDurationDate = ref("");
const showCustomDate = ref(false);

const notes = ref("");

const submitting = ref(false);
const submitError = ref<string | null>(null);
const saved = ref(false);

const RECENT_ROUTES_LIMIT = 5;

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
  selectedMedicationId.value = medication.id;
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
  const formLabel = getFormLabel(med.form);
  if (formLabel) return formLabel;
  const storageLabel = getStorageConditionsLabel(med.storage_conditions);
  if (storageLabel) return storageLabel;
  return "Medicamento";
};

const medicationSubtitle = (item: unknown): string => {
  const med = item as Medication;
  const parts: string[] = [];
  const detail = med.active_ingredient || med.dosage;
  if (detail) parts.push(detail);
  if (med.stock_quantity != null) {
    parts.push(
      `Estoque: ${med.stock_quantity} ${getStockUnitLabel(med.stock_unit)}`,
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
  if (selectedResidentId.value === null) return "Selecione um residente.";
  if (selectedMedicationId.value === null)
    return "Selecione um medicamento.";
  if (!dosage.value.trim()) return "Informe a dosagem.";
  if (!selectedRoute.value) return "Selecione a via de administração.";
  if (!selectedFrequency.value) return "Selecione a frequência.";
  if (!startDate.value) return "Informe a data de início.";
  if (!firstDoseTime.value) return "Informe o horário da 1ª dose.";
  if (treatmentType.value === "periodo" && selectedFrequency.value !== SINGLE_DOSE_OPTION) {
    if (showCustomDate.value) {
      if (!customDurationDate.value)
        return "Informe a data final do tratamento.";
      if (customDurationDate.value < startDate.value)
        return "A data final deve ser igual ou posterior à data de início.";
    } else if (selectedDurationDays.value === null) {
      return "Selecione a duração do tratamento.";
    }
  }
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
    submitError.value = "Preencha todos os campos obrigatórios.";
    return;
  }

  submitting.value = true;
  try {
    await createPrescription(residentId, {
      medication_id: medicationId,
      dosage: dosage.value.trim(),
      route: route as PrescriptionRouteValue,
      frequency_type: "fixed",
      interval_hours: INTERVAL_HOURS_BY_OPTION[frequency],
      first_dose_time: firstDoseTime.value,
      start_date: startDate.value,
      end_date: buildEndDate(),
      instructions: notes.value.trim() || null,
    });
    push("Agendamento criado com sucesso!", "success");
    saved.value = true;
  } catch (error: unknown) {
    push(
      extractApiError(
        error,
        "Não foi possível criar o agendamento. Verifique os dados e tente novamente.",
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
          Voltar para Medicamentos
        </a>
        <span class="text-outline-variant">•</span>
        <span class="text-xs text-on-surface-variant"
          >Agendamento de Medicamentos</span
        >
      </div>
      <div
        class="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-1 gap-4"
      >
        <div>
          <h2 class="headline-lg text-on-background" data-test="page-title">
            Criar Agendamento
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            Preencha os detalhes para um novo agendamento de medicamento.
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
          1. Identificação
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label" for="residente">Residente</label>
            <AutocompleteInput
              v-model="residentQuery"
              input-id="residente"
              option-label="name"
              :search="onResidentSearch"
              :min-chars="3"
              :debounce-ms="300"
              :loading="residentSearching"
              placeholder="Digite ao menos 3 letras para buscar"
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
                        Quarto {{ (item as Resident).room }}
                      </span>
                    </div>
                  </div>
                </div>
              </template>
            </AutocompleteInput>
          </div>
          <div class="form-group">
            <label class="field-label" for="medicamento">Medicamento</label>
            <AutocompleteInput
              v-model="medicationQuery"
              input-id="medicamento"
              option-label="name"
              :search="onMedicationSearch"
              :min-chars="2"
              :debounce-ms="300"
              :loading="medicationSearching"
              placeholder="Digite para buscar o medicamento"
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
          2. Prescrição Técnica
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label" for="dosagem">Dosagem</label>
            <input
              id="dosagem"
              v-model="dosage"
              class="field"
              placeholder="Ex: 50mg, 1 comprimido, 10 UI"
              type="text"
              data-test="schedule-dosage"
            />
          </div>
          <div class="form-group">
            <label class="field-label" for="via">Via de Administração</label>
            <select
              id="via"
              v-model="selectedRoute"
              class="field"
              data-test="schedule-route"
              @change="onRouteChange"
            >
              <option selected disabled value="">Selecione a via</option>

              <optgroup
                v-if="recentRoutes.length > 0"
                label="Recentemente utilizadas"
                data-test="recent-routes-group"
              >
                <option
                  v-for="route in recentRoutes"
                  :key="`recent-${route}`"
                  :value="route"
                >
                  {{ ADMINISTRATION_ROUTE_LABELS[route] ?? route }}
                </option>
              </optgroup>

              <optgroup label="Mais utilizadas">
                <option value="oral">Oral</option>
                <option value="ophthalmic">Oftálmica</option>
                <option value="topical">Tópica</option>
                <option value="inhalation">Inalatória</option>
                <option value="nasal">Nasal</option>
              </optgroup>

              <optgroup label="Injetáveis">
                <option value="intravenous">Intravenosa</option>
                <option value="intramuscular">Intramuscular</option>
                <option value="subcutaneous">Subcutânea</option>
                <option value="intradermal">Intradérmica</option>
              </optgroup>

              <optgroup label="Outras vias">
                <option value="sublingual">Sublingual</option>
                <option value="buccal">Bucal</option>
                <option value="otic">Otológica</option>
                <option value="rectal">Retal</option>
                <option value="vaginal">Vaginal</option>
                <option value="transdermal">Transdérmica</option>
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
          3. Agendamento
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="col-span-full flex flex-col gap-2 mb-2">
            <label class="field-label">Tipo de Tratamento</label>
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
                Uso Contínuo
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
                Período Determinado
              </button>
            </div>
          </div>

          <div
            v-if="showDuration"
            class="col-span-full flex flex-col gap-2 mb-4 p-4 bg-surface rounded-lg border border-outline-variant/30"
            data-test="duration-row"
          >
            <label class="field-label">Duração do Tratamento</label>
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
                {{ days }} {{ days === 1 ? "dia" : "dias" }}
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
                Outra data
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
            <label class="field-label" for="frequencia">Frequência</label>
            <select
              id="frequencia"
              v-model="selectedFrequency"
              class="field"
              data-test="schedule-frequency"
            >
              <option value="" disabled>Selecione</option>
              <option
                v-for="freq in FREQUENCIES"
                :key="freq.value"
                :value="freq.value"
              >
                {{ freq.label }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label class="field-label" for="data-inicio">Data de Início</label>
            <input
              id="data-inicio"
              v-model="startDate"
              class="field"
              type="date"
              data-test="schedule-start"
            />
          </div>
          <div class="form-group">
            <label class="field-label" for="hora-primeira">Horário da 1ª Dose</label>
            <input
              id="hora-primeira"
              v-model="firstDoseTime"
              class="field"
              type="time"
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
          4. Observações Especiais
        </h3>
        <div class="form-group">
          <label class="field-label" for="notas">Notas adicionais (opcional)</label>
          <textarea
            id="notas"
            v-model="notes"
            class="field resize-y"
            rows="3"
            placeholder="Insira recomendações, como 'tomar em jejum', 'verificar pressão antes', etc."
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
          Cancelar
        </button>
        <button
          type="submit"
          :disabled="submitting || saved"
          class="w-full sm:w-auto bg-primary text-on-primary label-md px-6 py-2 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container transition-all h-12 flex items-center justify-center min-w-[200px] disabled:opacity-60"
          data-test="btn-submit-schedule"
        >
          {{ submitting ? "Salvando..." : "Criar Agendamento" }}
        </button>
        <button
          v-if="saved"
          type="button"
          class="w-full sm:w-auto border border-primary text-primary label-md px-6 py-2 rounded-lg bg-transparent hover:bg-primary/5 transition-colors h-12 flex items-center justify-center min-w-[200px] gap-1.5"
          data-test="btn-new-schedule"
          @click="resetForm"
        >
          <span class="material-symbols-outlined text-[18px]">add</span>
          Criar novo registro
        </button>
      </div>
    </form>
  </div>
</template>
