<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { useResidentsStore } from "@/modules/residentes";
import { useDashboardStore, type DashboardActivity } from "@/modules/home";

const router = useRouter();
const authStore = useAuthStore();
const residentsStore = useResidentsStore();
const dashboardStore = useDashboardStore();

// Saudação: usa apenas o primeiro nome do usuário autenticado.
const firstName = computed(
  () => authStore.user?.name?.trim().split(/\s+/)[0] ?? "usuário",
);

// Data atual por extenso em pt-BR, com a primeira letra do dia da semana
// capitalizada.
const todayLabel = (() => {
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
})();

// Dados do dashboard: contagem real de residentes ativos + cards de
// atenção/alertas e o feed de atividade recente (carregados da API).
onMounted(() => {
  residentsStore.fetchActiveCount();
  dashboardStore.loadAttention();
  dashboardStore.loadAlerts();
  dashboardStore.loadActivity();
});

const activeCount = computed(() => residentsStore.activeCount);
const activeLoading = computed(() => residentsStore.activeCountLoading);
const activeError = computed(() => residentsStore.activeCountError);

// ---------------------------------------------------------------------------
// Atividade Recente: deriva o título/descrição/hora a partir do audit log
// retornado por GET /dashboard/activity.
// ---------------------------------------------------------------------------
const MODEL_LABELS: Record<string, string> = {
  "App\\Models\\NursingNote": "Evolução",
  "App\\Models\\HealthRecord": "Histórico de saúde",
  "App\\Models\\Resident": "Residente",
  "App\\Models\\Allergy": "Alergia",
  "App\\Models\\MedicationSchedule": "Medicação",
  "App\\Models\\Medication": "Medicamento",
  "App\\Models\\Prescription": "Prescrição",
  "App\\Models\\Employee": "Funcionário",
  "App\\Models\\User": "Usuário",
  "App\\Models\\Facility": "Instituição",
};

const ACTION_LABELS: Record<string, { label: string; preposition: string }> = {
  create: { label: "Registro", preposition: "de" },
  update: { label: "Atualização", preposition: "de" },
  delete: { label: "Remoção", preposition: "de" },
  view: { label: "Acesso", preposition: "a" },
};

function formatActivityTitle(item: DashboardActivity): string {
  const model = MODEL_LABELS[item.model_type] ?? "Registro";
  const action = ACTION_LABELS[item.action];
  if (!action) return `${model} (${item.action})`;
  return `${action.label} ${action.preposition} ${model}`;
}

function formatActivityDescription(item: DashboardActivity): string {
  const parts: string[] = [];
  if (item.resident?.name) parts.push(item.resident.name);
  if (item.user?.name) parts.push(`por ${item.user.name}`);
  return parts.join(" · ");
}

function formatActivityTime(createdAt: string | null): string {
  if (!createdAt) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(createdAt));
}

const activityItems = computed(() =>
  dashboardStore.activity.map((item) => ({
    id: item.id,
    title: formatActivityTitle(item),
    description: formatActivityDescription(item),
    time: formatActivityTime(item.created_at),
    dot: "bg-primary-container",
  })),
);

function goToNewResident() {
  router.push({ name: "resident-new" });
}

function goToMedications() {
  if (router.hasRoute("medications-hub")) {
    router.push({ name: "medications-hub" });
  }
}

// TODO: "Ver todo o histórico" depende de uma página própria (fora do escopo).
function viewAllHistory() {}
</script>

