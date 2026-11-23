<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { type Shift, shiftOf } from "../../domain";
import { useLocale, useTranslator } from "@/i18n";
import { parseDate } from "@/shared/utils";
import { getAdministrationRouteLabelKey, SHIFT_LABEL_KEYS } from "../../constants";
import type { MedicationSchedule } from "../../api";

const props = defineProps<{
  schedules: MedicationSchedule[];
  canConfirm: boolean;
  pendingIds?: number[];
}>();

const emit = defineEmits<{
  (e: "confirm", schedule: MedicationSchedule): void;
  (e: "cancel", schedule: MedicationSchedule): void;
  (e: "open-resident", residentId: number): void;
}>();

const { d } = useLocale();
const { t, te } = useTranslator();

/**
 * Rótulo de enum com queda para o valor cru: enum novo da API não pode virar
 * o caminho da chave na tela.
 */
function enumLabel(key: string): string {
  if (!key) return "";
  return te(key) ? t(key) : key;
}

/** O horário segue o idioma ativo (pt-BR 08:30 / en 08:30 via `d()`). */
function timeLabel(iso: string): string {
  const date = parseDate(iso);
  if (!date) return t("medications.terms.unknownValue");
  return d(date, { hour: "2-digit", minute: "2-digit" });
}

type ShiftFilter = Shift | "all";
// Menu de ações (⋮): um só, teleportado para o body e posicionado pelo botão,
// porque a tabela tem overflow e cortaria um menu absoluto na última linha.
const menu = ref<{ schedule: MedicationSchedule; top: number; right: number } | null>(
  null,
);
const menuEl = ref<HTMLElement | null>(null);
let menuOpener: HTMLElement | null = null;

// Doses whose window has not opened are disabled. One timeout fires when the
// next window opens (no polling), and the clock is re-read when the tab becomes
// visible again, because browsers throttle timers in background tabs. A missing
// `administrable_at` never blocks the button: the API is the authority (422).
const nowMs = ref(Date.now());
let windowTimer: number | undefined;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const administrableMs = (s: MedicationSchedule): number =>
  s.administrable_at ? Date.parse(s.administrable_at) : Number.NaN;

const tooEarly = (s: MedicationSchedule): boolean => {
  const opensAt = administrableMs(s);
  return Number.isFinite(opensAt) && opensAt > nowMs.value;
};

function scheduleNextWindow() {
  window.clearTimeout(windowTimer);
  windowTimer = undefined;
  const now = Date.now();
  nowMs.value = now;
  const upcoming = props.schedules
    .filter((s) => s.status === "pending" || s.status === "late")
    .map(administrableMs)
    .filter((opensAt) => Number.isFinite(opensAt) && opensAt > now);
  if (upcoming.length === 0) return;
  const delay = Math.min(Math.min(...upcoming) - now + 250, MAX_TIMEOUT_MS);
  windowTimer = window.setTimeout(scheduleNextWindow, delay);
}

function onVisibilityChange() {
  if (document.visibilityState === "visible") scheduleNextWindow();
}

watch(() => props.schedules, scheduleNextWindow, { immediate: true });
document.addEventListener("visibilitychange", onVisibilityChange);
onBeforeUnmount(() => {
  window.clearTimeout(windowTimer);
  document.removeEventListener("visibilitychange", onVisibilityChange);
});

const isOpenDose = (s: MedicationSchedule): boolean =>
  s.status === "pending" || s.status === "late";

const canCancel = (s: MedicationSchedule): boolean => props.canConfirm && isOpenDose(s);

async function openMenu(sched: MedicationSchedule, event: MouseEvent) {
  const button = event.currentTarget as HTMLElement;
  if (menu.value?.schedule.id === sched.id) {
    closeMenu();
    return;
  }
  const rect = button.getBoundingClientRect();
  menuOpener = button;
  menu.value = {
    schedule: sched,
    top: rect.bottom + 4,
    right: Math.max(8, window.innerWidth - rect.right),
  };
  await nextTick();
  menuEl.value?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
}

function closeMenu(restoreFocus = true) {
  menu.value = null;
  if (restoreFocus) menuOpener?.focus();
  menuOpener = null;
}

function chooseCancel() {
  const sched = menu.value?.schedule;
  closeMenu(false);
  if (sched) emit("cancel", sched);
}

function chooseResident() {
  const sched = menu.value?.schedule;
  closeMenu(false);
  if (sched) emit("open-resident", sched.resident_id);
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    closeMenu();
    return;
  }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const items = Array.from(
    menuEl.value?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [],
  );
  if (items.length === 0) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = event.key === "ArrowDown" ? at + 1 : at - 1;
  items[(next + items.length) % items.length]?.focus();
}

