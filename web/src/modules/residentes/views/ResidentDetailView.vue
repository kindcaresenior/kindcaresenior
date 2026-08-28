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
      <section class="card mb-6 p-6">
        <h1 class="headline-md text-on-surface">{{ resident?.name }}</h1>
        <div class="flex flex-wrap gap-4 mt-3 body-md text-on-surface-variant">
          <span data-test="resident-room">Quarto: {{ resident?.room || "—" }}</span>
          <span data-test="resident-status">
            Status:
            <span :class="statusClass(resident?.status)">
              {{ statusLabel(resident?.status) }}
            </span>
          </span>
        </div>
      </section>

      <div class="tabs flex gap-2 border-b border-outline-variant mb-6">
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
import { statusClass, statusLabel } from "../../../shared/utils";
import AllergiesSection from "./sections/AllergiesSection.vue";
import HealthRecordsSection from "./sections/HealthRecordsSection.vue";
import NursingNotesSection from "./sections/NursingNotesSection.vue";

const route = useRoute();
const router = useRouter();
const residentsStore = useResidentsStore();

const { currentResident: resident, loading: residentLoading, error: residentError } =
  storeToRefs(residentsStore);

const residentId = computed(() => Number(route.params.id));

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
</script>