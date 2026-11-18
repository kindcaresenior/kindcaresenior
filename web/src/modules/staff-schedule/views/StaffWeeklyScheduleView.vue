<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { listEmployees, useEmployeeStore } from "@/modules/funcionarios";
import { employeeInitials } from "@/modules/funcionarios/domain";
import type { Employee } from "@/modules/funcionarios";
import { useLocale, useTranslator } from "@/i18n";
import { roleLabelKey, usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import CopyDayModal from "../components/CopyDayModal.vue";
import CopyScheduleModal from "../components/CopyScheduleModal.vue";
import ScheduleCycleBar from "../components/ScheduleCycleBar.vue";
import StaffActionsToolbar from "../components/StaffActionsToolbar.vue";
import StaffHeaderInfo from "../components/StaffHeaderInfo.vue";
import WeeklyScheduleMatrix from "../components/WeeklyScheduleMatrix.vue";
import { DAY_KEYS } from "../constants";
import { isDayActive, blocksOf } from "../domain";
import { scheduleErrorMessage } from "../errors";
import { useStaffScheduleStore } from "../store";
import type { BlockType, CopyTarget, CycleWeeks, DayTarget, EditableBlock } from "../types";

const route = useRoute();
const router = useRouter();
const { t } = useLocale();
const translator = useTranslator();
const { push } = useToast();
const { isAdmin } = usePermission();

const employees = useEmployeeStore();
const schedule = useStaffScheduleStore();

// A rota usa o id do FUNCIONÁRIO; a API de escala usa o id do USUÁRIO
// (`employee.user_id`), que só existe para quem tem acesso ao sistema.
const employeeId = computed(() => Number(route.params.id));
const employee = ref<Employee | null>(null);
// Começa em `true` para o primeiro quadro já ser o esqueleto, não uma tela vazia.
const loading = ref(true);
const loadError = ref<string | null>(null);

const hasUser = computed(() => employee.value?.user_id != null);

const selectedWeek = ref(0);
const selectedDay = ref(1);

const dayLabel = computed(() => t(`staff.schedule.days.${DAY_KEYS[selectedDay.value]}.full`));
const weekBlocks = computed(() => schedule.blocks.filter((b) => b.week_index === selectedWeek.value));
const weekTotals = computed(() => schedule.totals.weeks[selectedWeek.value] ?? schedule.totals.weeks[0]);

// Validação local + erros do servidor, já em texto traduzido, por faixa.
const blockErrors = computed(() => {
  const result: Record<string, string[]> = {};

  for (const [key, codes] of Object.entries(schedule.visibleCodes)) {
    result[key] = codes.map((code) => t(`staff.schedule.errors.${code}`));
  }
  for (const [key, messages] of Object.entries(schedule.serverErrors)) {
    result[key] = [...new Set([...(result[key] ?? []), ...messages])];
  }

  return result;
});

// ---- Carga ----------------------------------------------------------------

async function load() {
  loading.value = true;
  loadError.value = null;
  copyEmployees.value = [];
  schedule.reset();

  try {
    employee.value = await employees.fetchOne(employeeId.value);

    if (employee.value.user_id != null) {
      const ok = await schedule.load(employee.value.user_id);
      if (!ok) loadError.value = schedule.loadError;
    }
  } catch (error: unknown) {
    employee.value = null;
    loadError.value = scheduleErrorMessage(translator, error, "staff.schedule.messages.loadError");
  } finally {
    loading.value = false;
  }

  selectedWeek.value = 0;
  const firstActive = [1, 2, 3, 4, 5, 6, 0].find((day) => isDayActive(blocksOf(schedule.blocks, 0, day)));
  selectedDay.value = firstActive ?? 1;
}

onMounted(load);
watch(() => route.params.id, load);

// Voltar para 1 semana some com a aba da Semana B.
watch(
  () => schedule.cycleWeeks,
  (weeks) => {
    if (selectedWeek.value >= weeks) selectedWeek.value = 0;
  },
);

// ---- Edição ---------------------------------------------------------------

function onAddBlock(day: number, type: BlockType) {
  selectedDay.value = day;
  schedule.addBlock(selectedWeek.value, day, type);
}

function onUpdateBlock(key: string, patch: Partial<EditableBlock>) {
  schedule.updateBlock(key, patch);
}

const confirmShrink = ref(false);

function onSetCycle(weeks: CycleWeeks) {
  if (weeks === 1 && schedule.hasWeekB) {
    confirmShrink.value = true;
    return;
  }
  schedule.setCycleWeeks(weeks);
}

function applyShrink() {
  schedule.setCycleWeeks(1);
  selectedWeek.value = 0;
  confirmShrink.value = false;
}

// ---- Salvar ---------------------------------------------------------------

async function onSave() {
  const ok = await schedule.save();

  if (ok) push(t("staff.schedule.messages.saved"), "success");
  else push(schedule.saveError ?? t("staff.schedule.messages.saveError"), "error");
}

// ---- Copiar dia (dentro da mesma pessoa, antes de salvar) --------------------

const copyDayOpen = ref(false);

function onCopyDay(targets: DayTarget[]) {
  schedule.copyDay({ week: selectedWeek.value, day: selectedDay.value }, targets);
  copyDayOpen.value = false;
  push(t("staff.schedule.messages.dayCopied"), "success");
}

// ---- Replicar para outro profissional ---------------------------------------

const copyScheduleOpen = ref(false);
const loadingTargets = ref(false);
const copying = ref(false);
const copyError = ref<string | null>(null);

// Destinatários = funcionários ativos com usuário no sistema. A lista de
// funcionários é a fonte porque `admin` e `nurse` (que também podem replicar
// escalas) a enxergam; a de usuários é só do admin.
const copyEmployees = ref<Employee[]>([]);

const copyTargets = computed<CopyTarget[]>(() =>
  copyEmployees.value
    .filter((e) => e.user_id != null && e.user_id !== employee.value?.user_id && e.status === "active")
    .map((e) => ({
      id: e.user_id as number,
      name: e.name,
      role: e.position?.name ?? (e.access?.role ? t(roleLabelKey(e.access.role)) : ""),
    })),
);

// A API pagina de 20 em 20: busca a primeira página e, em paralelo, as demais.
async function loadCopyEmployees() {
  const first = await listEmployees(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.last_page - 1) }, (_, index) => listEmployees(index + 2)),
  );

  copyEmployees.value = [first, ...rest].flatMap((page) => page.data);
}

