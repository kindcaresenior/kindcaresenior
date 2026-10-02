<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import { useHealthRecordsStore } from "@/modules/health-records";
import type { HealthRecord } from "@/modules/health-records";
import { usePermission } from "@/shared/composables/usePermission";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";

const props = defineProps<{ residentId: number }>();

const { hasRole } = usePermission();
const { t, d } = useLocale();
const store = useHealthRecordsStore();
const { records, loading, error } = storeToRefs(store);

const canWrite = computed(() => hasRole(["admin", "nurse"]));

const editing = ref(false);
const editingId = ref<number | null>(null);

const form = reactive({
  category: "diagnostico",
  condition: "",
  description: "",
  diagnosed_at: "",
  status: "active",
  doctor: "",
});

onMounted(() => {
  store.loadAll(props.residentId);
});

// Categorização dos registros
const detectCategory = (
  record: HealthRecord
): "diagnostico" | "cirurgia" | "antecedente" | "preexistente" => {
  const text = `${record.condition} ${record.description || ""}`.toLowerCase();
  if (
    text.includes("cirurgia") ||
    text.includes("procedimento") ||
    text.includes("colecistectomia") ||
    text.includes("artroplastia") ||
    text.includes("apendicectomia")
  ) {
    return "cirurgia";
  }
  if (
    text.includes("antecedente") ||
    text.includes("familiar") ||
    text.includes("pai") ||
    text.includes("mãe") ||
    text.includes("irmão")
  ) {
    return "antecedente";
  }
  if (
    record.status === "resolved" ||
    record.status === "in_monitoring" ||
    text.includes("pré-existente")
  ) {
    return "preexistente";
  }
  return "diagnostico";
};

const activeDiagnoses = computed(() => {
  return records.value.filter((r) => detectCategory(r) === "diagnostico");
});

const surgeries = computed(() => {
  return records.value.filter((r) => detectCategory(r) === "cirurgia");
});

const familyHistory = computed(() => {
  return records.value.filter((r) => detectCategory(r) === "antecedente");
});

const otherRecords = computed(() => {
  return records.value.filter((r) => detectCategory(r) === "preexistente");
});

// Helper de ícones de diagnósticos
const getConditionIcon = (condition: string): string => {
  const lower = condition.toLowerCase();
  if (
    lower.includes("hipertens") ||
    lower.includes("cardio") ||
    lower.includes("coraç") ||
    lower.includes("press")
  ) {
    return "monitor_heart";
  }
  if (lower.includes("diabet") || lower.includes("glicem") || lower.includes("sangue")) {
    return "bloodtype";
  }
  if (
    lower.includes("alzheimer") ||
    lower.includes("cognit") ||
    lower.includes("demên") ||
    lower.includes("neuro")
  ) {
    return "neurology";
  }
  if (lower.includes("pulm") || lower.includes("respirat") || lower.includes("asma")) {
    return "pulmonology";
  }
  if (lower.includes("rim") || lower.includes("renal")) {
    return "nephrology";
  }
  return "medical_information";
};

const getStatusLabel = (status: string | null): string => {
  switch (status) {
    // `ativo`/`curado` são valores legados que o backend já gravou.
    case "active":
    case "ativo":
      return t("residents.healthRecords.status.active");
    case "resolved":
    case "curado":
      return t("residents.healthRecords.status.resolved");
    case "in_monitoring":
      return t("residents.healthRecords.status.in_monitoring");
    default:
      return status ? status : t("residents.healthRecords.status.active");
  }
};

const formatYearOrDate = (dateStr?: string | null): string => {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  if (/^\d{4}$/.test(trimmed)) return trimmed;
  // `parseDate` (e não `new Date`) porque `diagnosed_at` chega como data pura
  // ("2021-03-15"), lida como UTC e exibida um dia antes no Brasil.
  const parsedDate = parseDate(trimmed);
  return parsedDate
    ? d(parsedDate, { year: "numeric", month: "short", day: "numeric" })
    : trimmed;
};

const formatDiagnosedText = (dateStr?: string | null): string => {
  if (!dateStr) return t("residents.healthRecords.fields.diagnosed");
  const formatted = formatYearOrDate(dateStr);
  return t("residents.healthRecords.fields.diagnosedOn", { date: formatted });
};

const stripDoctorLine = (description: string): string =>
  description.replace(/\n?Profissional:[^\n]*/g, "").replace(/\n{2,}/g, "\n").trim();

const extractDoctor = (description: string | null | undefined): string => {
  if (!description) return "";
  const match = description.match(/(?:^|\n)Profissional:\s*([^\n]+)/);
  return match ? match[1].trim() : "";
};