watch(menu, (open) => {
  if (open) {
    window.addEventListener("resize", closeMenuOnLayout);
    window.addEventListener("scroll", closeMenuOnLayout, true);
  } else {
    window.removeEventListener("resize", closeMenuOnLayout);
    window.removeEventListener("scroll", closeMenuOnLayout, true);
  }
});
function closeMenuOnLayout() {
  closeMenu(false);
}
onBeforeUnmount(() => {
  window.removeEventListener("resize", closeMenuOnLayout);
  window.removeEventListener("scroll", closeMenuOnLayout, true);
});

const activeShift = ref<ShiftFilter>("all");
const search = ref("");

const filteredSchedules = computed(() => {
  const q = search.value.trim().toLowerCase();
  return props.schedules.filter((s) => {
    if (activeShift.value !== "all" && shiftOf(s.scheduled_at) !== activeShift.value)
      return false;
    if (!q) return true;
    const residentName = s.resident?.name?.toLowerCase() ?? "";
    const medicationName = s.medication?.name?.toLowerCase() ?? "";
    return residentName.includes(q) || medicationName.includes(q);
  });
});

const shiftTabs: { id: ShiftFilter; labelKey: string }[] = [
  { id: "all", labelKey: "medications.shift.all" },
  ...(["manha", "tarde", "noite"] as Shift[]).map((id) => ({
    id,
    labelKey: SHIFT_LABEL_KEYS[id],
  })),
];

// Só a CLASSE CSS é dado; o texto vem do catálogo pela chave do status.
const STATUS_BADGE_CLASS: Record<string, string> = {
  late: "bg-secondary-container/20 text-secondary",
  administered: "bg-primary-container/20 text-primary",
  cancelled: "bg-surface-container-high text-on-surface-variant",
  pending: "bg-surface-container-high text-on-surface-variant",
};

const statusBadge = (status: string): { key: string; cls: string } => ({
  key: `medications.scheduleStatus.${status}`,
  cls: STATUS_BADGE_CLASS[status] ?? STATUS_BADGE_CLASS.pending!,
});

const statusBadgeText = (status: string): string =>
  t(statusBadge(status).key);

const timeClass = (status: string): string => {
  switch (status) {
    case "late":
      return "text-secondary font-bold";
    case "administered":
      return "text-on-surface-variant";
    default:
      return "text-on-surface";
  }
};

// O switch manual cobria 4 das 16 vias e chamava o resto de "Outra" — o mapa de
// `constants.ts` cobre a lista inteira da API e devolve a chave.
const routeLabel = (route?: string | null): string =>
  enumLabel(getAdministrationRouteLabelKey(route));

const initials = (name?: string | null): string =>
  (name ?? "?")
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- Header: título + toggle de turno -->
    <div
      class="p-4 sm:p-6 border-b border-surface-variant bg-surface-container-lowest flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
    >
      <h3 class="headline-md text-on-surface m-0" data-test="schedule-title">
        {{ t('medications.card.scheduleListTitle') }}
      </h3>
      <div
        class="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-0.5 scrollbar-hide"
      >
        <button
          v-for="tab in shiftTabs"
          :key="tab.id"
          type="button"
          class="px-3 py-1.5 rounded-full label-sm transition-colors border border-surface-variant whitespace-nowrap shrink-0"
          :class="
            activeShift === tab.id
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-variant'
          "
          :data-test="`shift-${tab.id}`"
          @click="activeShift = tab.id"
        >
          {{ t(tab.labelKey) }}
        </button>
      </div>
    </div>

    <!-- Busca -->
    <div class="px-4 sm:px-6 py-3 border-b border-surface-variant bg-surface-container-lowest">
      <div class="relative w-full">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]"
          >search</span
        >
        <input
          v-model="search"
          type="text"
