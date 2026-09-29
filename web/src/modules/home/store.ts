import { ref } from "vue";
import { defineStore } from "pinia";
import {
  fetchActiveStockAlerts,
  fetchBirthdayCount,
  fetchDashboardActivity,
  fetchLateMedicationDoses,
  toLocalDate,
  toMonthDay,
  type DashboardActivity,
} from "./api";

export const useDashboardStore = defineStore("dashboard", () => {
  const attention = ref<number | null>(null);
  const attentionLoading = ref(false);
  const attentionError = ref<string | null>(null);

  const alertCount = ref<number | null>(null);
  const alertLoading = ref(false);
  const alertError = ref<string | null>(null);

  const activity = ref<DashboardActivity[]>([]);
  const activityLoading = ref(false);
  const activityError = ref<string | null>(null);

  const loadAttention = async (): Promise<void> => {
    attentionLoading.value = true;
    attentionError.value = null;
    try {
      const [birthdays, lateDoses] = await Promise.all([
        fetchBirthdayCount(toMonthDay()),
        fetchLateMedicationDoses(toLocalDate()),
      ]);
      attention.value = birthdays + lateDoses;
    } catch {
      attention.value = null;
      attentionError.value = "Erro ao carregar atenção do dia";
    } finally {
      attentionLoading.value = false;
    }
  };

  const loadAlerts = async (): Promise<void> => {
    alertLoading.value = true;
    alertError.value = null;
    try {
      alertCount.value = await fetchActiveStockAlerts();
    } catch {
      alertCount.value = null;
      alertError.value = "Erro ao carregar alertas de medicamento";
    } finally {
      alertLoading.value = false;
    }
  };

  const loadActivity = async (): Promise<void> => {
    activityLoading.value = true;
    activityError.value = null;
    try {
      activity.value = await fetchDashboardActivity();
    } catch {
      activity.value = [];
      activityError.value = "Erro ao carregar atividade recente";
    } finally {
      activityLoading.value = false;
    }
  };

  return {
    attention,
    attentionLoading,
    attentionError,
    alertCount,
    alertLoading,
    alertError,
    activity,
    activityLoading,
    activityError,
    loadAttention,
    loadAlerts,
    loadActivity,
  };
});