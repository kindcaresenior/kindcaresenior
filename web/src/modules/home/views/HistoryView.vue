<script setup lang="ts">
import { onMounted, computed, ref } from "vue";
import { useRouter } from "vue-router";
import { fetchDashboardHistory, type DashboardActivity, toLocalDate } from "@/modules/home/api";
import {
  activityTitle,
  activityCategory,
  formatTime,
  formatAuthorIcon,
  userRoleLabelKey,
  HISTORY_FILTER_OPTIONS,
  historyFilterParams,
} from "@/modules/home/utils";
import { useTranslator, useLocale } from "@/i18n";

const { t, te } = useTranslator();
const { d } = useLocale();
const translator = { t, te };

// Rótulo de role vem de `common.roles.*`; role fora do enum mostra o valor cru.
function roleLabel(role: string | null | undefined): string {
  const key = userRoleLabelKey(role);
  return key && te(key) ? t(key) : key;
}

function formatDayLabel(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const dateStr = toLocalDate(date);
  const todayStr = toLocalDate(today);
  const yesterdayStr = toLocalDate(yesterday);

  if (dateStr === todayStr) return t("home.history.today");
  if (dateStr === yesterdayStr) return t("home.history.yesterday");

  return d(date, { day: "numeric", month: "long" });
}

interface DayGroup {
  label: string;
  items: DashboardActivity[];
}

const dayGroups = computed<DayGroup[]>(() => {
  const groups: DayGroup[] = [];
  const byLabel = new Map<string, DayGroup>();

  for (const activity of activities.value) {
    const date = activity.created_at ? new Date(activity.created_at) : new Date();
    const label = formatDayLabel(date);
    let group = byLabel.get(label);
    if (!group) {
      group = { label, items: [] };
      byLabel.set(label, group);
      groups.push(group);
    }
    group.items.push(activity);
  }

  return groups;
});

const router = useRouter();