async function openCopySchedule() {
  copyError.value = null;
  copyScheduleOpen.value = true;

  if (copyEmployees.value.length > 0) return;

  loadingTargets.value = true;
  try {
    await loadCopyEmployees();
  } catch (error: unknown) {
    copyError.value = scheduleErrorMessage(translator, error, "staff.schedule.messages.copyTargetsError");
  } finally {
    loadingTargets.value = false;
  }
}

async function onCopySchedule(payload: { targetUserId: number; opposite: boolean }) {
  copying.value = true;
  copyError.value = null;

  try {
    await schedule.copyTo(payload.targetUserId, payload.opposite);
    copyScheduleOpen.value = false;
    push(t("staff.schedule.messages.copied"), "success");
  } catch (error: unknown) {
    copyError.value = scheduleErrorMessage(translator, error, "staff.schedule.messages.copyError");
  } finally {
    copying.value = false;
  }
}

// ---- Alterações não salvas ------------------------------------------------------

const leaveOpen = ref(false);
let resolveLeave: ((allow: boolean) => void) | null = null;

onBeforeRouteLeave(() => {
  if (!schedule.dirty) return true;

  return new Promise<boolean>((resolve) => {
    resolveLeave = resolve;
    leaveOpen.value = true;
  });
});

function answerLeave(allow: boolean) {
  leaveOpen.value = false;
  resolveLeave?.(allow);
  resolveLeave = null;
}

// Recarregar/fechar a aba também perderia as edições.
function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!schedule.dirty) return;
  event.preventDefault();
  event.returnValue = "";
}

window.addEventListener("beforeunload", warnBeforeUnload);
onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", warnBeforeUnload);
  schedule.reset();
});

// ---- Navegação ------------------------------------------------------------------

const goToEmployees = () => router.push({ name: "funcionarios-list" });
const goToEmployee = () => router.push({ name: "funcionarios-detail", params: { id: employeeId.value } });
</script>

