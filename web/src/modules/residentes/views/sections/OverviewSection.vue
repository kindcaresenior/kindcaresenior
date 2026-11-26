<script setup lang="ts">
import { computed, onMounted } from "vue";
import { storeToRefs } from "pinia";
import WeightCard from "@/modules/anthropometry/components/WeightCard.vue";
import { useHealthRecordsStore } from "@/modules/health-records";
import { useVitalSignsStore } from "@/modules/vital-signs";
import VitalSignsList from "@/modules/vital-signs/components/VitalSignsList.vue";
import { valuesToDisplayItems } from "@/modules/vital-signs/domain/display";
import { useResidentAllergies } from "@/modules/allergies";
import { useResidentsStore } from "../../store";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";

const props = defineProps<{ residentId: number }>();
const emit = defineEmits<{ "go-notes": [] }>();

const { t, d, n } = useLocale();

const healthStore = useHealthRecordsStore();
const vitalSignsStore = useVitalSignsStore();
const residentsStore = useResidentsStore();
const { records, loading: healthLoading, error: healthError } = storeToRefs(healthStore);
const {
  latest: latestVitalSigns,
  status: vitalStatus,
  residentId: vitalResidentId,
} = storeToRefs(vitalSignsStore);
const { allergies, loading: allergiesLoading, error: allergiesError } =
  useResidentAllergies(computed(() => props.residentId));

const currentResident = computed(() => residentsStore.currentResident);
const contactName = computed(() =>
  currentResident.value?.id === props.residentId
    ? currentResident.value.emergency_contact_name
    : null,
);
const contactPhone = computed(() =>
  currentResident.value?.id === props.residentId
    ? currentResident.value.emergency_contact_phone
    : null,
);

const loadVitalSigns = () => vitalSignsStore.load(props.residentId);

onMounted(() => {
  healthStore.loadAll(props.residentId);
  loadVitalSigns();
});

const healthStatusLabel = (status: string | null): string =>
  t(`residents.healthRecords.status.${status ?? "active"}`);

// Only records explicitly categorized as diagnosis are shown as diagnoses.
// Uncategorized (legacy "other") records are not hidden: they are counted
// below the list so the user knows to review them in the health history.
const activeDiagnoses = computed(() =>
  records.value.filter(
    (r) => r.category === "diagnosis" && r.status !== "resolved",
  ),
);

const otherActiveCount = computed(
  () =>
    records.value.filter(
      (r) => (r.category ?? "other") === "other" && r.status !== "resolved",
    ).length,
);

const diagnosisCount = computed(() => activeDiagnoses.value.length);

// Dados de outro residente (ou ainda não pedidos) nunca contam como "sem registro".
const vitalState = computed<"loading" | "error" | "data" | "empty">(() => {
  if (vitalResidentId.value !== props.residentId) return "loading";
  if (vitalStatus.value === "error") return "error";
  if (vitalStatus.value !== "ready") return "loading";
  return latestVitalSigns.value ? "data" : "empty";
});

const vitalItems = computed(() =>
  latestVitalSigns.value
    ? valuesToDisplayItems(latestVitalSigns.value, (value) => n(value, { useGrouping: false }))
    : [],
);

const formatVitalTime = (value: string): string => {
  const date = parseDate(value);
  if (!date) return "";
  return t("residents.overview.vitals.recordedAt", {
    date: d(date, { day: "2-digit", month: "2-digit", year: "numeric" }),
    time: d(date, { hour: "2-digit", minute: "2-digit", hour12: false }),
  });
};

const telHref = (phone: string): string => `tel:${phone.replace(/\D/g, "")}`;

const waHref = (phone: string): string => {
  let digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits.startsWith("55") && (digits.length === 10 || digits.length === 11)) {
    digits = `55${digits}`;
  }
  return `https://wa.me/${digits}`;
};
</script>