const activities = ref<DashboardActivity[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const currentPage = ref(1);
const perPage = ref(10);
const lastPage = ref(1);
const activeFilter = ref("all");

function selectFilter(key: string) {
  if (activeFilter.value === key) return;
  activeFilter.value = key;
  loadPage(1);
}

async function loadPage(page: number): Promise<void> {
  const isFirstPage = page === 1;
  if (isFirstPage) {
    loading.value = true;
    error.value = null;
  }

  try {
    const filters = historyFilterParams(activeFilter.value);
    const response = filters
      ? await fetchDashboardHistory(page, perPage.value, filters)
      : await fetchDashboardHistory(page, perPage.value);

    activities.value = response.data;
    lastPage.value = response.meta?.last_page ?? 1;
    currentPage.value = page;
  } catch {
    if (isFirstPage) {
      error.value = t("home.history.error");
    }
  } finally {
    if (isFirstPage) {
      loading.value = false;
    }
  }
}

function goBack() {
  router.push({ name: "dashboard" });
}

function retry() {
  loadPage(1);
}

function goNext() {
  if (currentPage.value < lastPage.value) {
    loadPage(currentPage.value + 1);
  }
}

function goPrev() {
  if (currentPage.value > 1) {
    loadPage(currentPage.value - 1);
  }
}

onMounted(() => {
  loadPage(1);
});
</script>

<template>
  <section class="history-view flex flex-col">
    <div class="px-4 py-6 md:px-8 md:py-8 max-w-2xl mx-auto w-full flex-1">
      <header class="flex items-center gap-3 mb-6">
        <button
          type="button"
          class="btn-icon"
          @click="goBack"
          :aria-label="t('home.history.backToHome')"
          data-test="history-back"
        >
          <span class="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 class="headline-lg text-on-surface m-0">{{ t("home.history.title") }}</h1>
      </header>

      <p class="body-md text-on-surface-variant mb-6">
        {{ t("home.history.subtitle") }}
      </p>

      <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 pb-3 mb-3">
        <button
          v-for="option in HISTORY_FILTER_OPTIONS"
          :key="option.key"
          type="button"
          :data-test="`history-filter-${option.key}`"
          class="px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors shrink-0"
          :class="
            activeFilter === option.key
              ? 'bg-primary text-on-primary shadow-soft'
              : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
          "
          @click="selectFilter(option.key)"
        >
          {{ t(`home.history.filters.${option.key}`) }}
        </button>
      </div>

      <div
        v-if="loading"
        data-test="history-loading"
        class="space-y-4"
      >
        <div
          v-for="n in 5"
          :key="n"
          class="bg-surface-container-high rounded-md p-4 animate-pulse"
        >
          <div class="h-4 w-3/4 bg-outline-variant/30 rounded mb-2"></div>
          <div class="h-3 w-1/2 bg-outline-variant/30 rounded mb-2"></div>
          <div class="h-3 w-1/4 bg-outline-variant/30 rounded"></div>
        </div>
      </div>

      <div
        v-else-if="error"
        data-test="history-error"
        class="body-md text-error flex items-center gap-2 mb-4"
        role="alert"
      >
        <span class="material-symbols-outlined text-[18px]">error_outline</span>
        <span>{{ error }}</span>
        <button
          class="ml-auto text-secondary hover:underline bg-transparent border-0 cursor-pointer"
          @click="retry"
        >
          {{ t("home.history.retry") }}
        </button>
      </div>

      <template v-else>
        <div v-if="activities.length" class="space-y-6">
          <div
            v-for="group in dayGroups"
            :key="group.label"
            class="relative"
          >
            <h2 class="flex items-center gap-2 mb-3" data-test="history-group">
              <span class="text-xs font-bold uppercase tracking-wider text-on-surface-variant whitespace-nowrap">
                {{ group.label }}
              </span>
              <span class="h-px flex-1 bg-outline-variant"></span>
            </h2>
            <div class="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-outline-variant/60">
              <article
                v-for="activity in group.items"
                :key="activity.id"
                class="activity-item relative bg-surface-container-lowest p-4 rounded-lg border border-outline-variant/40 shadow-soft hover:shadow-soft-lg transition-shadow"
              >
                <span
                  class="absolute -left-[21px] top-4 w-3.5 h-3.5 rounded-full border-2 border-background"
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
                    <span>{{ formatTime(d, activity.created_at) }}</span>
                  </div>
                </div>
                <h3 class="text-[15px] font-semibold text-on-surface mt-1.5 leading-snug">
                  {{ activityTitle(translator, activity) }}
                </h3>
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
              </article>
            </div>
          </div>
        </div>

        <p
          v-else
          data-test="history-empty"
          class="body-md text-on-surface-variant text-center py-8"
        >
          {{ t("home.history.empty") }}
          <br class="hidden md:block" />
          {{ t("home.history.emptyHint") }}
        </p>
      </template>

      <div
        v-if="lastPage > 1 && !loading && !error && activities.length"
        class="mt-8 mb-6 flex items-center justify-center gap-3"
      >
        <button
          class="w-9 h-9 rounded-full flex items-center justify-center border border-outline-variant bg-surface-container-lowest text-on-surface transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          data-test="history-prev-page"
          :aria-label="t('home.history.prevPage')"
          :disabled="currentPage <= 1"
          @click="goPrev"
        >
          <span class="material-symbols-outlined text-[20px] leading-none">chevron_left</span>
        </button>
        <span class="text-sm font-semibold text-on-surface-variant px-3">
          {{ t("home.history.page", { current: currentPage, total: lastPage }) }}
        </span>
        <button
          class="w-9 h-9 rounded-full flex items-center justify-center border border-outline-variant bg-surface-container-lowest text-on-surface transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          data-test="history-next-page"
          :aria-label="t('home.history.nextPage')"
          :disabled="currentPage >= lastPage"
          @click="goNext"
        >
          <span class="material-symbols-outlined text-[20px] leading-none">chevron_right</span>
        </button>
      </div>
    </div>
  </section>
</template>