:placeholder="t('medications.card.searchPlaceholder')"
          class="pl-10 pr-4 py-2 rounded-full border border-surface-variant bg-surface-container-low body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all w-full max-w-full min-w-0"
          data-test="agenda-search"
        />
      </div>
    </div>

    <!-- Lista (Mobile) — vertical cards -->
    <ul
      v-if="filteredSchedules.length > 0"
      class="lg:hidden divide-y divide-outline-variant/20 flex-1"
      data-test="schedule-list-mobile"
    >
      <li
        v-for="sched in filteredSchedules"
        :key="sched.id"
        class="p-4 sm:p-5 flex flex-col gap-3 hover:bg-surface-container-low/40 transition-colors"
        :class="{
          'bg-secondary/5 border-l-4 border-l-secondary': sched.status === 'late',
          'border-l-4 border-l-primary/60': sched.status === 'pending',
          'opacity-75 border-l-4 border-l-primary': sched.status === 'administered',
          'border-l-4 border-l-outline-variant': sched.status === 'cancelled',
        }"
        data-test="schedule-item-mobile"
      >
        <!-- Top row: hora + status badge -->
        <div class="flex items-center justify-between">
          <span
            class="text-xs font-bold w-10"
            :class="timeClass(sched.status)"
            >{{ timeLabel(sched.scheduled_at) }}</span
          >
          <span
            v-if="statusBadge(sched.status)"
            class="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
            :class="statusBadge(sched.status)!.cls"
          >
            <span
              v-if="sched.status === 'late'"
              class="material-symbols-outlined text-[13px]"
              >error</span
            >
            <span
              v-else-if="sched.status === 'administered'"
              class="material-symbols-outlined text-[13px]"
              >done_all</span
            >
{{ statusBadgeText(sched.status) }}
          </span>
        </div>

        <!-- Resident avatar + name + medication -->
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center label-md shrink-0"
            :class="{ 'grayscale': sched.status === 'administered' }"
          >
            {{ initials(sched.resident?.name) }}
          </div>
          <div class="min-w-0 flex-1">
            <p
              class="text-sm font-bold text-on-surface truncate"
            >
{{
                  sched.resident?.name ??
                  t('medications.card.residentFallback', { id: sched.resident_id })
                }}
            </p>
            <p class="text-[11px] text-on-surface-variant truncate">
              <template v-if="sched.medication">{{ sched.medication.name }}</template>
<template v-else>{{
                  t('medications.card.medicationFallback', {
                    id: sched.medication_id,
                  })
                }}</template>
              <span
                v-if="sched.prescription && (sched.prescription as any)?.dosage"
                class="font-medium text-primary ml-1"
                >{{ (sched.prescription as any).dosage }}</span
              >
              <span
                v-if="sched.prescription && (sched.prescription as any)?.route"
                >• {{ routeLabel((sched.prescription as any).route) }}</span
              >
            </p>
          </div>
        </div>

        <!-- Full-width admin button -->
        <div class="flex gap-2">
          <button
            v-if="canConfirm && (sched.status === 'pending' || sched.status === 'late')"
            type="button"
            class="flex-1 h-10 px-3 rounded-lg bg-primary text-on-primary label-sm flex items-center justify-center gap-1 transition-colors disabled:bg-surface-container-high disabled:text-on-surface-variant/50 disabled:cursor-not-allowed"
            :data-test="`btn-confirm-schedule-${sched.id}`"
            :disabled="pendingIds?.includes(sched.id) || tooEarly(sched)"
:title="t('medications.card.checkTitle')"
            @click="emit('confirm', sched)"
          >
            <span class="material-symbols-outlined text-[18px]">check_circle</span>
            {{ t('medications.card.check') }}
          </button>
          <button
            type="button"
            class="w-10 h-10 rounded-lg text-on-surface-variant hover:bg-surface-container flex items-center justify-center transition-colors"
            :title="t('medications.card.moreOptions')"
            :aria-label="t('medications.card.moreOptions')"
            aria-haspopup="menu"
            :aria-expanded="menu?.schedule.id === sched.id"
            :data-test="`btn-more-${sched.id}`"
            @click="openMenu(sched, $event)"
          >
            <span class="material-symbols-outlined text-[18px]">more_vert</span>
          </button>
        </div>
      </li>
    </ul>
    <div
      v-else
      class="lg:hidden px-4 sm:px-6 py-8 body-md text-on-surface-variant text-center flex-1"
      data-test="schedules-empty"
    >
            {{ t('medications.card.emptyShift') }}
    </div>

    <!-- Tabela (Desktop) -->
    <div class="hidden lg:block overflow-x-auto flex-1">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-surface-variant bg-surface-container-low/50">
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">{{
              t("medications.table.time")
            }}</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">{{
              t("medications.table.resident")
            }}</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">{{
              t("medications.table.medication")
            }}</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">{{
              t("medications.table.status")
            }}</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold text-right">{{
              t("medications.table.actions")
            }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-surface-variant">
          <tr
            v-for="sched in filteredSchedules"
            :key="sched.id"
            class="hover:bg-surface-container-low/30 transition-colors group"
            :class="{ 'bg-secondary/5': sched.status === 'late' }"
            data-test="schedule-item"
          >
            <td
              class="px-6 py-5 body-md"
              :class="timeClass(sched.status)"
            >
              {{ timeLabel(sched.scheduled_at) }}
            </td>
            <td class="px-6 py-5">
              <div class="flex items-center gap-3">
                <div
                  class="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center label-md shrink-0"
                >
                  {{ initials(sched.resident?.name) }}
                </div>
                <RouterLink
                  v-if="sched.resident"
                  :to="{ name: 'resident-detail', params: { id: sched.resident_id } }"
                  class="body-md text-on-surface font-semibold group-hover:text-primary transition-colors"
                >
                  {{ sched.resident.name }}
                </RouterLink>
                <span v-else class="body-md text-on-surface font-semibold">
                  {{ t('medications.card.residentFallback', { id: sched.resident_id }) }}
                </span>
              </div>
            </td>
            <td class="px-6 py-5">
              <div class="body-md text-on-surface">
                <span v-if="sched.medication">{{ sched.medication.name }}</span>