const openCreate = () => {
  editingId.value = null;
  store.clearError();
  form.category = "diagnostico";
  form.condition = "";
  form.description = "";
  form.diagnosed_at = "";
  form.status = "active";
  form.doctor = "";
  editing.value = true;
};

const openEdit = (record: HealthRecord) => {
  editingId.value = record.id;
  store.clearError();
  form.category = detectCategory(record);
  form.condition = record.condition;
  form.doctor = extractDoctor(record.description);
  form.description = stripDoctorLine(record.description ?? "");
  form.diagnosed_at = record.diagnosed_at ? record.diagnosed_at.slice(0, 10) : "";
  form.status = record.status ?? "active";
  editing.value = true;
};

const cancelEdit = () => {
  editing.value = false;
  editingId.value = null;
  store.clearError();
};

const onSubmit = async () => {
  let combinedDescription = stripDoctorLine(form.description || "");
  if (form.doctor?.trim()) {
    combinedDescription = combinedDescription
      ? `${combinedDescription}\nProfissional: ${form.doctor.trim()}`
      : `Profissional: ${form.doctor.trim()}`;
  }

  const payload = {
    condition: form.condition,
    description: combinedDescription || null,
    diagnosed_at: form.diagnosed_at || null,
    status: form.status,
  };

  try {
    if (editingId.value) {
      await store.update(props.residentId, editingId.value, payload);
    } else {
      await store.create(props.residentId, payload);
    }
    cancelEdit();
  } catch {
    // error reflected in store error and displayed inside the modal
  }
};

const onRemove = async (recordId: number) => {
  if (!window.confirm(t("residents.healthRecords.messages.confirmRemove"))) return;
  try {
    await store.remove(props.residentId, recordId);
  } catch {
    // Erro é capturado no store
  }
};
</script>