<template>
  <section class="w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="staff-schedule">
    <nav class="flex items-center text-on-surface-variant body-sm" :aria-label="t('staff.schedule.breadcrumbAria')">
      <button v-if="isAdmin" class="hover:text-primary transition-colors font-medium" @click="goToEmployees">
        {{ t("employees.list.title") }}
      </button>
      <span v-else class="font-medium">{{ t("employees.list.title") }}</span>
      <span class="material-symbols-outlined mx-2 text-[16px] text-outline" aria-hidden="true">chevron_right</span>
      <button class="hover:text-primary transition-colors font-medium truncate" @click="goToEmployee">
        {{ employee?.name ?? t("staff.schedule.loading") }}
      </button>
      <span class="material-symbols-outlined mx-2 text-[16px] text-outline" aria-hidden="true">chevron_right</span>
      <span class="font-bold text-on-surface">{{ t("staff.schedule.title") }}</span>
    </nav>

    <!-- Carregando -->
    <div v-if="loading" aria-busy="true" class="space-y-6" data-test="loading">
      <div class="h-32 bg-surface-container-high rounded-xl animate-pulse" />
      <div class="h-20 bg-surface-container-high rounded-xl animate-pulse" />
      <div class="h-96 bg-surface-container-high rounded-xl animate-pulse" />
    </div>

    <!-- Erro de carga -->
    <div
      v-else-if="loadError"
      class="rounded-xl p-6 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="load-error"
    >
      <div class="flex items-start gap-3">
        <span class="material-symbols-outlined" aria-hidden="true">error</span>
        <div>
          <p>{{ loadError }}</p>
          <button class="mt-4 btn-secondary" data-test="retry" @click="load">
            {{ t("common.actions.retry") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Funcionário sem usuário no sistema: não há como escalar -->
    <div
      v-else-if="employee && !hasUser"
      class="rounded-xl p-6 bg-surface-container-lowest border border-outline-variant/40 body-md"
      role="status"
      data-test="no-user"
    >
      <div class="flex items-start gap-3">
        <span class="material-symbols-outlined text-amber-600" aria-hidden="true">info</span>
        <div>
          <h1 class="headline-sm text-on-surface font-semibold">{{ t("staff.schedule.noUser.title") }}</h1>
          <p class="mt-1 text-on-surface-variant">{{ t("staff.schedule.noUser.message") }}</p>
          <button class="mt-4 btn-secondary" @click="goToEmployee">
            {{ t("staff.schedule.noUser.back") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Escala -->
    <template v-else-if="employee">
      <header
        class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <StaffHeaderInfo
          :name="employee.name"
          :initials="employeeInitials(employee.name)"
          :photo-url="employee.photo_url"
          :position-name="employee.position?.name ?? null"
          :registry="employee.registry"
          :cycle-weeks="schedule.cycleWeeks"
          :totals="schedule.totals"
        />
        <StaffActionsToolbar
          :dirty="schedule.dirty"
          :saving="schedule.saving"
          :day-label="dayLabel"
          @save="onSave"
          @add-block="onAddBlock(selectedDay, 'work')"
          @copy-day="copyDayOpen = true"
          @copy-schedule="openCopySchedule"
        />
      </header>

      <p
        v-if="schedule.saveError"
        class="rounded-lg bg-error-container p-3 text-sm text-on-error-container"
        role="alert"
        data-test="save-error"
      >
        {{ schedule.saveError }}
      </p>

      <ScheduleCycleBar
        :cycle-weeks="schedule.cycleWeeks"
        :anchor-date="schedule.anchorDate"
        :anchor-error="schedule.anchorError"
        :selected-week="selectedWeek"
        :worked-by-week="schedule.totals.weeks.map((week) => week.worked)"
        :locked="schedule.saving"
        @set-cycle="onSetCycle"
        @set-anchor="schedule.setAnchorDate"
        @select-week="selectedWeek = $event"
      />

      <WeeklyScheduleMatrix
        :blocks="weekBlocks"
        :week="selectedWeek"
        :selected-day="selectedDay"
        :errors="blockErrors"
        :totals="weekTotals"
        :locked="schedule.saving"
        @select-day="selectedDay = $event"
        @toggle-day="(day) => schedule.toggleDay(selectedWeek, day)"
        @add-block="onAddBlock"
        @update-block="onUpdateBlock"
        @remove-block="schedule.removeBlock"
        @settle="schedule.settle"
      />
    </template>

    <CopyDayModal
      :open="copyDayOpen"
      :source-week="selectedWeek"
      :source-day="selectedDay"
      :cycle-weeks="schedule.cycleWeeks"
      @close="copyDayOpen = false"
      @confirm="onCopyDay"
    />

    <CopyScheduleModal
      :open="copyScheduleOpen"
      :targets="copyTargets"
      :loading="loadingTargets"
      :submitting="copying"
      :error="copyError"
      :cycle-weeks="schedule.cycleWeeks"
      @close="copyScheduleOpen = false"
      @confirm="onCopySchedule"
    />

    <AppConfirmDialog
      :open="confirmShrink"
      :title="t('staff.schedule.cycle.shrinkTitle')"
      :message="t('staff.schedule.cycle.shrinkMessage')"
      :confirm-text="t('staff.schedule.cycle.shrinkConfirm')"
      @confirm="applyShrink"
      @close="confirmShrink = false"
    />

    <AppConfirmDialog
      :open="leaveOpen"
      :title="t('staff.schedule.leave.title')"
      :message="t('staff.schedule.leave.message')"
      :confirm-text="t('staff.schedule.leave.confirm')"
      @confirm="answerLeave(true)"
      @close="answerLeave(false)"
    />
  </section>
</template>
