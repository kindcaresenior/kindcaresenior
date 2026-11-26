<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { useResidentsStore } from "../store";
import { useResidentAllergies, useAllergiesStore } from "@/modules/allergies";
import { useHealthRecordsStore } from "@/modules/health-records";
import { useNursingNotesStore } from "@/modules/nursing-notes";
import { useVitalSignsStore } from "@/modules/vital-signs";
import { usePrescriptionsStore } from "@/modules/prescriptions";
import { usePermission } from "@/shared/composables/usePermission";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";

import ResidentDetailHeader, {
  type ResidentHeader,
} from "../components/ResidentDetailHeader.vue";
import AllergiesSection from "./sections/AllergiesSection.vue";
import HealthRecordsSection from "./sections/HealthRecordsSection.vue";
import NursingNotesSection from "./sections/NursingNotesSection.vue";
import OverviewSection from "./sections/OverviewSection.vue";
import ResidentMedicationsSection from "./sections/ResidentMedicationsSection.vue";

const route = useRoute();
const router = useRouter();
const residentsStore = useResidentsStore();
const { t, d } = useLocale();
const { hasRole } = usePermission();

const {
  loading: residentLoading,
  error: residentError,
  currentResident,
} = storeToRefs(residentsStore);

const residentId = computed(() => Number(route.params.id));
const allergiesStore = useAllergiesStore();
const healthStore = useHealthRecordsStore();
const notesStore = useNursingNotesStore();
const prescriptionsStore = usePrescriptionsStore();
const vitalSignsStore = useVitalSignsStore();
watch(residentId, (id) => {
  if (!Number.isFinite(id) || id <= 0) return;
  residentsStore.setResident(id);
  allergiesStore.setResident(id);
  healthStore.setResident(id);
  notesStore.setResident(id);
  vitalSignsStore.setResident(id);
  prescriptionsStore.setResident(id);
}, { immediate: true, flush: "sync" });
const { allergies, readLoading: allergiesLoading, readError: allergiesError, loadedResidentId } = useResidentAllergies(residentId);
const canEdit = computed(() => hasRole(["admin", "nurse"]));

// A admissão chega como data crua do mapper; formatar aqui (e não no mapper)
// é o que faz a data respeitar o idioma ativo.
const formatAdmissionDate = (value: string) => {
  const date = parseDate(value);
  return date ? d(date, { day: "2-digit", month: "2-digit", year: "numeric" }) : value;
};

const headerResident = computed<ResidentHeader | null>(() => {
  if (!currentResident.value || currentResident.value.id !== residentId.value) return null;
  const r = currentResident.value;
  return {
    id: r.id,
    name: r.name,
    age: r.age,
    photoUrl: r.photo_url || undefined,
    room: r.room || "—",
    wing: r.wing?.name ?? null,
    admissionDate: formatAdmissionDate(r.admission_date),
    status: r.status,
    // O domínio devolve a CHAVE do rótulo; a view traduz porque só aqui existe
    // `t()`, e o `computed` continua reativo à troca de idioma.
    statusLabel: t(r.getFullStatusKey()),
    careStatus: r.care_status.value,
    careStatusLabel: t(r.getCareStatusKey()),
    allergies: !allergiesLoading.value && !allergiesError.value && loadedResidentId.value === residentId.value ? allergies.value.map((a) => a.name) : [],
  };
});