<template>
  <div
    class="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6"
    data-test="section-overview"
  >
    <!-- Diagnósticos Principais -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4 md:col-span-2"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div
            class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-[18px]"
              >medical_information</span
            >
          </div>
          <h2 class="text-sm md:text-2xl font-bold text-on-surface">
            {{ t("residents.overview.diagnoses.title") }}
          </h2>
        </div>
        <span
          class="text-[11px] md:text-xs font-bold text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-full"
          >{{ t("residents.overview.diagnoses.activeCount", { count: diagnosisCount }) }}</span
        >
      </div>

      <div
        v-if="healthError"
        class="mt-3 rounded-xl p-3 bg-error-container text-on-error-container body-sm"
        role="alert"
        data-test="overview-health-error"
      >
        {{ healthError }}
      </div>

      <div v-else-if="healthLoading" class="space-y-2 pt-1" aria-busy="true">
        <div class="h-12 bg-surface-container-high rounded-xl animate-pulse" />
        <div class="h-12 bg-surface-container-high rounded-xl animate-pulse" />
      </div>

      <div v-else-if="activeDiagnoses.length === 0" class="pt-3">
        <p
          class="p-3.5 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/60 text-xs font-medium text-on-surface-variant"
        >
          {{ t("residents.overview.diagnoses.empty") }}
        </p>
      </div>

      <div v-else class="space-y-2 pt-1">
        <div
          v-for="record in activeDiagnoses"
          :key="record.id"
          class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 min-w-0"
        >
          <span class="text-xs md:text-base font-bold text-on-surface min-w-0">{{
            record.condition
          }}</span>
          <span
            class="text-[10px] md:text-xs font-bold text-on-surface-variant/60 bg-surface-container-high px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0 whitespace-nowrap"
            >{{ healthStatusLabel(record.status) }}</span
          >
        </div>
      </div>

      <p
        v-if="!healthError && !healthLoading && otherActiveCount > 0"
        class="pt-3 text-xs font-medium text-on-surface-variant"
        data-test="overview-other-records"
      >
        {{ t("residents.overview.diagnoses.otherRecords", { count: otherActiveCount }) }}
      </p>
    </div>

    <!-- Alergias Resumo -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4"
    >
      <div class="flex items-center gap-2 mb-4">
        <div
          class="w-7 h-7 rounded-lg bg-error/10 text-error flex items-center justify-center"
        >
          <span class="material-symbols-outlined text-[18px]">warning</span>
        </div>
        <h2 class="text-sm md:text-2xl font-bold text-on-surface">
          {{ t("residents.overview.allergies.title") }}
        </h2>
      </div>

      <div
        v-if="allergiesError"
        class="rounded-xl p-3 bg-error-container text-on-error-container body-sm"
        role="alert"
        data-test="overview-allergies-error"
      >
        {{ allergiesError }}
      </div>

      <div
        v-else-if="allergiesLoading"
        class="flex flex-wrap gap-2"
        aria-busy="true"
      >
        <div class="h-6 w-20 bg-surface-container-high rounded-full animate-pulse" />
        <div class="h-6 w-24 bg-surface-container-high rounded-full animate-pulse" />
      </div>

      <div
        v-else-if="allergies && allergies.length > 0"
        class="flex flex-wrap gap-2"
      >
        <span
          v-for="allergy in allergies"
          :key="allergy.id"
          class="px-2.5 py-0.5 bg-error-container text-on-error-container text-[11px] font-semibold rounded-full shrink-0"
        >
          {{ allergy.name }}
        </span>
      </div>

      <p
        v-else
        class="p-3.5 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/60 flex items-center gap-2.5"
      >
        <span class="material-symbols-outlined text-primary text-[20px]"
          >verified</span
        >
        <span class="text-xs font-medium text-on-surface-variant"
          >{{ t("residents.overview.allergies.empty") }}</span
        >
      </p>
    </div>

    <!-- Últimos Sinais Vitais -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4 min-w-0 md:col-span-3 lg:col-span-2"
    >
      <div class="flex items-center justify-between gap-2 flex-wrap mb-4">
        <div class="flex items-center gap-2">
          <div
            class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
          >
            <span class="material-symbols-outlined text-[18px]"
              >monitor_heart</span
            >
          </div>
          <h2 class="text-sm md:text-2xl font-bold text-on-surface">
            {{ t("residents.overview.vitals.title") }}
          </h2>
        </div>
        <span
          v-if="vitalState === 'data' && latestVitalSigns"
          class="text-[10px] md:text-xs font-semibold text-on-surface-variant"
          data-test="overview-vitals-time"
          >{{ formatVitalTime(latestVitalSigns.measured_at) }}</span
        >
      </div>

      <div
        v-if="vitalState === 'error'"
        class="rounded-xl p-3 bg-error-container text-on-error-container body-sm flex flex-wrap items-center justify-between gap-2"
        role="alert"
        data-test="overview-vitals-error"
      >
        <span>{{ t("vitalSigns.overview.loadError") }}</span>
        <button
          type="button"
          class="px-3 py-1 rounded-lg border border-on-error-container/40 font-semibold hover:bg-on-error-container/10 transition-colors"
          data-test="overview-vitals-retry"
          @click="loadVitalSigns"
        >
          {{ t("vitalSigns.overview.retry") }}
        </button>
      </div>

      <div
        v-else-if="vitalState === 'loading'"
        class="grid grid-cols-2 md:grid-cols-4 gap-2.5"
        aria-busy="true"
        data-test="overview-vitals-loading"
      >
        <div
          v-for="i in 4"
          :key="i"
          class="h-24 bg-surface-container-high rounded-xl animate-pulse"
        />
      </div>

      <VitalSignsList
        v-else-if="vitalState === 'data'"
        :items="vitalItems"
        layout="tiles"
      />

      <div
        v-else
        class="p-3.5 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/60 text-xs font-medium text-on-surface-variant space-y-1"
        data-test="overview-vitals-empty"
      >
        <p>{{ t("vitalSigns.overview.noStructured") }}</p>
        <p class="font-normal">
          {{ t("vitalSigns.overview.legacyHint") }}
          <button
            type="button"
            class="font-semibold text-primary underline underline-offset-2"
            data-test="overview-vitals-notes-link"
            @click="emit('go-notes')"
          >
            {{ t("vitalSigns.overview.legacyLink") }}
          </button>
        </p>
      </div>
    </div>

    <WeightCard :resident-id="residentId" class="md:col-span-3 lg:col-span-1" />

    <!-- Contato de Emergência -->
    <div
      class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4 md:col-span-3"
    >
      <div class="flex items-center gap-2 mb-4">
        <div
          class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
        >
          <span class="material-symbols-outlined text-[18px]"
            >contact_phone</span
          >
        </div>
        <h2 class="text-sm md:text-2xl font-bold text-on-surface">
          {{ t("residents.overview.emergency.title") }}
        </h2>
      </div>

      <div
        v-if="contactName"
        class="p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 flex items-center justify-between gap-3 min-w-0 max-w-md"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-xs"
          >
            <span class="material-symbols-outlined text-[18px]">person</span>
          </div>
          <div class="min-w-0">
            <h3 class="text-xs md:text-base font-bold text-on-surface truncate">
              {{ contactName }}
            </h3>
            <p
              class="text-[11px] md:text-sm text-on-surface-variant font-medium truncate"
            >
              {{ t("residents.overview.emergency.label") }}
              <template v-if="contactPhone">
                • {{ contactPhone }}
              </template>
            </p>
          </div>
        </div>
        <div v-if="contactPhone" class="flex items-center gap-1.5 shrink-0">
          <a
            :aria-label="t('residents.overview.emergency.callAriaLabel', { name: contactName })"
            class="w-8 h-8 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-primary flex items-center justify-center shadow-xs active:scale-95 transition-all"
            :href="telHref(contactPhone)"
            data-test="contact-tel"
          >
            <span class="material-symbols-outlined text-[16px]">call</span>
          </a>
          <a
            :aria-label="t('residents.overview.emergency.whatsappAriaLabel', { name: contactName })"
            class="w-8 h-8 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-[#25D366] flex items-center justify-center shadow-xs active:scale-95 transition-all"
            :href="waHref(contactPhone)"
            target="_blank"
            rel="noopener noreferrer"
            data-test="contact-whatsapp"
          >
            <svg
              class="w-4 h-4"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"
              />
            </svg>
          </a>
        </div>
      </div>

      <p
        v-else
        class="p-3.5 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/60 text-xs font-medium text-on-surface-variant"
      >
        {{ t("residents.overview.emergency.empty") }}
      </p>
    </div>
  </div>
</template>