<span v-else>{{
                  t('medications.card.medicationFallback', {
                    id: sched.medication_id,
                  })
                }}</span>
                <span
                  v-if="sched.prescription && (sched.prescription as any)?.dosage"
                  class="text-on-surface-variant text-sm ml-1"
                >
                  {{ (sched.prescription as any).dosage }}
                </span>
              </div>
              <div
                v-if="sched.prescription && (sched.prescription as any)?.route"
                class="body-sm text-on-surface-variant"
              >
                {{ routeLabel((sched.prescription as any).route) }}
              </div>
            </td>
            <td class="px-6 py-5">
              <span
                v-if="statusBadge(sched.status)"
                class="inline-flex items-center px-3 py-1 rounded-full label-md gap-1.5 text-xs"
                :class="statusBadge(sched.status)!.cls"
              >
                <span
                  v-if="sched.status === 'late'"
                  class="material-symbols-outlined text-[16px]"
                  >error</span
                >
                <span
                  v-else-if="sched.status === 'administered'"
                  class="material-symbols-outlined text-[16px]"
                  >done_all</span
                >
{{ statusBadgeText(sched.status) }}
              </span>
            </td>
            <td class="px-6 py-5 text-right">
              <div
                class="flex justify-end gap-1"
              >
                <button
                  v-if="canConfirm && (sched.status === 'pending' || sched.status === 'late')"
                  type="button"
                  class="p-2 rounded-full text-primary hover:bg-primary-container/10 transition-colors disabled:text-on-surface-variant/40 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                  :data-test="`btn-confirm-schedule-${sched.id}`"
                  :disabled="pendingIds?.includes(sched.id) || tooEarly(sched)"
:title="t('medications.card.confirmTitle')"
                  @click="emit('confirm', sched)"
                >
                  <span class="material-symbols-outlined text-[20px]">check_circle</span>
                </button>
                <button
                  type="button"
                  class="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors"
                  :title="t('medications.card.moreOptions')"
                  :aria-label="t('medications.card.moreOptions')"
                  aria-haspopup="menu"
                  :aria-expanded="menu?.schedule.id === sched.id"
                  :data-test="`btn-more-${sched.id}`"
                  @click="openMenu(sched, $event)"
                >
                  <span class="material-symbols-outlined text-[20px]">more_vert</span>
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="filteredSchedules.length === 0">
            <td
              colspan="5"
              class="px-6 py-8 body-md text-on-surface-variant text-center"
              data-test="schedules-empty"
            >
            {{ t('medications.card.emptyShift') }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- Menu de ações da dose -->
    <Teleport to="body">
      <template v-if="menu">
        <div class="fixed inset-0 z-40" data-test="schedule-menu-backdrop" @click="closeMenu()" />
        <div
          ref="menuEl"
          role="menu"
          :aria-label="t('medications.card.moreOptions')"
          class="fixed z-50 min-w-48 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/40 shadow-[var(--shadow-soft-lg)]"
          :style="{ top: `${menu.top}px`, right: `${menu.right}px` }"
          data-test="schedule-menu"
          @keydown="onMenuKeydown"
        >
          <button
            type="button"
            role="menuitem"
            class="w-full px-4 py-2.5 text-left body-md text-on-surface hover:bg-surface-container flex items-center gap-2"
            data-test="menu-view-resident"
            @click="chooseResident"
          >
            <span class="material-symbols-outlined text-[18px]">person</span>
            {{ t('medications.card.viewResident') }}
          </button>
          <button
            v-if="canCancel(menu.schedule)"
            type="button"
            role="menuitem"
            class="w-full px-4 py-2.5 text-left body-md text-error hover:bg-error-container/30 flex items-center gap-2"
            data-test="menu-cancel-dose"
            @click="chooseCancel"
          >
            <span class="material-symbols-outlined text-[18px]">cancel</span>
            {{ t('medications.card.cancelDose') }}
          </button>
        </div>
      </template>
    </Teleport>
  </div>
</template>

<style scoped>
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
</style>
