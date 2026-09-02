<template>
  <div class="resident-detail-view px-6 py-10">
    <header class="flex items-center justify-between mb-6">
      <button
        @click="goBack"
        class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm"
        data-test="btn-back"
      >
        ← Voltar
      </button>
    </header>

    <section v-if="residentLoading" aria-busy="true">
      <div class="h-16 bg-surface-container-high rounded animate-pulse mb-6" />
      <div class="h-40 bg-surface-container-high rounded animate-pulse" />
    </section>

    <section
      v-else-if="residentError"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      {{ residentError }}
    </section>

    <template v-else>
      <ResidentDetailHeader
        v-if="headerResident"
        :resident="headerResident"
        :show-edit-button="canEdit"
        class="mb-6"
        @edit="goToEdit"
      >
        <template #navigation>
          <div class="tabs flex gap-2">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              @click="activeTab = tab.id"
              class="btn-tab"
              :class="{ 'is-active': activeTab === tab.id }"
              :data-test="`tab-${tab.id}`"
            >
              {{ tab.label }}
            </button>
          </div>
        </template>
      </ResidentDetailHeader>

      <section v-if="activeTab === 'allergies'" data-test="section-allergies">
        <AllergiesSection :key="residentId" :resident-id="residentId" />
      </section>

      <section v-else-if="activeTab === 'health'" data-test="section-health">
        <HealthRecordsSection :key="residentId" :resident-id="residentId" />
      </section>

      <section v-else data-test="section-notes">
        <NursingNotesSection :key="residentId" :resident-id="residentId" />
      </section>
    </template>
  </div>
</template>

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

const { currentResident: resident, loading: residentLoading, error: residentError } =
  storeToRefs(residentsStore);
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
  if (!resident.value) return null;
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
    allergies: allergies.value?.map((a) => a.name) || [],
  };
});

const tabs = [
  { id: "allergies", label: "Alergias" },
  { id: "health", label: "Histórico de Saúde" },
  { id: "notes", label: "Evoluções de Enfermagem" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const activeTab = ref<TabId>("allergies");

const loadResident = () => {
  residentsStore.loadOne(residentId.value).catch(() => {
    // erro já refletido em residentError
  });
  allergiesStore.loadAll(residentId.value).catch(() => {
    // tratado na store de alergias
  });
};

onMounted(loadResident);

// Recarrega os dados ao navegar entre diferentes residentes diretamente
// (ex.: via URL), pois o Vue Router reutiliza a instância do componente.
watch(
  () => route.params.id,
  () => {
    activeTab.value = "allergies";
    loadResident();
  },
);

const goBack = () => {
  router.push({ name: "resident-list" });
};

const goToEdit = () => {
  router.push({ name: "resident-edit", params: { id: residentId.value } });
};
</script>