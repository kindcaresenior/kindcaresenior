<script setup lang="ts">
import { useLocale } from "@/i18n";
import type {
  NutritionHydrationAlert,
  NutritionIncident,
  NutritionLowIntakeAlert,
} from "../../api";

defineProps<{
  lowIntake: NutritionLowIntakeAlert[];
  hydrationRisk: NutritionHydrationAlert[];
  incidents: NutritionIncident[];
}>();

const { t, n, d } = useLocale();

function residentName(name: string | null): string {
  return name || t("nutrition.dashboard.alerts.unknownResident");
}

function roomLabel(room: string | null): string | null {
  return room ? t("nutrition.dashboard.alerts.room", { room }) : null;
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return d(date, { hour: "2-digit", minute: "2-digit" });
}
</script>

<template>
  <section
    class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8"
    data-test="alerts-panel"
  >
    <h3 class="headline-md text-on-surface mb-6 flex items-center gap-2">
      <span class="material-symbols-outlined text-error">warning</span>
      {{ t("nutrition.dashboard.alerts.sectionTitle") }}
    </h3>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Baixa ingestão: recusas/ingestão mínima nas últimas 24h -->
      <div class="min-w-0" data-test="low-intake-block">
        <h4 class="title-md text-on-surface mb-1 flex items-center gap-2">
          <span class="material-symbols-outlined text-[20px] text-tertiary">restaurant</span>
          {{ t("nutrition.dashboard.alerts.lowIntake.title") }}
        </h4>
        <p class="body-sm text-outline mb-3">
          {{ t("nutrition.dashboard.alerts.lowIntake.hint") }}
        </p>

        <p
          v-if="!lowIntake.length"
          class="body-md text-on-surface-variant"
          data-test="low-intake-empty"
        >
          {{ t("nutrition.dashboard.alerts.lowIntake.empty") }}
        </p>
        <ul v-else class="space-y-2">
          <li
            v-for="alert in lowIntake"
            :key="alert.resident_id"
            class="bg-surface-container-low rounded-lg border border-outline-variant/40 p-3"
            :data-test="`low-intake-item-${alert.resident_id}`"
          >
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-[15px] font-semibold text-on-surface truncate">
                {{ residentName(alert.resident_name) }}
              </span>
              <span
                v-if="roomLabel(alert.room)"
                class="label-sm text-on-surface-variant whitespace-nowrap"
              >
                {{ roomLabel(alert.room) }}
              </span>
            </div>
            <p class="body-sm text-tertiary font-medium mt-1">
              {{ t("nutrition.dashboard.alerts.lowIntake.records", { count: alert.qualifying_records }) }}
            </p>
          </li>
        </ul>
      </div>

      <!-- Risco de desidratação: < 60% da meta, após as 15:00 -->
      <div class="min-w-0" data-test="hydration-block">
        <h4 class="title-md text-on-surface mb-1 flex items-center gap-2">
          <span class="material-symbols-outlined text-[20px] text-primary">water_drop</span>
          {{ t("nutrition.dashboard.alerts.hydration.title") }}
        </h4>
        <p class="body-sm text-outline mb-3">
          {{ t("nutrition.dashboard.alerts.hydration.hint") }}
        </p>

        <p
          v-if="!hydrationRisk.length"
          class="body-md text-on-surface-variant"
          data-test="hydration-empty"
        >
          {{ t("nutrition.dashboard.alerts.hydration.empty") }}
        </p>
        <ul v-else class="space-y-2">
          <li
            v-for="alert in hydrationRisk"
            :key="alert.resident_id"
            class="bg-surface-container-low rounded-lg border border-outline-variant/40 p-3"
            :data-test="`hydration-item-${alert.resident_id}`"
          >
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-[15px] font-semibold text-on-surface truncate">
                {{ residentName(alert.resident_name) }}
              </span>
              <span
                v-if="roomLabel(alert.room)"
                class="label-sm text-on-surface-variant whitespace-nowrap"
              >
                {{ roomLabel(alert.room) }}
              </span>
            </div>
            <div class="flex items-center gap-2 mt-2">
              <div class="flex-1 h-1.5 bg-outline-variant/50 rounded-full overflow-hidden">
                <div
                  class="h-full bg-error rounded-full"
                  :style="{ width: `${Math.min(alert.percentage, 100)}%` }"
                ></div>
              </div>
              <span class="badge-danger label-sm whitespace-nowrap" data-test="hydration-percentage">
                {{ t("nutrition.dashboard.alerts.hydration.percentage", { percentage: n(alert.percentage) }) }}
              </span>
            </div>
          </li>
        </ul>
      </div>

      <!-- Intercorrências do dia (linha do tempo) -->
      <div class="min-w-0" data-test="incidents-block">
        <h4 class="title-md text-on-surface mb-1 flex items-center gap-2">
          <span class="material-symbols-outlined text-[20px] text-error">emergency_home</span>
          {{ t("nutrition.dashboard.alerts.incidents.title") }}
        </h4>
        <p class="body-sm text-outline mb-3">
          {{ t("nutrition.dashboard.alerts.incidents.hint") }}
        </p>

        <p
          v-if="!incidents.length"
          class="body-md text-on-surface-variant"
          data-test="incidents-empty"
        >
          {{ t("nutrition.dashboard.alerts.incidents.empty") }}
        </p>
        <ul
          v-else
          class="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-outline-variant/60 pb-2"
        >
          <li
            v-for="incident in incidents"
            :key="incident.meal_ingestion_log_id"
            class="relative bg-surface-container-low p-3 rounded-lg border border-outline-variant/40"
            :data-test="`incident-item-${incident.meal_ingestion_log_id}`"
          >
            <span
              class="absolute -left-[21px] top-4 w-3.5 h-3.5 rounded-full bg-error border-2 border-surface-container-lowest"
            ></span>
            <div class="flex items-start justify-between gap-2">
              <span class="text-[15px] font-semibold text-on-surface truncate">
                {{ residentName(incident.resident_name) }}
              </span>
              <span class="flex items-center gap-1 label-sm text-outline whitespace-nowrap">
                <span class="material-symbols-outlined text-[15px]">schedule</span>
                {{ formatTime(incident.recorded_at) }}
              </span>
            </div>
            <div class="mt-1.5 flex flex-wrap items-center gap-2">
              <span
                v-if="incident.incident_type"
                class="badge-danger label-sm"
              >{{ incident.incident_type }}</span>
              <span v-if="roomLabel(incident.room)" class="label-sm text-on-surface-variant">
                {{ roomLabel(incident.room) }}
              </span>
            </div>
            <p v-if="incident.notes" class="body-sm text-on-surface-variant mt-1.5">
              {{ incident.notes }}
            </p>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
