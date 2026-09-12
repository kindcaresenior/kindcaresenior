<script setup lang="ts">
import { computed, onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { useMedicationsModuleStore } from "../store";
import { usePermission } from "@/shared/composables/usePermission";
import MedicationStatsCards from "./components/MedicationStatsCards.vue";
import MedicationScheduleCard from "./components/MedicationScheduleCard.vue";
import type { MedicationSchedule } from "../api";

const store = useMedicationsModuleStore();
const router = useRouter();
const { hasRole } = usePermission();
const {
  schedules,
  medications,
  stockAlerts,
  selectedDate,
  filterStatus,
  loading,
  error,
} = storeToRefs(store);

const canManage = computed(() => hasRole(["admin", "nurse"]));
const canConfirm = computed(() => hasRole(["admin", "nurse", "caregiver"]));

const todayStr = computed(() => new Date().toISOString().slice(0, 10));
const isToday = computed(() => selectedDate.value === todayStr.value);

const shiftDate = (delta: number) => {
  const d = new Date(`${selectedDate.value}T12:00:00`);
  d.setDate(d.getDate() + delta);
  store.loadDaySchedules(d.toISOString().slice(0, 10));
};

const statusFilterOptions = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendentes" },
  { value: "administered", label: "Administradas" },
];

const changeStatusFilter = (value: string) => {
  store.setFilterStatus(value);
};

const handleConfirm = async (schedule: MedicationSchedule) => {
  try {
    await store.confirmSchedule(schedule.id);
  } catch {
    // erro já exposto via store.error
  }
};

const lowStockAlerts = computed(() => {
  const ids = new Set<number>();
  for (const a of stockAlerts.value) {
    if (a.status === "active") ids.add(a.medication_id);
  }
  for (const m of medications.value) {
    if (m.stock_quantity <= m.minimum_stock_threshold) ids.add(m.id);
  }
  return medications.value.filter((m) => ids.has(m.id));
});

const nextHourPending = computed(() => {
  const now = new Date();
  return schedules.value.filter((s) => {
    if (s.status !== "pending") return false;
    const d = new Date(s.scheduled_at);
    return d > now && d.getTime() - now.getTime() <= 60 * 60 * 1000;
  }).length;
});

// Painel "Próximas Horas": sem pico nem estoque baixo → estado "Tudo em dia".
const hasNextHourPeak = computed(() => nextHourPending.value > 0);
const hasLowStock = computed(() => lowStockAlerts.value.length > 0);
const hasAlerts = computed(() => hasNextHourPeak.value || hasLowStock.value);

onMounted(() => {
  store.loadDaySchedules();
  store.loadStockAndCatalog();
  store.loadStockAlerts();
});

const createMedicationNavigation = () => {
  router.push({ name: "medication-new" });
};

const newScheduleNavigation = () => {
  router.push({ name: "medication-schedule-new" });
};
</script>