// Abas alinhadas ao design do Google Stitch
// `labelKey` (e não `label`) porque a lista é `as const` e vive no setup: um
// `t()` avaliado aqui congelaria o idioma no primeiro render.
const tabs = [
  { id: "overview", labelKey: "residents.detail.tabs.overview", icon: "assignment" },
  { id: "allergies", labelKey: "residents.detail.tabs.allergies", icon: "warning" },
  { id: "health", labelKey: "residents.detail.tabs.health", icon: "history" },
  { id: "notes", labelKey: "residents.detail.tabs.notes", icon: "clinical_notes" },
  { id: "medications", labelKey: "residents.detail.tabs.medications", icon: "medication" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const activeTab = ref<TabId>("overview");

const loadResident = () => {
  residentsStore.loadOne(residentId.value).catch(() => {});
};

onMounted(loadResident);

watch(
  () => route.params.id,
  () => {
    activeTab.value = "overview";
    loadResident();
  }
);

const goBack = () => {
  router.push({ name: "resident-list" });
};

const goToEdit = () => {
  router.push({ name: "resident-edit", params: { id: residentId.value } });
};
</script>

<template>
  <div class="resident-detail-view max-w-7xl mx-auto w-full p-4 md:p-10">
    <!-- BackBreadcrumbBar (Padrão Google Stitch — tab-evo_enf) -->
    <div class="flex items-center justify-between text-xs font-semibold pt-1 mb-4">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 text-on-primary-fixed-variant hover:bg-primary hover:text-on-primary transition-all shadow-xs group font-bold"
        :aria-label="t('residents.detail.backAriaLabel')"
        @click="goBack"
      >
        <span
          class="material-symbols-outlined text-lg transition-transform group-hover:-translate-x-0.5"
          >arrow_back</span
        >
        <span>{{ t("residents.detail.back") }}</span>
      </button>
      <div class="flex items-center gap-1 text-on-surface-variant text-[11px]">
        <span>{{ t("residents.detail.recordLabel") }}</span>
      </div>
    </div>

    <!-- State: Loading -->
    <section v-if="residentLoading" aria-busy="true" class="space-y-6">
      <div class="h-44 bg-surface-container-high rounded-xl animate-pulse" />
      <div class="h-12 bg-surface-container-high rounded-lg animate-pulse w-1/2" />
      <div class="h-64 bg-surface-container-high rounded-xl animate-pulse" />
    </section>

    <!-- State: Error -->
    <section
      v-else-if="residentError"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      {{ residentError }}
    </section>

    <!-- State: ContentLoaded -->
    <template v-else-if="headerResident">
      <!-- Cabeçalho do Residente -->
      <ResidentDetailHeader
        v-if="headerResident"
        :resident="headerResident"
        :show-edit-button="canEdit"
        :allergy-loading="allergiesLoading || loadedResidentId !== residentId"
        :allergy-error="Boolean(allergiesError)"
        class="mb-4 md:mb-6"
        @edit="goToEdit"
      />

      <RouterLink v-if="hasRole(['admin', 'head_nurse', 'nurse', 'caregiver'])" :to="{ path: '/reports/resident-evolution', query: { resident_id: String(residentId) } }" class="inline-flex min-h-11 items-center gap-2 text-primary label-md mb-4" data-test="resident-evolution-link">
        <span class="material-symbols-outlined" aria-hidden="true">monitor_heart</span>{{ t("reports.residentEvolution.view") }}
      </RouterLink>

      <!-- Navegação por Abas (Estilo Google Stitch) -->
      <nav
        :aria-label="t('residents.detail.tabsAriaLabel')"
        class="border-b border-outline-variant/30 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar scroll-smooth flex items-center gap-4 whitespace-nowrap mb-4 md:mb-6"
      >
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          @click="activeTab = tab.id"
          class="inline-flex items-center gap-2 px-1 py-3 text-sm font-semibold border-b-2 border-transparent text-on-surface-variant hover:text-on-surface hover:border-outline transition-colors flex-shrink-0 focus:outline-none focus:border-primary focus:text-primary"
          :class="[
            activeTab === tab.id
              ? 'font-bold text-primary border-primary'
              : '',
          ]"
          :data-test="`tab-${tab.id}`"
        >
          <span class="material-symbols-outlined text-[18px] shrink-0"
            >{{ tab.icon }}</span
          >
          {{ t(tab.labelKey) }}
        </button>
      </nav>

      <!-- Conteúdo das Abas -->

      <!-- ABA 1: Geral (Visão Geral - Bento Grid) -->
      <section v-if="activeTab === 'overview'">
        <OverviewSection
          :key="residentId"
          :resident-id="residentId"
          @go-notes="activeTab = 'notes'"
        />
      </section>

      <!-- ABA 2: Alergias -->
      <section v-else-if="activeTab === 'allergies'" data-test="section-allergies">
        <AllergiesSection :key="residentId" :resident-id="residentId" />
      </section>

      <!-- ABA 3: Histórico de Saúde -->
      <section v-else-if="activeTab === 'health'" data-test="section-health">
        <HealthRecordsSection :key="residentId" :resident-id="residentId" />
      </section>

      <!-- ABA 4: Evoluções de Enfermagem -->
      <section v-else-if="activeTab === 'notes'" data-test="section-notes">
        <NursingNotesSection :key="residentId" :resident-id="residentId" />
      </section>

      <!-- ABA 5: Medicamentos -->
      <section v-else-if="activeTab === 'medications'" data-test="section-medications">
        <ResidentMedicationsSection :key="residentId" :resident-id="residentId" />
      </section>
    </template>
  </div>
</template>
