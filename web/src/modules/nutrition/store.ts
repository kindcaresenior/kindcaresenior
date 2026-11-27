import { ref, computed, watch } from "vue";
import { defineStore } from "pinia";
import {
  getNutritionDashboard,
  type NutritionDashboard,
  type NutritionDashboardAlerts,
  type NutritionKpis,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { useAuthStore } from "@/shared/stores/auth";

// Store não pode chamar `useTranslator()` (exige componente ativo); a instância
// global do vue-i18n é a mesma que `useI18n()` devolve dentro do componente, então
// o texto sai já traduzido para o `ref`.
// Arrow functions: `i18n.global.t` depende do `this` do composer, então não
// pode ser desreferenciado e guardado direto.
const translator: Translator = {
  t: (key, named) => i18n.global.t(key, named ?? {}),
  te: (key) => i18n.global.te(key),
};

// A response without the expected shape is a failed attempt, not data: it must
// not throw outside the failure path nor replace what is on screen.
function isDashboard(data: unknown): data is NutritionDashboard {
  const value = data as Partial<NutritionDashboard> | null | undefined;
  const alerts = value?.alerts;
  return (
    typeof value?.kpis === "object" &&
    value.kpis !== null &&
    typeof alerts === "object" &&
    alerts !== null &&
    Array.isArray(alerts.low_intake) &&
    Array.isArray(alerts.hydration_risk) &&
    Array.isArray(alerts.incidents)
  );
}

/** Prazo máximo (ms) da consulta do dashboard antes de liberar a próxima tentativa. */
export const DASHBOARD_REQUEST_TIMEOUT_MS = 15_000;

export const useNutritionDashboardStore = defineStore(
  "nutritionDashboard",
  () => {
    const kpis = ref<NutritionKpis | null>(null);
    const alerts = ref<NutritionDashboardAlerts | null>(null);
    // Esqueleto: só vale enquanto não há dados. Inicia `true` para que o
    // primeiro frame antes do `request()` da view já mostre o skeleton.
    const loading = ref(true);
    // Atualização em segundo plano: só existe depois do primeiro sucesso.
    const refreshing = ref(false);
    // Erro da primeira carga (sem dados) — alimenta o banner com "Tentar novamente".
    const error = ref<string | null>(null);
    // Erro de atualização em segundo plano — convive com os dados antigos.
    const refreshError = ref<string | null>(null);
    // Instante (ms) em que a última resposta válida foi aplicada.
    const lastUpdatedAt = ref<number | null>(null);
    // Há consulta em andamento (manual, automática ou por retorno à aba).
    const inFlight = ref(false);
    // Incrementa a cada reset: a view observa para reiniciar o ciclo.
    const epoch = ref(0);

    // Identifica a tentativa vigente; respostas de tentativas antigas
    // (outra montagem, outra sessão/unidade, timeout) são descartadas.
    let attemptId = 0;
    let controller: AbortController | null = null;
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    const lowIntake = computed(() => alerts.value?.low_intake ?? []);
    const hydrationRisk = computed(() => alerts.value?.hydration_risk ?? []);
    const incidents = computed(() => alerts.value?.incidents ?? []);
    const hasData = computed(() => kpis.value !== null);

    const releaseAttempt = () => {
      if (timeoutHandle !== null) clearTimeout(timeoutHandle);
      timeoutHandle = null;
      controller = null;
      inFlight.value = false;
    };

    /**
     * Inicia uma consulta se não houver outra em andamento. Retorna `true` quando
     * a tentativa foi aceita; `false` quando foi pulada (sem enfileirar).
     */
    const request = (): boolean => {
      if (inFlight.value) return false;

      const id = ++attemptId;
      const ctrl = new AbortController();
      controller = ctrl;
      inFlight.value = true;
      if (hasData.value) refreshing.value = true;
      else loading.value = true;

      const fail = (e: unknown) => {
        if (id !== attemptId) return;
        releaseAttempt();
        refreshing.value = false;
        const message = extractApiErrorLocalized(
          translator,
          e,
          "nutrition.dashboard.loadError",
        );
        if (hasData.value) {
          // Preserva KPIs, alertas e horário; o aviso é separado do banner.
          refreshError.value = message;
        } else {
          loading.value = false;
          error.value = message;
        }
      };

      timeoutHandle = setTimeout(() => {
        if (id !== attemptId) return;
        ctrl.abort();
        fail(new DOMException("", "TimeoutError"));
        // Invalida uma resposta que ainda chegue depois do prazo.
        attemptId++;
      }, DASHBOARD_REQUEST_TIMEOUT_MS);

      getNutritionDashboard({ signal: ctrl.signal }).then(
        (data: unknown) => {
          if (id !== attemptId) return;
          if (!isDashboard(data)) {
            fail(new TypeError());
            return;
          }
          releaseAttempt();
          kpis.value = data.kpis;
          alerts.value = data.alerts;
          lastUpdatedAt.value = Date.now();
          error.value = null;
          refreshError.value = null;
          loading.value = false;
          refreshing.value = false;
        },
        fail,
      );
      return true;
    };

    /** Cancela a consulta e devolve o painel ao estado inicial (sem dados). */
    const reset = () => {
      attemptId++;
      controller?.abort();
      releaseAttempt();
      kpis.value = null;
      alerts.value = null;
      loading.value = true;
      refreshing.value = false;
      error.value = null;
      refreshError.value = null;
      lastUpdatedAt.value = null;
      epoch.value++;
    };

    // Trocar de sessão ou de unidade descarta a consulta e os dados anteriores.
    const auth = useAuthStore();
    watch(
      () => `${auth.user?.id ?? ""}:${auth.user?.facility_id ?? ""}`,
      () => reset(),
      { flush: "sync" },
    );

    return {
      kpis,
      alerts,
      loading,
      refreshing,
      error,
      refreshError,
      lastUpdatedAt,
      inFlight,
      epoch,
      lowIntake,
      hydrationRisk,
      incidents,
      hasData,
      request,
      reset,
    };
  },
);