<template>
  <section class="dashboard-view min-h-screen flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho da página -->
      <header class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 class="headline-lg text-on-surface m-0">Olá, {{ firstName }}</h1>
          <p class="body-lg text-on-surface-variant mt-2 flex items-center gap-2">
            <span class="material-symbols-outlined text-primary">calendar_today</span>
            {{ todayLabel }}
          </p>
        </div>
        <button
          class="btn-primary self-start md:self-auto"
          data-test="new-record-btn"
          @click="goToNewResident"
        >
          <span class="material-symbols-outlined">add</span>
          Novo Registro
        </button>
      </header>

      <!-- Cards de resumo -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <!-- Card 1: Residentes Ativos (dado real) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-primary relative overflow-hidden group"
          data-test="active-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-primary-container/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div class="p-3 bg-primary-container/20 rounded-lg text-primary">
                <span class="material-symbols-outlined fill-icon text-3xl">groups</span>
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="active-count">
              <span v-if="activeLoading">—</span>
              <span
                v-else-if="activeError"
                class="inline-flex items-center gap-1"
                :title="activeError"
              >
                <span class="material-symbols-outlined text-[18px]">error_outline</span>
                —
              </span>
              <span v-else>{{ activeCount }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">Residentes Ativos</p>
          </div>
        </div>

        <!-- Card 2: Atenção Hoje (dado real) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-tertiary-container relative overflow-hidden group"
          data-test="attention-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-tertiary-container/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div
                class="p-3 bg-tertiary-container/20 rounded-lg text-tertiary-container"
              >
                <span class="material-symbols-outlined fill-icon text-3xl"
                  >notifications_active</span
                >
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="attention-count">
              <span v-if="dashboardStore.attentionLoading">—</span>
              <span
                v-else-if="dashboardStore.attentionError"
                class="inline-flex items-center gap-1"
                :title="dashboardStore.attentionError"
              >
                <span class="material-symbols-outlined text-[18px]">error_outline</span>
                —
              </span>
              <span v-else>{{ dashboardStore.attention }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">Atenção Hoje</p>
            <p class="body-sm text-outline mt-1">(Aniversários e Pendências)</p>
          </div>
        </div>

        <!-- Card 3: Alertas de Medicamento (dado real) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-secondary relative overflow-hidden group"
          data-test="medication-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-secondary/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div class="p-3 bg-secondary/20 rounded-lg text-secondary">
                <span class="material-symbols-outlined fill-icon text-3xl"
                  >medical_services</span
                >
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="medication-count">
              <span v-if="dashboardStore.alertLoading">—</span>
              <span
                v-else-if="dashboardStore.alertError"
                class="inline-flex items-center gap-1"
                :title="dashboardStore.alertError"
              >
                <span class="material-symbols-outlined text-[18px]">error_outline</span>
                —
              </span>
              <span v-else>{{ dashboardStore.alertCount }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">
              Alertas de Medicamento
            </p>
            <button
              class="mt-3 inline-flex items-center gap-1 text-secondary font-label hover:underline bg-transparent border-0 cursor-pointer p-0"
              data-test="medication-link"
              @click="goToMedications"
            >
              Ver Alertas
              <span class="material-symbols-outlined text-sm align-middle"
                >arrow_forward</span
              >
            </button>
          </div>
        </div>
      </div>

      <!-- Atividade Recente (dado real) -->
      <section
        class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8"
        data-test="activity-card"
      >
        <h3 class="headline-md text-on-surface mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined text-primary">history</span>
          Atividade Recente
        </h3>
        <div
          v-if="dashboardStore.activityLoading"
          data-test="activity-loading"
          class="body-md text-on-surface-variant"
        >
          Carregando atividades recentes...
        </div>
        <div
          v-else-if="dashboardStore.activityError"
          data-test="activity-error"
          class="body-md text-error flex items-center gap-2"
          role="alert"
        >
          <span class="material-symbols-outlined text-[18px]">error_outline</span>
          <span>{{ dashboardStore.activityError }}</span>
        </div>
        <template v-else>
          <ul
            v-if="activityItems.length"
            class="relative border-l-2 border-surface-variant ml-4 space-y-6 pb-2"
          >
            <li
              v-for="item in activityItems"
              :key="item.id"
              class="activity-item relative pl-8"
            >
              <span
                class="absolute -left-[11px] top-1 w-5 h-5 rounded-full border-4 border-surface-container-lowest"
                :class="item.dot"
              ></span>
              <div
                class="flex-1 bg-surface border border-outline-variant/30 rounded-md p-3 md:p-4"
              >
                <div class="flex justify-between items-start mb-1 gap-2">
                  <p class="body-md text-on-surface font-semibold">{{ item.title }}</p>
                  <span
                    class="body-sm text-outline flex items-center gap-1 whitespace-nowrap"
                  >
                    <span class="material-symbols-outlined text-[16px]">schedule</span>
                    {{ item.time }}
                  </span>
                </div>
                <p class="body-sm text-on-surface-variant">{{ item.description }}</p>
              </div>
            </li>
          </ul>
          <p v-else data-test="activity-empty" class="body-md text-on-surface-variant">
            Nenhuma atividade recente por enquanto.
          </p>
        </template>
        <button
          class="w-full mt-4 py-3 text-primary font-label border border-primary/20 rounded-lg hover:bg-primary/5 transition-colors"
          data-test="history-btn"
          @click="viewAllHistory"
        >
          Ver todo o histórico
        </button>
      </section>
    </div>

    <!-- Rodapé -->
    <footer
      class="mt-auto flex flex-col md:flex-row justify-between items-center w-full py-4 px-4 md:px-10 gap-2 bg-surface-container-low border-t border-outline-variant/30"
    >
      <span class="body-md text-on-surface-variant"
        >© 2024 KindCareSenior. Todos os direitos reservados.</span
      >
      <div class="flex gap-4">
        <a
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Privacidade</a
        >
        <a
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Termos de Serviço</a
        >
        <a
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Suporte</a
        >
      </div>
    </footer>
  </section>
</template>