<template>
  <section class="bg-surface rounded-xl p-6 md:p-8 shadow-sm border border-surface-variant/40">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h2 class="headline-md font-bold text-on-surface">
          {{ t("residents.healthRecords.title") }}
        </h2>
        <p class="body-sm text-on-surface-variant mt-0.5">
          {{ t("residents.healthRecords.subtitle") }}
        </p>
      </div>
      <button
        v-if="canWrite"
        class="border-2 border-primary text-primary hover:bg-primary/5 font-semibold label-md py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors h-10 shrink-0 self-start sm:self-auto"
        data-test="btn-add-health-record"
        @click="openCreate"
      >
        <span class="material-symbols-outlined text-[20px]">add</span>
        {{ t("residents.healthRecords.actions.add") }}
      </button>
    </div>

    <!-- State: Loading -->
    <div v-if="loading" aria-busy="true" class="space-y-4">
      <div class="h-6 bg-surface-container-high rounded animate-pulse w-48 mb-2" />
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="h-24 bg-surface-container-high rounded-xl animate-pulse" />
        <div class="h-24 bg-surface-container-high rounded-xl animate-pulse" />
      </div>
      <div class="h-28 bg-surface-container-high rounded-xl animate-pulse mt-6" />
    </div>

    <!-- State: Error -->
    <div
      v-else-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="health-error"
    >
      {{ error }}
    </div>

    <!-- State: ContentLoaded -->
    <div v-else class="flex flex-col gap-8">
      <!-- Empty State Geral (nenhum registro) -->
      <div
        v-if="!records.length"
        class="bg-surface-container-low/50 border border-dashed border-surface-variant rounded-xl p-8 text-center flex flex-col items-center justify-center"
      >
        <div
          class="w-14 h-14 rounded-full bg-primary-container/20 text-primary flex items-center justify-center mb-3"
        >
          <span class="material-symbols-outlined text-[32px]">medical_services</span>
        </div>
        <h3 class="title-md font-bold text-on-surface mb-1">
          {{ t("residents.healthRecords.empty.title") }}
        </h3>
        <p class="body-sm text-on-surface-variant max-w-md mb-4">
          {{ t("residents.healthRecords.empty.description") }}
        </p>
        <button
          v-if="canWrite"
          class="bg-primary hover:bg-primary/90 text-on-primary font-semibold label-md py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors"
          @click="openCreate"
        >
          <span class="material-symbols-outlined text-[20px]">add</span>
          {{ t("residents.healthRecords.actions.addFirst") }}
        </button>
      </div>

      <template v-else>
        <!-- GRUPO 1: Diagnósticos Ativos -->
        <div v-if="activeDiagnoses.length" class="flex flex-col gap-3">
          <h3 class="label-md font-bold text-on-surface-variant uppercase tracking-wider">
            {{
              t("residents.healthRecords.groups.activeDiagnoses", {
                count: activeDiagnoses.length,
              })
            }}
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              v-for="record in activeDiagnoses"
              :key="record.id"
              class="bg-surface-container-low border border-surface-variant rounded-xl p-4 flex items-start justify-between gap-4 group hover:border-primary/40 transition-all relative shadow-sm"
              data-test="health-record-item"
            >
              <div class="flex items-start gap-3.5 min-w-0">
                <div
                  class="w-11 h-11 rounded-full bg-primary-container/20 flex items-center justify-center text-primary shrink-0"
                >
                  <span class="material-symbols-outlined text-[22px]">
                    {{ getConditionIcon(record.condition) }}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <p class="font-bold body-md text-on-surface truncate">
                      {{ record.condition }}
                    </p>
                    <span
                      class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-container/15 text-primary"
                    >
                      {{ getStatusLabel(record.status) }}
                    </span>
                  </div>
                  <p class="body-sm text-on-surface-variant mt-0.5">
                    {{ formatDiagnosedText(record.diagnosed_at) }}
                  </p>
                  <p
                    v-if="record.description"
                    class="body-sm text-on-surface/80 mt-1.5 line-clamp-2"
                  >
                    {{ record.description }}
                  </p>
                </div>
              </div>

              <!-- Ações (Editar / Excluir) -->
              <div v-if="canWrite" class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.edit')"
                  data-test="btn-edit-health-record"
                  @click="openEdit(record)"
                >
                  <span class="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-error hover:bg-error-container/20 p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.delete')"
                  data-test="btn-remove-health-record"
                  @click="onRemove(record.id)"
                >
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- GRUPO 2: Cirurgias e Procedimentos -->
        <div v-if="surgeries.length" class="flex flex-col gap-3">
          <h3 class="label-md font-bold text-on-surface-variant uppercase tracking-wider">
            {{ t("residents.healthRecords.groups.surgeries", { count: surgeries.length }) }}
          </h3>
          <div
            class="bg-surface-container-low border border-surface-variant rounded-xl overflow-hidden divide-y divide-surface-variant shadow-sm"
          >
            <div
              v-for="record in surgeries"
              :key="record.id"
              class="p-4 flex items-center justify-between gap-4 hover:bg-surface-container/60 transition-colors"
              data-test="health-record-item"
            >
              <div class="flex items-center gap-3.5 min-w-0">
                <div
                  class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant shrink-0"
                >
                  <span class="material-symbols-outlined text-[20px]">history_edu</span>
                </div>
                <div class="min-w-0">
                  <span class="body-md font-semibold text-on-surface truncate block">
                    {{ record.condition }}
                  </span>
                  <p
                    v-if="record.description"
                    class="body-sm text-on-surface-variant truncate"
                  >
                    {{ record.description }}
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-3 shrink-0">
                <span class="body-sm text-on-surface-variant font-medium">
                  {{ formatYearOrDate(record.diagnosed_at) }}
                </span>
                <div v-if="canWrite" class="flex items-center gap-1">
                  <button
                    type="button"
                    class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-lg transition-colors"
                    :title="t('common.actions.edit')"
                    data-test="btn-edit-health-record"
                    @click="openEdit(record)"
                  >
                    <span class="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                  <button
                    type="button"
                    class="text-on-surface-variant hover:text-error hover:bg-error-container/20 p-1.5 rounded-lg transition-colors"
                    :title="t('common.actions.delete')"
                    data-test="btn-remove-health-record"
                    @click="onRemove(record.id)"
                  >
                    <span class="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- GRUPO 3: Antecedentes Familiares -->
        <div v-if="familyHistory.length" class="flex flex-col gap-3">
          <h3 class="label-md font-bold text-on-surface-variant uppercase tracking-wider">
            {{
              t("residents.healthRecords.groups.familyHistory", {
                count: familyHistory.length,
              })
            }}
          </h3>
          <div class="space-y-3">
            <div
              v-for="record in familyHistory"
              :key="record.id"
              class="bg-surface-container-low border border-surface-variant rounded-xl p-4 flex items-start justify-between gap-4 shadow-sm"
              data-test="health-record-item"
            >
              <div class="flex items-start gap-3.5">
                <div
                  class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant shrink-0"
                >
                  <span class="material-symbols-outlined text-[20px]">family_restroom</span>
                </div>
                <div>
                  <h4 class="font-bold body-md text-on-surface mb-0.5">
                    {{ record.condition }}
                  </h4>
                  <p class="body-md text-on-surface/90 leading-relaxed">
                    {{
                      record.description || t("residents.healthRecords.empty.familyHistoryFallback")
                    }}
                  </p>
                  <span
                    v-if="record.diagnosed_at"
                    class="body-sm text-on-surface-variant mt-1 inline-block"
                  >
                    {{
                      t("residents.healthRecords.fields.recordedOn", {
                        date: formatYearOrDate(record.diagnosed_at),
                      })
                    }}
                  </span>
                </div>
              </div>

              <div v-if="canWrite" class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.edit')"
                  data-test="btn-edit-health-record"
                  @click="openEdit(record)"
                >
                  <span class="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-error hover:bg-error-container/20 p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.delete')"
                  data-test="btn-remove-health-record"
                  @click="onRemove(record.id)"
                >
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- GRUPO 4: Outras Condições / Histórico Pregresso -->
        <div v-if="otherRecords.length" class="flex flex-col gap-3">
          <h3 class="label-md font-bold text-on-surface-variant uppercase tracking-wider">
            {{
              t("residents.healthRecords.groups.otherConditions", {
                count: otherRecords.length,
              })
            }}
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              v-for="record in otherRecords"
              :key="record.id"
              class="bg-surface-container-low border border-surface-variant rounded-xl p-4 flex items-start justify-between gap-4 shadow-sm"
              data-test="health-record-item"
            >
              <div class="flex items-start gap-3.5 min-w-0">
                <div
                  class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant shrink-0"
                >
                  <span class="material-symbols-outlined text-[20px]">clinical_notes</span>
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold body-md text-on-surface truncate">
                      {{ record.condition }}
                    </span>
                    <span
                      class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant"
                    >
                      {{ getStatusLabel(record.status) }}
                    </span>
                  </div>
                  <p v-if="record.diagnosed_at" class="body-sm text-on-surface-variant mt-0.5">
                    {{ formatDiagnosedText(record.diagnosed_at) }}
                  </p>
                  <p v-if="record.description" class="body-sm text-on-surface-variant mt-1">
                    {{ record.description }}
                  </p>
                </div>
              </div>

              <div v-if="canWrite" class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.edit')"
                  data-test="btn-edit-health-record"
                  @click="openEdit(record)"
                >
                  <span class="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button
                  type="button"
                  class="text-on-surface-variant hover:text-error hover:bg-error-container/20 p-1.5 rounded-lg transition-colors"
                  :title="t('common.actions.delete')"
                  data-test="btn-remove-health-record"
                  @click="onRemove(record.id)"
                >
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Modal Adicionar/Editar Registro (Template Google Stitch) -->
    <div
      v-if="editing"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-opacity"
      @click.self="cancelEdit"
    >
      <div
        class="bg-surface rounded-xl shadow-2xl border border-surface-variant w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <!-- Modal Header -->
        <div
          class="p-6 border-b border-surface-variant flex items-start justify-between bg-surface-container-low/50"
        >
          <div class="flex items-center gap-4">
            <div
              class="w-12 h-12 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary shrink-0"
            >
              <span class="material-symbols-outlined text-[28px]">medical_services</span>
            </div>
            <div>
              <h3 class="headline-md font-bold text-on-surface">
                {{
                  editingId
                    ? t("residents.healthRecords.modal.editTitle")
                    : t("residents.healthRecords.modal.addTitle")
                }}
              </h3>
              <p class="body-sm text-on-surface-variant">
                {{ t("residents.healthRecords.modal.subtitle") }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg hover:bg-surface-container transition-colors"
            :title="t('common.actions.close')"
            @click="cancelEdit"
          >
            <span class="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        <!-- Modal Body / Form -->
        <form
          class="p-6 overflow-y-auto flex flex-col gap-4 flex-grow"
          data-test="health-form"
          @submit.prevent="onSubmit"
        >
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Categoria / Tipo -->
            <div class="flex flex-col gap-1.5">
              <label class="label-md font-bold text-on-surface flex items-center gap-1">
                {{ t("residents.healthRecords.fields.category") }}
                <span class="text-secondary">*</span>
              </label>
              <select
                v-model="form.category"
                class="w-full bg-surface-container-low border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all"
              >
                <option value="diagnostico">
                  {{ t("residents.healthRecords.fields.categoryOptions.activeDiagnosis") }}
                </option>
                <option value="cirurgia">
                  {{ t("residents.healthRecords.fields.categoryOptions.surgery") }}
                </option>
                <option value="antecedente">
                  {{ t("residents.healthRecords.fields.categoryOptions.familyHistory") }}
                </option>
                <option value="preexistente">
                  {{ t("residents.healthRecords.fields.categoryOptions.preexisting") }}
                </option>
              </select>
            </div>

            <!-- Status / Gravidade -->
            <div class="flex flex-col gap-1.5">
              <label
                class="label-md font-bold text-on-surface flex items-center gap-1"
                for="health-status"
              >
                {{ t("residents.healthRecords.fields.status") }}
                <span class="text-secondary">*</span>
              </label>
              <select
                id="health-status"
                v-model="form.status"
                class="w-full bg-surface-container-low border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all"
              >
                <option value="active">
                  {{ t("residents.healthRecords.fields.statusOptions.active") }}
                </option>
                <option value="in_monitoring">
                  {{ t("residents.healthRecords.fields.statusOptions.in_monitoring") }}
                </option>
                <option value="resolved">
                  {{ t("residents.healthRecords.fields.statusOptions.resolved") }}
                </option>
              </select>
            </div>
          </div>

          <!-- Título do Registro -->
          <div class="flex flex-col gap-1.5">
            <label
              class="label-md font-bold text-on-surface flex items-center gap-1"
              for="health-condition"
            >
              {{ t("residents.healthRecords.fields.condition") }}
              <span class="text-secondary">*</span>
            </label>
            <input
              id="health-condition"
              v-model="form.condition"
              type="text"
              required
              class="w-full bg-surface-container-low border border-surface-variant rounded-lg px-3 py-2 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all"
              :placeholder="t('residents.healthRecords.fields.conditionPlaceholder')"
            />
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Data / Ano -->
            <div class="flex flex-col gap-1.5">
              <label class="label-md font-bold text-on-surface" for="health-diagnosed">
                {{ t("residents.healthRecords.fields.diagnosedAt") }}
              </label>
              <div class="relative">
                <input
                  id="health-diagnosed"
                  v-model="form.diagnosed_at"
                  type="date"
                  class="w-full bg-surface-container-low border border-surface-variant rounded-lg pl-3 pr-10 py-2 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                />
                <span
                  class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px] pointer-events-none"
                >
                  calendar_today
                </span>
              </div>
            </div>

            <!-- Profissional Responsável -->
            <div class="flex flex-col gap-1.5">
              <label class="label-md font-bold text-on-surface" for="health-doctor">
                {{ t("residents.healthRecords.fields.doctor") }}
              </label>
              <div class="relative">
                <input
                  id="health-doctor"
                  v-model="form.doctor"
                  type="text"
                  class="w-full bg-surface-container-low border border-surface-variant rounded-lg pl-3 pr-10 py-2 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                  :placeholder="t('residents.healthRecords.fields.doctorPlaceholder')"
                />
                <span
                  class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px] pointer-events-none"
                >
                  person
                </span>
              </div>
            </div>
          </div>

          <!-- Observações Clínicas -->
          <div class="flex flex-col gap-1.5">
            <label class="label-md font-bold text-on-surface" for="health-description">
              {{ t("residents.healthRecords.fields.description") }}
            </label>
            <textarea
              id="health-description"
              v-model="form.description"
              rows="3"
              class="w-full bg-surface-container-low border border-surface-variant rounded-lg p-3 body-md text-on-surface focus:ring-2 focus:ring-primary focus:border-primary transition-all resize-none"
              :placeholder="t('residents.healthRecords.fields.descriptionPlaceholder')"
            />
          </div>

          <!-- Modal error (visible above the footer, never behind the backdrop) -->
          <div
            v-if="error"
            class="rounded-lg bg-error-container text-on-error-container body-sm p-3"
            role="alert"
            data-test="health-modal-error"
          >
            {{ error }}
          </div>

          <!-- Modal Footer -->
          <div class="pt-4 border-t border-surface-variant flex items-center justify-end gap-3">
            <button
              type="button"
              class="border border-outline text-on-surface hover:bg-surface-container font-semibold label-md py-2 px-4 rounded-lg transition-colors h-10"
              @click="cancelEdit"
            >
              {{ t("common.actions.cancel") }}
            </button>
            <button
              type="submit"
              class="bg-primary hover:bg-primary/90 text-on-primary font-semibold label-md py-2 px-5 rounded-lg flex items-center gap-1.5 transition-colors h-10 shadow-sm"
              :disabled="loading"
            >
              <span class="material-symbols-outlined text-[20px]">check</span>
              {{
                loading ? t("residents.actions.saving") : t("residents.healthRecords.actions.save")
              }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
