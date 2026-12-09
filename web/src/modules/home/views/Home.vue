<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import SourceCodeLink from "@/components/SourceCodeLink.vue";
import { useAuthStore } from "@/shared/stores/auth";
import { usePermission } from "@/shared/composables/usePermission";
import { useRouteAccess } from "@/router/access";
import { NUTRITION_ROUTES } from "@/modules/nutrition/constants";
import { useResidentsStore } from "@/modules/residentes";
import { useDashboardStore } from "@/modules/home";
import DashboardStatCard from "../components/DashboardStatCard.vue";
import { useTranslator, useLocale } from "@/i18n";
import {
  activityTitle,
  activityCategory,
  formatFeedTime,
  formatAuthorIcon,
  userRoleLabelKey,
  homeAreaFor,
} from "@/modules/home/utils";

const { t, te } = useTranslator();
const { d } = useLocale();
const translator = { t, te };

// Rótulo de role vem de `common.roles.*`; role fora do enum mostra o valor cru.
function roleLabel(role: string | null | undefined): string {
  const key = userRoleLabelKey(role);
  return key && te(key) ? t(key) : key;
}

const router = useRouter();
const authStore = useAuthStore();
const residentsStore = useResidentsStore();
const dashboardStore = useDashboardStore();
const { hasRole } = usePermission();
const { canAccess } = useRouteAccess();

// Só os papéis da `DashboardPolicy` recebem os dados: os outros (cozinha,
// nutrição, médico, familiar) veem o cartão da própria área e nada é pedido à
// API, em vez de cartões "Indisponível" com 403 (TASK-736).
const areaCard = computed(() => homeAreaFor(hasRole));
const showDashboard = computed(() => areaCard.value === null);

const firstName = computed(() => authStore.user?.name?.trim().split(/\s+/)[0] ?? t("common.sidebar.fallbackUser"));