<template>
  <div
    class="medications-view max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12"
  >
    <!-- Cabeçalho -->
    <header class="mb-8">
      <div>
        <h1
          class="headline-lg text-on-background m-0"
          data-test="page-title"
        >
          Gestão de Medicamentos
        </h1>
        <p class="body-md text-on-surface-variant mt-1">
          Gestão de agendamento e medicamentos
        </p>
      </div>
      <!-- Quick Action Buttons: stacked on mobile, row on desktop -->
      <div
        class="flex flex-col sm:flex-row gap-2 mt-4 w-full sm:w-auto"
      >
        <button
          v-if="canManage"
          type="button"
          class="w-full sm:w-auto border-2 border-primary text-primary label-md px-6 py-2 rounded-lg hover:bg-primary-container/10 transition-all h-12 flex items-center justify-center gap-2"
          data-test="btn-create-medication"
          @click="createMedicationNavigation"
        >
          <span class="material-symbols-outlined text-lg">add</span>
          Cadastrar Medicamento
        </button>
        <button
          v-if="canManage"
          type="button"
          class="w-full sm:w-auto bg-primary text-on-primary label-md px-6 py-2 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container hover:shadow-[0_6px_16px_rgba(13,148,136,0.2)] transition-all h-12 flex items-center justify-center gap-2"
          data-test="btn-new-schedule"
          @click="newScheduleNavigation"
        >
          <span class="material-symbols-outlined text-lg">add</span>
          Novo Agendamento
        </button>
      </div>
    </header>

    <!-- Controles: data + filtro de status -->
    <div
      class="flex flex-col md:flex-row md:items-end gap-3 mb-8"
    >
      <!-- Date navigation -->
      <div
        class="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto"
      >
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            class="btn-secondary !min-h-0 text-sm w-10 h-10 sm:w-auto sm:h-9 !p-0 sm:!py-2 sm:!px-3"
            data-test="btn-day-prev"
            aria-label="Dia anterior"
            @click="shiftDate(-1)"
          >
            <span
              class="material-symbols-outlined text-[18px]"
              >chevron_left</span
            >
            <span class="hidden sm:inline ml-1">Anterior</span>
          </button>
          <input
            type="date"
            class="field !min-w-0 !w-full sm:!w-auto max-w-[160px] text-center"
            :value="selectedDate"
            data-test="date-input"
            @change="store.loadDaySchedules(($event.target as HTMLInputElement).value)"
          />
          <button
            type="button"
            class="btn-secondary !min-h-0 text-sm w-10 h-10 sm:w-auto sm:h-9 !p-0 sm:!py-2 sm:!px-3"
            data-test="btn-day-next"
            aria-label="Próximo dia"
            @click="shiftDate(1)"
          >
            <span class="hidden sm:inline mr-1">Próximo</span>
            <span
              class="material-symbols-outlined text-[18px]"
              >chevron_right</span
            >
          </button>
        </div>
        <button
          v-if="!isToday"
          type="button"
          class="btn-primary !min-h-0 !py-2 !px-4 text-sm w-full sm:w-auto mt-2 sm:mt-0"
          data-test="btn-today"
          @click="store.loadDaySchedules(todayStr)"
        >
          Hoje
        </button>
      </div>

      <!-- Status filter: own line on mobile -->
      <div class="w-full sm:w-auto mt-3 sm:mt-0">
        <span class="label-md text-on-surface-variant block sm:inline sm:ml-0">Status:</span>
        <div class="flex flex-wrap gap-2 mt-2 sm:mt-0">
          <button
            v-for="opt in statusFilterOptions"
            :key="opt.value"
            type="button"
            class="px-3 py-1 rounded-full label-md transition-colors min-w-0"
            :class="
              filterStatus === opt.value
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-variant'
            "
            :data-test="`filter-status-${opt.value}`"
            @click="changeStatusFilter(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

  <!-- Métricas -->
  <MedicationStatsCards
    class="mb-10"
    :pending="store.pendingSchedules.length"
    :administered="store.administeredSchedules.length"
    :late="store.lateSchedules.length"
  />

  <!-- Erro -->
  <div
    v-if="error"
    class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
    role="alert"
    data-test="medications-error"
  >
    {{ error }}
  </div>

  <!-- Grid Principal -->
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <!-- Tabela de Agendamentos -->
    <div
      class="lg:col-span-2 bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] overflow-hidden flex flex-col h-full border border-surface-variant"
    >
      <div v-if="loading" class="space-y-3 p-4 sm:p-6" data-test="schedules-loading">
        <div
          v-for="i in 4"
          :key="i"
          class="h-16 bg-surface-container-high rounded-lg animate-pulse"
        />
      </div>
      <MedicationScheduleCard
        v-else
        :schedules="schedules"
        :can-confirm="canConfirm"
        @confirm="handleConfirm"
      />
    </div>

    <!-- Painel Lateral -->
    <div class="lg:col-span-1 space-y-6">
      <!-- Próximas Horas -->
      <div
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] p-3.5 sm:p-4 border border-surface-variant"
      >
        <h4
          class="headline-md text-on-surface mb-4 flex items-center gap-2"
        >
          <span class="material-symbols-outlined text-primary">schedule</span>
          Próximas Horas
        </h4>
        <div v-if="hasAlerts" class="space-y-4" data-test="next-hours-alerts">
          <!-- Pico de administrações -->
          <div
            v-if="hasNextHourPeak"
            class="flex gap-4 items-start p-2 rounded-lg hover:bg-surface-container-low transition-colors"
          >
            <div
              class="w-10 h-10 rounded-full bg-primary-container/10 flex-shrink-0 flex items-center justify-center text-primary font-bold"
            >
              <span class="material-symbols-outlined">schedule</span>
            </div>
            <div class="min-w-0">
              <p class="label-md text-on-surface">Pico de Administrações</p>
              <p class="body-sm text-on-surface-variant">
                <span data-test="next-hour-count">{{ nextHourPending }}</span>
                {{ nextHourPending === 1 ? "dose pendente" : "doses pendentes" }} na
                próxima hora.
              </p>
            </div>
          </div>

          <!-- Baixo estoque -->
          <div
            v-if="hasLowStock"
            class="flex gap-4 items-start p-2 rounded-lg hover:bg-surface-container-low transition-colors"
            data-test="low-stock-alert-item"
          >
            <div
              class="w-10 h-10 rounded-full bg-tertiary-container/10 flex-shrink-0 flex items-center justify-center text-tertiary-container"
            >
              <span class="material-symbols-outlined">inventory_2</span>
            </div>
            <div class="min-w-0">
              <p class="label-md text-on-surface">Baixo Estoque</p>
              <p class="body-sm text-on-surface-variant">
                <span data-test="low-stock-count">{{ lowStockAlerts.length }}</span>
                {{ lowStockAlerts.length === 1 ? "medicamento" : "medicamentos" }}
                abaixo do estoque mínimo.
              </p>
            </div>
          </div>
        </div>

        <!-- Tudo em dia (sem alertas) -->
        <div
          v-else
          class="flex flex-col items-center justify-center text-center py-8"
          data-test="tudo-em-dia"
        >
          <div
            class="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-4"
          >
            <span
              class="material-symbols-outlined text-primary text-5xl fill-icon"
              >task_alt</span
            >
          </div>
          <h4 class="label-md text-on-surface font-bold text-lg mb-1">
            Tudo em dia
          </h4>
          <p class="body-sm text-on-surface-variant max-w-[250px]">
            Não há alertas ou picos de administração previstos para as próximas
            horas.
          </p>
        </div>
        <button
          type="button"
          class="w-full mt-6 py-2 rounded-lg border border-outline-variant text-primary label-md hover:bg-surface-variant/50 transition-colors"
        >
          Ver Agendamentos
        </button>
      </div>

      <!-- Card decorativo -->
      <div
        class="bg-primary/5 rounded-xl p-4 md:p-6 border border-primary/10 relative overflow-hidden min-h-[120px] md:h-48 flex items-end"
      >
        <div class="relative z-10 w-full">
          <h5 class="headline-md text-primary mb-1">Controle Preciso</h5>
          <p class="body-sm text-on-surface-variant w-full sm:w-2/3">
            Acompanhe a evolução clínica através da adesão medicamentosa.
          </p>
        </div>
        <span
          class="material-symbols-outlined text-[50px] md:text-[120px] text-primary/10 absolute right-0 bottom-0"
          >vital_signs</span
        >
      </div>
    </div>
  </div>
</div>
</template>
