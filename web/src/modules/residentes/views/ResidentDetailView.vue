<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { useResidentsStore } from "../store";
import { useResidentAllergies } from "@/modules/allergies";
import { usePermission } from "@/shared/composables/usePermission";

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
const { hasRole } = usePermission();

const {
  loading: residentLoading,
  error: residentError,
  currentResident,
} = storeToRefs(residentsStore);

const residentId = computed(() => Number(route.params.id));
const { allergies } = useResidentAllergies(residentId);
const canEdit = computed(() => hasRole(["admin", "nurse"]));

const headerResident = computed<ResidentHeader | null>(() => {
  if (!currentResident.value) return null;
  const r = currentResident.value;
  return {
    id: r.id,
    name: r.name,
    age: r.age,
    photoUrl: r.photo_url || undefined,
    room: r.room || "—",
    admissionDate: r.getFormattedAdmissionDate(),
    status: r.status,
    statusLabel: r.getFullStatusLabel(),
    careStatus: r.care_status.value,
    careStatusLabel: r.getCareStatusLabel(),
    allergies: allergies.value.map((a) => a.name) ?? [],
  };
});

// Abas alinhadas ao design do Google Stitch
const tabs = [
  { id: "overview", label: "Geral", icon: "assignment" },
  { id: "allergies", label: "Alergias", icon: "warning" },
  { id: "health", label: "Histórico de Saúde", icon: "history" },
  { id: "notes", label: "Evoluções de Enfermagem", icon: "clinical_notes" },
  { id: "medications", label: "Medicamentos", icon: "medication" },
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
        aria-label="Voltar para lista de residentes"
        @click="goBack"
      >
        <span
          class="material-symbols-outlined text-lg transition-transform group-hover:-translate-x-0.5"
          >arrow_back</span
        >
        <span>Voltar para Residentes</span>
      </button>
      <div class="flex items-center gap-1 text-on-surface-variant text-[11px]">
        <span>Ficha do Residente</span>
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
    <template v-else>
      <!-- Cabeçalho do Residente -->
      <ResidentDetailHeader
        v-if="headerResident"
        :resident="headerResident"
        :show-edit-button="canEdit"
        class="mb-4 md:mb-6"
        @edit="goToEdit"
      />

      <!-- Navegação por Abas (Estilo Google Stitch) -->
      <nav
        aria-label="Abas de seções"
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
          {{ tab.label }}
        </button>
      </nav>

      <!-- Conteúdo das Abas -->

      <!-- ABA 1: Geral (Visão Geral - Bento Grid) -->
      <section v-if="activeTab === 'overview'">
        <OverviewSection :key="residentId" :resident-id="residentId" />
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