const todayLabel = computed(() => {
  return d(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
});

onMounted(() => {
  if (!showDashboard.value) return;
  residentsStore.fetchActiveCount();
  dashboardStore.loadAttention();
  dashboardStore.loadAlerts();
  dashboardStore.loadSummary();
  dashboardStore.loadActivity();
});

const activeCount = computed(() => residentsStore.activeCount);
const activeLoading = computed(() => residentsStore.activeCountLoading);
const activeError = computed(() => residentsStore.activeCountError);

// Visível para quem abre a tela de registro de ingestão (`meta.roles`).
const canRegisterIntake = computed(() => canAccess(NUTRITION_ROUTES.intakeRegister));
// Same rule as the route (and the API): caregivers cannot register residents (TASK-763).
const canCreateResident = computed(() => canAccess("resident-new"));

function goToIntake() {
  router.push({ name: NUTRITION_ROUTES.intakeRegister });
}

function goToNewResident() {
  router.push({ name: "resident-new" });
}

function goToMedications() {
  if (router.hasRoute("medications-hub")) {
    router.push({ name: "medications-hub" });
  }
}

function openUpcomingBirthdays() {
  if (router.hasRoute("resident-list")) {
    router.push({ name: "resident-list", query: { birthday_period: "week" } });
  }
}

function goTo(name: string) {
  if (router.hasRoute(name)) router.push({ name });
}

const summaryValue = (key: "late_doses" | "pending_doses" | "low_stock_medications" | "birthdays_today") =>
  dashboardStore.summary?.[key] ?? null;

function retrySummary() {
  dashboardStore.loadSummary();
}

function viewAllHistory() {
  router.push({ name: "dashboard-history" });
}

function retryAttention() {
  dashboardStore.loadAttention();
}

function retryAlerts() {
  dashboardStore.loadAlerts();
}

function retryResidents() {
  residentsStore.fetchActiveCount();
}
</script>

<template>
  <section class="dashboard-view flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho da página -->
      <header class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 class="headline-lg text-on-surface m-0">{{ t("home.dashboard.greeting", { name: firstName }) }}</h1>
          <p class="body-lg text-on-surface-variant mt-2 flex items-center gap-2">
            <span class="material-symbols-outlined text-primary">calendar_today</span>
            {{ todayLabel }}
          </p>
        </div>
        <div v-if="showDashboard || canRegisterIntake" class="flex flex-wrap gap-2 self-start md:self-auto">
          <!-- Refeição e hidratação em 2 toques: atalho → botão do residente (TASK-737) -->
          <button
            v-if="canRegisterIntake"
            type="button"
            class="btn-secondary"
            data-test="intake-shortcut"
            @click="goToIntake"
          >
            <span class="material-symbols-outlined" aria-hidden="true">water_drop</span>
            {{ t("home.dashboard.intakeShortcut") }}
          </button>
          <button
            v-if="showDashboard && canCreateResident"
            class="btn-primary"
            data-test="new-record-btn"
            @click="goToNewResident"
          >
            <span class="material-symbols-outlined">add</span>
            {{ t("home.dashboard.newRecord") }}
          </button>
        </div>
      </header>

      <section
        v-if="areaCard"
        class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        data-test="area-card"
        :data-area="areaCard.area"
      >
        <div>
          <h2 class="headline-md text-on-surface">{{ t(`home.dashboard.area.${areaCard.area}.title`) }}</h2>
          <p class="body-md text-on-surface-variant mt-1">{{ t(`home.dashboard.area.${areaCard.area}.hint`) }}</p>
        </div>
        <RouterLink :to="{ name: areaCard.routeName }" class="btn-primary" data-test="area-link">
          <span class="material-symbols-outlined" aria-hidden="true">{{ areaCard.icon }}</span>
          {{ t(`home.dashboard.area.${areaCard.area}.action`) }}
        </RouterLink>
      </section>

      <!-- Cards de resumo -->
      <div v-if="showDashboard" class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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
              <span v-else-if="activeError" class="text-outline">—</span>
              <span v-else>{{ activeCount }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">{{ t("home.dashboard.activeResidents") }}</p>
            <p v-if="activeError" class="body-sm text-error mt-1 flex items-center gap-2">
              <span
                class="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >error_outline</span>
              {{ t("home.dashboard.cardUnavailable") }}
              <button
                type="button"
                class="font-label text-primary hover:underline bg-transparent border-0 cursor-pointer p-0"
                data-test="active-retry"
                @click="retryResidents"
              >
                {{ t("home.dashboard.cardRetry") }}
              </button>
            </p>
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
                <span class="material-symbols-outlined fill-icon text-3xl">
                  notifications_active
                </span>
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="attention-count">
              <span v-if="dashboardStore.attentionLoading">—</span>
              <span v-else-if="dashboardStore.attentionError" class="text-outline">—</span>
              <span v-else>{{ dashboardStore.attention }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">{{ t("home.dashboard.attentionToday") }}</p>
            <p v-if="dashboardStore.attentionError" class="body-sm text-error mt-1 flex items-center gap-2">
              <span
                class="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >error_outline</span>
              {{ t("home.dashboard.cardUnavailable") }}
              <button
                type="button"
                class="font-label text-primary hover:underline bg-transparent border-0 cursor-pointer p-0"
                data-test="attention-retry"
                @click="retryAttention"
              >
                {{ t("home.dashboard.cardRetry") }}
              </button>
            </p>
            <p v-else class="body-sm text-outline mt-1">{{ t("home.dashboard.attentionHint") }}</p>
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
                <span class="material-symbols-outlined fill-icon text-3xl">
                  medical_services
                </span>
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="medication-count">
              <span v-if="dashboardStore.alertLoading">—</span>
              <span v-else-if="dashboardStore.alertError" class="text-outline">—</span>
              <span v-else>{{ dashboardStore.alertCount }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">
              {{ t("home.dashboard.medicationAlerts") }}
            </p>
            <p v-if="!dashboardStore.alertError" class="body-sm text-outline mt-1">
              {{ t("home.dashboard.medicationAlertsHint") }}
            </p>
            <p v-if="dashboardStore.alertError" class="body-sm text-error mt-1 flex items-center gap-2">
              <span
                class="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >error_outline</span>
              {{ t("home.dashboard.cardUnavailable") }}
              <button
                type="button"
                class="font-label text-primary hover:underline bg-transparent border-0 cursor-pointer p-0"
                data-test="medication-retry"
                @click="retryAlerts"
              >
                {{ t("home.dashboard.cardRetry") }}
              </button>
            </p>
            <button
              class="mt-3 inline-flex items-center gap-1 text-secondary font-label hover:underline bg-transparent border-0 cursor-pointer p-0"
              data-test="medication-link"
              @click="goToMedications"
            >
              {{ t("home.dashboard.viewAlerts") }}
              <span class="material-symbols-outlined text-sm align-middle">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- Resumo do dia: um número por card, sem misturar tipos -->
      <section v-if="showDashboard" class="mb-8" data-test="summary-section" :aria-label="t('home.dashboard.summaryTitle')">
        <h2 class="headline-md text-on-surface mb-4">{{ t("home.dashboard.summaryTitle") }}</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
          <DashboardStatCard
            test-id="late-doses"
            :label="t('home.dashboard.lateDoses')"
            :hint="t('home.dashboard.lateDosesHint')"
            icon="alarm"
            border-class="border-error"
            icon-class="bg-error/10 text-error"
            :value="summaryValue('late_doses')"
            :loading="dashboardStore.summaryLoading"
            :error="dashboardStore.summaryError"
            :link-label="t('home.dashboard.viewAgenda')"
            @retry="retrySummary"
            @open="goTo('medications-schedule')"
          />
          <DashboardStatCard
            test-id="pending-doses"
            :label="t('home.dashboard.pendingDoses')"
            :hint="t('home.dashboard.pendingDosesHint')"
            icon="pending_actions"
            border-class="border-primary"
            icon-class="bg-primary-container/20 text-primary"
            :value="summaryValue('pending_doses')"
            :loading="dashboardStore.summaryLoading"
            :error="dashboardStore.summaryError"
            :link-label="t('home.dashboard.viewAgenda')"
            @retry="retrySummary"
            @open="goTo('medications-schedule')"
          />
          <DashboardStatCard
            test-id="low-stock"
            :label="t('home.dashboard.lowStock')"
            :hint="t('home.dashboard.lowStockHint')"
            icon="inventory_2"
            border-class="border-secondary"
            icon-class="bg-secondary/20 text-secondary"
            :value="summaryValue('low_stock_medications')"
            :loading="dashboardStore.summaryLoading"
            :error="dashboardStore.summaryError"
            :link-label="t('home.dashboard.viewPharmacy')"
            @retry="retrySummary"
            @open="goTo('medications-pharmacy')"
          />
          <DashboardStatCard
            test-id="birthdays"
            :label="t('home.dashboard.birthdaysToday')"
            :hint="t('home.dashboard.birthdaysHint')"
            icon="cake"
            border-class="border-tertiary-container"
            icon-class="bg-tertiary-container/20 text-tertiary-container"
            :value="summaryValue('birthdays_today')"
            :loading="dashboardStore.summaryLoading"
            :error="dashboardStore.summaryError"
            :link-label="t('home.dashboard.viewResidents')"
            @retry="retrySummary"
            @open="openUpcomingBirthdays"
          />
        </div>
      </section>

      <!-- Atividade Recente (dado real) -->
      <section
        v-if="showDashboard"
        class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8"
        data-test="activity-card"
      >
        <h3 class="headline-md text-on-surface mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined text-primary">history</span>
          {{ t("home.dashboard.activityTitle") }}
        </h3>
        <div
          v-if="dashboardStore.activityLoading"
          data-test="activity-loading"
          class="body-md text-on-surface-variant"
        >
          {{ t("home.dashboard.activityLoading") }}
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
            v-if="dashboardStore.activity.length"
            class="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-outline-variant/60 pb-2"
          >
            <li
              v-for="activity in dashboardStore.activity"
              :key="activity.id"
              class="activity-item relative bg-surface-container-lowest p-4 rounded-lg border border-outline-variant/40 shadow-soft hover:shadow-soft-lg transition-shadow"
            >
              <span
                class="absolute -left-[21px] top-4 w-3.5 h-3.5 rounded-full border-2 border-surface-container-lowest"
                :class="activityCategory(activity).dotClass"
              ></span>
              <div class="flex items-start justify-between gap-2">
                <span
                  class="px-2 py-0.5 text-[11px] font-semibold tracking-wide rounded-md"
                  :class="activityCategory(activity).chipClass"
                >
                  {{ t(activityCategory(activity).labelKey) }}
                </span>
                <div class="flex items-center gap-1 text-xs text-outline font-medium">
                  <span class="material-symbols-outlined text-[15px]">schedule</span>
                  <span>{{ formatFeedTime(d, activity.created_at) }}</span>
                </div>
              </div>
              <p class="text-[15px] font-semibold text-on-surface mt-1.5 leading-snug">
                {{ activityTitle(translator, activity) }}
              </p>
              <div class="mt-2 pt-2 border-t border-outline-variant/40 text-xs space-y-1">
                <div v-if="activity.resident" class="flex items-center gap-1.5 text-on-surface-variant">
                  <span class="material-symbols-outlined text-[15px] text-outline">person</span>
                  <span>
                    {{ t("common.fields.resident_id") }}:
                    <strong class="font-semibold text-on-surface">{{ activity.resident.name }}</strong>
                  </span>
                </div>
                <div v-if="activity.user" class="flex items-center gap-1.5 text-on-surface-variant">
                  <span class="material-symbols-outlined text-[15px] text-outline">
                    {{ formatAuthorIcon(activity.user.role) }}
                  </span>
                  <span>
                    {{ activity.user.name }}
                    <template v-if="activity.user.role">
                      · {{ roleLabel(activity.user.role) }}
                    </template>
                  </span>
                </div>
                <div v-else class="flex items-center gap-1.5 text-on-surface-variant" data-test="activity-system">
                  <span class="material-symbols-outlined text-[15px] text-outline">settings</span>
                  <span>{{ t("home.activity.system") }}</span>
                </div>
              </div>
            </li>
          </ul>
          <p v-else data-test="activity-empty" class="body-md text-on-surface-variant">
            {{ t("home.dashboard.activityEmpty") }}
          </p>
        </template>
        <button
          class="w-full mt-4 py-3 text-primary font-label border border-primary/20 rounded-lg hover:bg-primary/5 transition-colors"
          data-test="history-btn"
          @click="viewAllHistory"
        >
          {{ t("home.dashboard.viewAllHistory") }}
        </button>
      </section>
    </div>

    <!-- Rodapé -->
    <footer
      class="mt-auto flex flex-col md:flex-row justify-between items-center w-full py-4 px-4 md:px-10 gap-2 bg-surface-container-low border-t border-outline-variant/30"
    >
      <span class="body-md text-on-surface-variant">
        {{ t("home.dashboard.footerCopyright", { year: new Date().getFullYear() }) }}
      </span>
      <div class="flex flex-wrap justify-center gap-x-4 gap-y-2">
        <SourceCodeLink class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors" />
        <RouterLink
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          :to="{ name: 'privacy' }"
          data-test="dashboard-privacy"
        >{{ t("home.dashboard.footerPrivacy") }}</RouterLink
        >
        <RouterLink
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          :to="{ name: 'terms' }"
          data-test="dashboard-terms"
        >{{ t("home.dashboard.footerTerms") }}</RouterLink
        >
        <a
          class="label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
        >{{ t("home.dashboard.footerSupport") }}</a
        >
      </div>
    </footer>
  </section>
</template>
