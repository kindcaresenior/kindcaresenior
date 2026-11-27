<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { useNutritionDashboardStore } from "../store";
import NutritionKpiCards from "./components/NutritionKpiCards.vue";
import NutritionAlertsPanel from "./components/NutritionAlertsPanel.vue";
import NutritionQuickActions from "./components/NutritionQuickActions.vue";
import { useLocale } from "@/i18n";
import { useAuthStore } from "@/shared/stores/auth";

const { t, d } = useLocale();
const store = useNutritionDashboardStore();
const auth = useAuthStore();

const REFRESH_INTERVAL_MS = 60_000;

const formatTime = (ms: number) =>
  d(new Date(ms), { hour: "2-digit", minute: "2-digit" });
const lastUpdatedLabel = computed(() =>
  store.lastUpdatedAt === null ? "" : formatTime(store.lastUpdatedAt),
);

// Um único temporizador: `schedule` sempre descarta o anterior.
let timer: ReturnType<typeof setTimeout> | null = null;
let disposed = false;

const isVisible = () => document.visibilityState === "visible";
// Every trigger (timer, return to the tab, manual action, new session) passes
// here: no query without a session or with the tab hidden.
const canQuery = () => !disposed && auth.user !== null && isVisible();

const clearTimer = () => {
  if (timer !== null) clearTimeout(timer);
  timer = null;
};

const schedule = (delay: number) => {
  clearTimer();
  if (!canQuery()) return;
  timer = setTimeout(onTick, delay);
};

// Consulta imediata; a contagem recomeça do início da tentativa aceita.
const attempt = (): boolean => {
  if (!canQuery() || !store.request()) return false;
  schedule(REFRESH_INTERVAL_MS);
  return true;
};

function onTick() {
  timer = null;
  if (!canQuery()) return;
  // Com consulta em andamento o disparo é pulado (sem fila); a contagem segue.
  if (!attempt()) schedule(REFRESH_INTERVAL_MS);
}

const onVisibilityChange = () => {
  if (!canQuery()) {
    clearTimer();
    return;
  }
  if (store.inFlight) {
    schedule(REFRESH_INTERVAL_MS);
    return;
  }
  const last = store.lastUpdatedAt;
  const elapsed = last === null ? Infinity : Date.now() - last;
  if (elapsed >= REFRESH_INTERVAL_MS) attempt();
  else schedule(REFRESH_INTERVAL_MS - elapsed);
};

// Sessão/unidade trocada: o store já descartou tudo; recomeça o ciclo.
// Sem usuário (logout), `attempt` não consulta: a navegação para o login
// desmonta a tela.
watch(
  () => store.epoch,
  () => {
    if (disposed) return;
    clearTimer();
    attempt();
  },
);

onMounted(() => {
  document.addEventListener("visibilitychange", onVisibilityChange);
  attempt();
});

onBeforeUnmount(() => {
  disposed = true;
  clearTimer();
  document.removeEventListener("visibilitychange", onVisibilityChange);
  store.reset();
});
</script>

<template>
  <section class="flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho da página -->
      <header class="mb-8">
        <p
          class="label-sm uppercase tracking-widest text-primary font-semibold mb-1"
          data-test="module-badge"
        >
          SeniorNutri
        </p>
        <h1 class="headline-lg text-on-surface m-0" data-test="page-title">
          {{ t("nutrition.dashboard.title") }}
        </h1>
        <p class="body-lg text-on-surface-variant mt-2" data-test="page-subtitle">
          {{ t("nutrition.dashboard.subtitle") }}
        </p>
      </header>

      <!-- Banner de erro com nova tentativa -->
      <div
        v-if="store.error"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="dashboard-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0">error_outline</span>
        <p class="body-md flex-1">{{ store.error }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto"
          data-test="dashboard-retry"
          :disabled="store.inFlight"
          @click="attempt()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.dashboard.retry") }}
        </button>
      </div>

      <!-- Skeleton de carregamento: cards + painel -->
      <div
        v-else-if="store.loading"
        class="space-y-6"
        data-test="dashboard-loading"
        role="status"
        :aria-label="t('nutrition.dashboard.loading')"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <div
            v-for="i in 4"
            :key="i"
            class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-outline-variant/40 p-6 space-y-3"
          >
            <div class="h-11 w-11 rounded-lg bg-surface-container-highest animate-pulse"></div>
            <div class="h-9 w-16 bg-surface-container-highest animate-pulse rounded"></div>
            <div class="h-4 w-36 bg-surface-container-highest animate-pulse rounded"></div>
          </div>
        </div>
        <div class="bg-surface-container-lowest rounded-md shadow-sm p-6 space-y-3">
          <div class="h-5 w-40 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-24 w-full bg-surface-container-highest animate-pulse rounded"></div>
        </div>
      </div>

      <!-- Conteúdo carregado -->
      <template v-else-if="store.kpis">
        <div class="mb-4 flex flex-wrap items-center justify-end gap-3">
          <p
            class="label-sm text-on-surface-variant m-0"
            data-test="dashboard-updated-at"
            aria-live="off"
          >
            {{ t("nutrition.dashboard.updatedAt", { time: lastUpdatedLabel }) }}
          </p>
          <button
            type="button"
            class="btn-secondary"
            data-test="dashboard-refresh"
            :disabled="store.inFlight"
            @click="attempt()"
          >
            <span class="material-symbols-outlined">refresh</span>
            {{ t("nutrition.dashboard.refresh") }}
          </button>
        </div>

        <div
          v-if="store.refreshError"
          class="mb-4 flex flex-col md:flex-row md:items-center gap-3 rounded-md border border-outline-variant bg-surface-container-low p-3 text-on-surface-variant"
          data-test="dashboard-refresh-error"
          role="status"
        >
          <p class="body-md flex-1 m-0">
            {{ t("nutrition.dashboard.refreshError", { time: lastUpdatedLabel }) }}
          </p>
          <button
            type="button"
            class="btn-secondary self-start md:self-auto"
            data-test="dashboard-refresh-retry"
            :disabled="store.inFlight"
            @click="attempt()"
          >
            {{ t("nutrition.dashboard.retry") }}
          </button>
        </div>

        <NutritionKpiCards class="mb-6 md:mb-8" :kpis="store.kpis" />

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <NutritionAlertsPanel
            class="lg:col-span-2"
            :low-intake="store.lowIntake"
            :hydration-risk="store.hydrationRisk"
            :incidents="store.incidents"
          />
          <NutritionQuickActions />
        </div>
      </template>
    </div>
  </section>
</template>
