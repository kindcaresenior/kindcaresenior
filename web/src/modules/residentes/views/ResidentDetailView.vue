<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { useResidentsStore } from "../store";
import { useAllergiesStore } from "../../allergies/store";
import { usePermission } from "@/shared/composables/usePermission";
import { statusLabel } from "../../../shared/utils";

import ResidentDetailHeader, {
  type Resident as ResidentHeaderData,
} from "../components/ResidentDetailHeader.vue";
import AllergiesSection from "./sections/AllergiesSection.vue";
import HealthRecordsSection from "./sections/HealthRecordsSection.vue";
import NursingNotesSection from "./sections/NursingNotesSection.vue";

const route = useRoute();
const router = useRouter();
const residentsStore = useResidentsStore();
const allergiesStore = useAllergiesStore();
const { hasRole } = usePermission();

const {
  loading: residentLoading,
  error: residentError,
} = storeToRefs(residentsStore);
const resident = computed(() => {
  const cur = (residentsStore as any).currentResident;
  return cur && typeof cur === "object" && "value" in cur ? cur.value : cur;
});
const { allergies } = storeToRefs(allergiesStore);

const residentId = computed(() => Number(route.params.id));
const canEdit = computed(() => hasRole(["admin", "nurse"]));

const careStatusMap: Record<string, string> = {
  stable: "Estável",
  under_observation: "Observação",
  special_care: "Cuidados Especiais",
};

const calculateAge = (birthDate?: string | null): number => {
  if (!birthDate) return 0;
  const birth = new Date(birthDate);
  const today = new Date();
  let years = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
    years--;
  }
  return Math.max(0, years);
};

