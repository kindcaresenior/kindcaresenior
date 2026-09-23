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
    allergies: allergies.value.map((a) => a.name) || [],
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
      <div
        v-if="activeTab === 'overview'"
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
                <span
                  class="material-symbols-outlined text-[18px]"
                  >medical_information</span
                >
              </div>
              <h2 class="text-sm md:text-2xl font-bold text-on-surface">
                Diagnósticos Principais
              </h2>
            </div>
            <span
              class="text-[11px] md:text-xs font-bold text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-full"
              >3 Ativos</span
            >
          </div>
          <div class="space-y-2 pt-1">
            <div
              class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 min-w-0"
            >
              <span
                class="text-xs md:text-base font-bold text-on-surface min-w-0"
                >Hipertensão Arterial Sistêmica</span
              >
              <span
                class="text-[10px] md:text-xs font-bold text-on-surface-variant/60 bg-surface-container-high px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0 whitespace-nowrap"
                >Crônico</span
              >
            </div>
            <div
              class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 min-w-0"
            >
              <span
                class="text-xs md:text-base font-bold text-on-surface min-w-0"
                >Osteoartrite (Joelho Direito)</span
              >
              <span
                class="text-[10px] md:text-xs font-bold text-on-surface-variant/60 bg-surface-container-high px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0 whitespace-nowrap"
                >Crônico</span
              >
            </div>
            <div
              class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 min-w-0"
            >
              <span
                class="text-xs md:text-base font-bold text-on-surface min-w-0"
                >Declínio Cognitivo Leve</span
              >
              <span
                class="text-[10px] md:text-xs font-bold text-on-surface-variant/60 bg-surface-container-high px-2 py-0.5 rounded-md uppercase tracking-wider whitespace-nowrap shrink-0"
                >Em Acompanhamento</span
              >
            </div>
          </div>
        </div>

        <!-- Alergias Resumo / Alertas Rápidos -->
        <div
          class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4"
        >
          <div class="flex items-center gap-2 mb-4">
            <div
              class="w-7 h-7 rounded-lg bg-error/10 text-error flex items-center justify-center"
            >
              <span class="material-symbols-outlined text-[18px]">warning</span>
            </div>
            <h2 class="text-sm md:text-2xl font-bold text-on-surface">Alergias</h2>
          </div>
          <div
            v-if="allergies && allergies.length > 0"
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
              >Nenhuma alergia registrada.</span
            >
          </p>
        </div>

        <!-- Últimos Sinais Vitais -->
        <div
          class="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm p-4 md:col-span-3"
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
                Últimos Sinais Vitais
              </h2>
            </div>
            <span
              class="text-[10px] md:text-xs font-semibold text-on-surface-variant"
              >Aferido hoje às 08:00</span
            >
          </div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div
              class="bg-surface-container-low/60 border border-outline-variant/20 rounded-xl p-3 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] md:text-sm font-semibold text-on-surface-variant mb-1"
                >Pressão Arterial</span
              >
              <span class="text-lg font-black text-primary tracking-tight"
                >120/80</span
              >
              <span class="text-[10px] md:text-xs text-outline font-medium">mmHg</span>
            </div>
            <div
              class="bg-surface-container-low/60 border border-outline-variant/20 rounded-xl p-3 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] md:text-sm font-semibold text-on-surface-variant mb-1"
                >Frequência Cardíaca</span
              >
              <span class="text-lg font-black text-primary tracking-tight"
                >72</span
              >
              <span class="text-[10px] md:text-xs text-outline font-medium">bpm</span>
            </div>
            <div
              class="bg-surface-container-low/60 border border-outline-variant/20 rounded-xl p-3 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] md:text-sm font-semibold text-on-surface-variant mb-1"
                >Temperatura</span
              >
              <span class="text-lg font-black text-primary tracking-tight"
                >36.5</span
              >
              <span class="text-[10px] md:text-xs text-outline font-medium">°C</span>
            </div>
            <div
              class="bg-surface-container-low/60 border border-outline-variant/20 rounded-xl p-3 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] md:text-sm font-semibold text-on-surface-variant mb-1"
                >Saturação O2</span
              >
              <span class="text-lg font-black text-primary tracking-tight"
                >98</span
              >
              <span class="text-[10px] md:text-xs text-outline font-medium">%</span>
            </div>
          </div>
        </div>

        <!-- Contatos de Emergência -->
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
              Contatos de Emergência
            </h2>
          </div>
          <div class="grid md:grid-cols-2 gap-4">
            <div
              class="p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 flex items-center justify-between gap-3 min-w-0"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0 shadow-xs"
                >
                  <span class="material-symbols-outlined text-[18px]"
                    >person</span
                  >
                </div>
                <div class="min-w-0">
                  <h3
                    class="text-xs md:text-base font-bold text-on-surface truncate"
                  >
                    João Silva
                  </h3>
                  <p class="text-[11px] md:text-sm text-on-surface-variant font-medium truncate">
                    Filho • (11) 98765-4321
                  </p>
                </div>
              </div>
              <div
                class="flex items-center gap-1.5 flex-shrink-0"
              >
                <a
                  aria-label="Ligar para João Silva"
                  class="w-8 h-8 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-primary flex items-center justify-center shadow-xs active:scale-95 transition-all"
                  href="tel:11987654321"
                >
                  <span class="material-symbols-outlined text-[16px]"
                    >call</span
                  >
                </a>
              </div>
            </div>
            <div
              class="p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 flex items-center justify-between gap-3 min-w-0"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0 shadow-xs"
                >
                  <span class="material-symbols-outlined text-[18px]"
                    >person</span
                  >
                </div>
                <div class="min-w-0">
                  <h3
                    class="text-xs md:text-base font-bold text-on-surface truncate"
                  >
                    Ana Souza
                  </h3>
                  <p class="text-[11px] md:text-sm text-on-surface-variant font-medium truncate">
                    Filha • (11) 91234-5678
                  </p>
                </div>
              </div>
              <div
                class="flex items-center gap-1.5 flex-shrink-0"
              >
                <a
                  aria-label="Ligar para Ana Souza"
                  class="w-8 h-8 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-primary flex items-center justify-center shadow-xs active:scale-95 transition-all"
                  href="tel:11912345678"
                >
                  <span class="material-symbols-outlined text-[16px]"
                    >call</span
                  >
                </a>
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

      <!-- ABA 5: Medicamentos -->
      <section v-else-if="activeTab === 'medications'" data-test="section-medications">
        <ResidentMedicationsSection :key="residentId" :resident-id="residentId" />
      </section>
    </template>
  </div>
</template>
