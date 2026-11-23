import { ref } from "vue";
import { defineStore } from "pinia";
import {
  fetchActiveStockAlerts,
  fetchBirthdayCount,
  fetchDashboardActivity,
  fetchDashboardSummary,
  fetchLateMedicationDoses,
  toLocalDate,
  toMonthDay,
  type DashboardActivity,
  type DashboardSummary,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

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

  const summary = ref<DashboardSummary | null>(null);
  const summaryLoading = ref(false);
  const summaryError = ref<string | null>(null);

  const loadSummary = async (): Promise<void> => {
    summaryLoading.value = true;
    summaryError.value = null;
    try {
      summary.value = await fetchDashboardSummary();
    } catch (e) {
      summary.value = null;
      summaryError.value = extractApiErrorLocalized(translator, e, "home.messages.summaryError");
    } finally {
      summaryLoading.value = false;
    }
  };

  const loadAttention = async (): Promise<void> => {
    attentionLoading.value = true;
    attentionError.value = null;
    try {
      const [birthdays, lateDoses] = await Promise.all([
        fetchBirthdayCount(toMonthDay()),
        fetchLateMedicationDoses(toLocalDate()),
      ]);
      attention.value = birthdays + lateDoses;
    } catch (e) {
      attention.value = null;
      attentionError.value = extractApiErrorLocalized(translator, e, "home.messages.attentionError");
    } finally {
      attentionLoading.value = false;
    }
  };

  const loadAlerts = async (): Promise<void> => {
    alertLoading.value = true;
    alertError.value = null;
    try {
      alertCount.value = await fetchActiveStockAlerts();
    } catch (e) {
      alertCount.value = null;
      alertError.value = extractApiErrorLocalized(translator, e, "home.messages.alertError");
    } finally {
      alertLoading.value = false;
    }
  };

  const loadActivity = async (): Promise<void> => {
    activityLoading.value = true;
    activityError.value = null;
    try {
      activity.value = await fetchDashboardActivity();
    } catch (e) {
      activity.value = [];
      activityError.value = extractApiErrorLocalized(translator, e, "home.messages.activityError");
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
    summary,
    summaryLoading,
    summaryError,
    loadSummary,
    loadAttention,
    loadAlerts,
    loadActivity,
  };
});