const formatAdmissionDate = (dateStr?: string | null): string | undefined => {
  if (!dateStr) return undefined;
  try {
    return new Date(dateStr).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const headerResident = computed<ResidentHeaderData | null>(() => {
  if (!resident?.value) return null;
  return {
    id: resident.value.id,
    name: resident.value.name,
    age: calculateAge(resident.value.birth_date),
    photoUrl: resident.value.photo_url || undefined,
    room: resident.value.room || "—",
    admissionDate: formatAdmissionDate(resident.value.admission_date),
    status: resident.value.status,
    statusLabel: statusLabel(resident.value.status),
    careStatus: resident.value.care_status,
    careStatusLabel: resident.value.care_status
      ? careStatusMap[resident.value.care_status] || resident.value.care_status
      : undefined,
    allergies: allergies?.value?.map((a) => a.name) || [],
  };
});

// Abas alinhadas ao design do Google Stitch
const tabs = [
  { id: "overview", label: "Geral" },
  { id: "allergies", label: "Alergias" },
  { id: "health", label: "Histórico de Saúde" },
  { id: "notes", label: "Evoluções de Enfermagem" },
  { id: "medications", label: "Medicamentos" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const activeTab = ref<TabId>("overview");

const loadResident = () => {
  residentsStore.loadOne(residentId.value).catch(() => {});
  allergiesStore.loadAll(residentId.value).catch(() => {});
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
    <!-- Breadcrumb (Padrão Google Stitch) -->
    <nav class="mb-6 flex items-center text-on-surface-variant text-body-sm">
      <button
        @click="goBack"
        class="hover:text-primary transition-colors flex items-center gap-1 font-medium"
      >
        Residentes
      </button>
      <span class="material-symbols-outlined mx-2 text-[16px] text-outline">chevron_right</span>
      <span class="font-bold text-on-surface">{{ resident?.name || "Carregando..." }}</span>
    </nav>

    <!-- State: Loading -->
    <section v-if="residentLoading" aria-busy="true" class="space-y-6">
      <div class="h-44 bg-surface-container-high rounded-xl animate-pulse" />
      <div class="h-12 bg-surface-container-high rounded-lg animate-pulse w-1/2" />
      <div class="h-64 bg-surface-container-high rounded-xl animate-pulse" />
    </section>

    <!-- State: Error -->
    <section
      v-else-if="residentError"
      class="rounded-xl p-4 bg-error-container text-on-error-container text-body-md"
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
        class="mb-6"
        @edit="goToEdit"
      />

      <!-- Navegação por Abas (Estilo Google Stitch) -->
      <div class="flex overflow-x-auto border-b border-outline-variant/30 mb-8 no-scrollbar px-2">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          @click="activeTab = tab.id"
          class="px-6 py-3 font-label text-body-md whitespace-nowrap transition-colors relative"
          :class="[
            activeTab === tab.id
              ? 'font-bold text-primary border-b-2 border-primary'
              : 'text-on-surface-variant hover:text-primary',
          ]"
          :data-test="`tab-${tab.id}`"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Conteúdo das Abas -->

      <!-- ABA 1: Geral (Visão Geral - Bento Grid) -->
      <div
        v-if="activeTab === 'overview'"
        class="grid grid-cols-1 md:grid-cols-3 gap-6"
        data-test="section-overview"
      >
        <!-- Diagnósticos Principais -->
        <div
          class="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30 shadow-sm md:col-span-2"
        >
          <div class="flex items-center gap-2 mb-4">
            <span class="material-symbols-outlined text-primary">medical_information</span>
            <h2 class="text-title-lg font-bold text-on-surface">Diagnósticos Principais</h2>
          </div>
          <div class="space-y-3">
            <div
              class="flex justify-between items-center p-3 bg-surface rounded-lg border border-outline-variant/20"
            >
              <span class="text-body-md font-semibold text-on-surface"
                >Hipertensão Arterial Sistêmica</span
              >
              <span
                class="text-label-sm text-on-surface-variant bg-surface-container-high px-2 py-1 rounded"
                >Crônico</span
              >
            </div>
            <div
              class="flex justify-between items-center p-3 bg-surface rounded-lg border border-outline-variant/20"
            >
              <span class="text-body-md font-semibold text-on-surface"
                >Osteoartrite (Joelho Direito)</span
              >
              <span
                class="text-label-sm text-on-surface-variant bg-surface-container-high px-2 py-1 rounded"
                >Crônico</span
              >
            </div>
            <div
              class="flex justify-between items-center p-3 bg-surface rounded-lg border border-outline-variant/20"
            >
              <span class="text-body-md font-semibold text-on-surface"
                >Declínio Cognitivo Leve</span
              >
              <span
                class="text-label-sm text-on-surface-variant bg-surface-container-high px-2 py-1 rounded"
                >Em Acompanhamento</span
              >
            </div>
          </div>
        </div>

        <!-- Alergias Resumo / Alertas Rápidos -->
        <div
          class="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30 shadow-sm"
        >
          <div class="flex items-center gap-2 mb-4">
            <span class="material-symbols-outlined text-error">warning</span>
            <h2 class="text-title-lg font-bold text-on-surface">Alergias</h2>
          </div>
          <div v-if="allergies && allergies.length > 0" class="flex flex-wrap gap-2">
            <span
              v-for="allergy in allergies"
              :key="allergy.id"
              class="px-3 py-1 bg-error-container text-on-error-container text-label-md font-semibold rounded-full"
            >
              {{ allergy.name }}
            </span>
          </div>
          <p v-else class="text-body-sm text-on-surface-variant">Nenhuma alergia registrada.</p>
        </div>

        <!-- Últimos Sinais Vitais -->
        <div
          class="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30 shadow-sm md:col-span-3"
        >
          <div class="flex items-center justify-between mb-6">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary">monitor_heart</span>
              <h2 class="text-title-lg font-bold text-on-surface">Últimos Sinais Vitais</h2>
            </div>
            <span class="text-label-sm text-on-surface-variant">Aferido hoje às 08:00</span>
          </div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div
              class="p-4 bg-surface rounded-xl border border-outline-variant/20 flex flex-col items-center justify-center text-center"
            >
              <span class="text-label-sm text-on-surface-variant mb-1">Pressão Arterial</span>
              <span class="text-headline-sm font-bold text-primary">120/80</span>
              <span class="text-label-sm text-outline">mmHg</span>
            </div>
            <div
              class="p-4 bg-surface rounded-xl border border-outline-variant/20 flex flex-col items-center justify-center text-center"
            >
              <span class="text-label-sm text-on-surface-variant mb-1">Frequência Cardíaca</span>
              <span class="text-headline-sm font-bold text-primary">72</span>
              <span class="text-label-sm text-outline">bpm</span>
            </div>
            <div
              class="p-4 bg-surface rounded-xl border border-outline-variant/20 flex flex-col items-center justify-center text-center"
            >
              <span class="text-label-sm text-on-surface-variant mb-1">Temperatura</span>
              <span class="text-headline-sm font-bold text-primary">36.5</span>
              <span class="text-label-sm text-outline">°C</span>
            </div>
            <div
              class="p-4 bg-surface rounded-xl border border-outline-variant/20 flex flex-col items-center justify-center text-center"
            >
              <span class="text-label-sm text-on-surface-variant mb-1">Saturação O2</span>
              <span class="text-headline-sm font-bold text-primary">98</span>
              <span class="text-label-sm text-outline">%</span>
            </div>
          </div>
        </div>

        <!-- Contatos de Emergência -->
        <div
          class="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30 shadow-sm md:col-span-3"
        >
          <div class="flex items-center gap-2 mb-4">
            <span class="material-symbols-outlined text-primary">contact_phone</span>
            <h2 class="text-title-lg font-bold text-on-surface">Contatos de Emergência</h2>
          </div>
          <div class="grid md:grid-cols-2 gap-4">
            <div
              class="flex items-center p-4 bg-surface rounded-xl border border-outline-variant/20"
            >
              <div
                class="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mr-4"
              >
                <span class="material-symbols-outlined">person</span>
              </div>
              <div>
                <h3 class="text-body-md font-bold text-on-surface">João Silva</h3>
                <p class="text-label-sm text-on-surface-variant">Filho • (11) 98765-4321</p>
              </div>
            </div>
            <div
              class="flex items-center p-4 bg-surface rounded-xl border border-outline-variant/20"
            >
              <div
                class="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mr-4"
              >
                <span class="material-symbols-outlined">person</span>
              </div>
              <div>
                <h3 class="text-body-md font-bold text-on-surface">Ana Souza</h3>
                <p class="text-label-sm text-on-surface-variant">Filha • (11) 91234-5678</p>
              </div>
            </div>
          </div>
        </div>
      </div>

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

      <!-- ABA 5: Medicamentos (Placeholder/Futuro componente) -->
      <section v-else-if="activeTab === 'medications'" data-test="section-medications">
        <div
          class="bg-surface-container-lowest p-8 rounded-xl border border-outline-variant/30 text-center text-on-surface-variant"
        >
          <span class="material-symbols-outlined text-[48px] text-outline mb-2">medication</span>
          <p class="text-body-md">Módulo de Prescrição de Medicamentos em desenvolvimento.</p>
        </div>
      </section>
    </template>
  </div>
</template>
