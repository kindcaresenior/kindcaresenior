<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { useMedicationsModuleStore } from "../store";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { extractApiError } from "@/shared/errors";
import { getFormLabel } from "../constants";
import {
  stockLevelOf,
  isControlled,
  isActiveMedication,
  timeLabel,
  peakShiftLabel,
  formatNamesList,
} from "../domain";
import type { MedicationSchedule } from "../api";
import { updateMedication } from "../api";
import StockEntryModal, { type StockEntryPayload } from "../components/StockEntryModal.vue";

const store = useMedicationsModuleStore();
const { hasRole } = usePermission();
const { push } = useToast();
const {
  schedules,
  medications,
  administeredSchedules,
  lateSchedules,
  loading,
  error,
} = storeToRefs(store);

const canManage = computed(() => hasRole(["admin", "nurse"]));

const showStockModal = ref(false);
const stockSubmitting = ref(false);

async function handleStockSubmit(payload: StockEntryPayload) {
  if (stockSubmitting.value) return;
  stockSubmitting.value = true;
  try {
    const target = medications.value.find((m) => m.id === payload.medication_id);
    if (!target) throw new Error("Medicamento não encontrado no catálogo.");
    await updateMedication(payload.medication_id, {
      stock_quantity: target.stock_quantity + payload.quantity,
      lot_number: payload.batch_number,
      expiration_date: payload.expiration_date || null,
    });
    await store.loadStockAndCatalog();
    push("Entrada de estoque registrada com sucesso.", "success");
    showStockModal.value = false;
  } catch (e) {
    push(extractApiError(e, "Não foi possível registrar a entrada de estoque."), "error");
  } finally {
    stockSubmitting.value = false;
  }
}

const activeMedications = computed(() =>
  medications.value.filter(isActiveMedication),
);

const pharmacyKpi = computed(() => {
  const list = activeMedications.value;
  return {
    total: list.length,
    regular: list.filter((m) => stockLevelOf(m) === "regular").length,
    low: list.filter((m) => stockLevelOf(m) === "low").length,
    out: list.filter((m) => stockLevelOf(m) === "out").length,
  };
});

const pendingSchedules = computed(
  () => schedules.value.filter((s) => s.status === "pending").length,
);

const criticalMedications = computed(() => {
  const out = activeMedications.value.filter((m) => stockLevelOf(m) === "out");
  const low = activeMedications.value.filter((m) => stockLevelOf(m) === "low");
  return { out, low };
});

const pharmacyAlert = computed(() => {
  const { out, low } = criticalMedications.value;
  if (out.length > 0) {
    return {
      level: "critical",
      badge: "Crítico",
      names: [...out, ...low].slice(0, 3).map((m) => m.name),
      hint:
        out.length > 1
          ? `${out.length} medicamentos zerados no estoque`
          : "Estoque zerado ou próximo da cota mínima",
    };
  }
  if (low.length > 0) {
    return {
      level: "attention",
      badge: "Atenção",
      names: low.slice(0, 3).map((m) => m.name),
      hint:
        low.length > 1
          ? `${low.length} medicamentos abaixo da cota mínima`
          : "Estoque abaixo da cota mínima",
    };
  }
  return null;
});

const nextPending = computed<MedicationSchedule | null>(() => {
  const nowMs = Date.now();
  const upcoming = schedules.value
    .filter((s) => s.status === "pending")
    .filter((s) => new Date(s.scheduled_at).getTime() >= nowMs);
  upcoming.sort(
    (a, b) =>
      new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
  );
  return upcoming[0] ?? null;
});

const nextPeakCount = computed(() => {
  if (!nextPending.value) return 0;
  const slotMs = new Date(nextPending.value.scheduled_at).getTime();
  return schedules.value.filter((s) => {
    if (s.status !== "pending") return false;
    return new Date(s.scheduled_at).getTime() === slotMs;
  }).length;
});

const recentChecks = computed<MedicationSchedule[]>(() =>
  schedules.value
    .filter((s) => s.status === "administered" || s.status === "late")
    .slice()
    .sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    )
    .slice(0, 6),
);

const conformity = computed(() => {
  const list = activeMedications.value;
  return {
    controlled: list.filter(isControlled).length,
    thermolabile: list.filter((m) => m.storage_conditions === "refrigerated")
      .length,
  };
});

function medicationLine(s: MedicationSchedule): string {
  const parts: string[] = [];
  if (s.medication?.name) parts.push(s.medication.name);
  if (s.medication?.dosage) parts.push(s.medication.dosage);
  const form = getFormLabel(s.medication?.form ?? null);
  if (form) parts.push(form);
  return parts.length > 0 ? parts.join(" ") : "Medicamento";
}

const residentCountLabel = computed(() =>
  nextPeakCount.value === 1
    ? "1 residente aguardando medicação"
    : `${nextPeakCount.value} residentes aguardando medicação`,
);

onMounted(() => {
  store.loadDaySchedules();
  store.loadStockAndCatalog();
});
</script>

<template>
  <div class="medications-hub max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12">
    <!-- Cabeçalho -->
    <div
      class="flex flex-col md:flex-row md:items-center md:justify-between gap-5 mb-8"
    >
      <div>
        <span
          class="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold"
          data-test="module-badge"
        >
          <span class="material-symbols-outlined text-sm">pill</span>
          Módulo Clínico &amp; Farmacêutico
        </span>
        <h1
          class="headline-lg text-on-background m-0 mt-2"
          data-test="page-title"
        >
          Medicamentos
        </h1>
        <p class="body-md text-on-surface-variant mt-1" data-test="page-subtitle">
          Central de controle de aprazamentos, rotinas de dispensação e estoque
          da instituição.
        </p>
      </div>
      <div
        v-if="canManage"
        class="flex flex-wrap items-center gap-3"
      >
        <button
          type="button"
          class="inline-flex items-center gap-2 border border-primary text-primary label-md px-4 py-2.5 rounded-lg hover:bg-primary/5 transition-all h-12"
          data-test="btn-stock-in"
          @click="showStockModal = true"
        >
          <span class="material-symbols-outlined text-lg">input</span>
          Entrada de Estoque
        </button>
        <RouterLink
          :to="{ name: 'medication-schedule-new' }"
          class="inline-flex items-center gap-2 bg-primary text-on-primary label-md px-4 py-2.5 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container hover:shadow-[0_6px_16px_rgba(13,148,136,0.2)] transition-all h-12"
          data-test="btn-new-schedule"
        >
          <span class="material-symbols-outlined text-lg">add_circle</span>
          Novo Agendamento
        </RouterLink>
      </div>
    </div>

    <!-- Erro -->
    <div
      v-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md mb-6"
      role="alert"
      data-test="hub-error"
    >
      {{ error }}
    </div>

    <!-- Os 2 Pilares -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Pilar 1: Agenda de Medicamentos -->
      <div
        class="bg-surface-container-lowest rounded-2xl p-6 border border-surface-variant shadow-sm transition-all relative overflow-hidden group flex flex-col justify-between"
        data-test="pillar-agenda"
      >
        <div
          class="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-10 -mt-10 pointer-events-none transition-transform group-hover:scale-110"
        />
        <div>
          <div class="flex items-center justify-between mb-4">
            <div
              class="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"
            >
              <span class="material-symbols-outlined text-2xl">schedule</span>
            </div>
            <span
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-tertiary/10 text-tertiary border border-tertiary/20"
              data-test="agenda-pending-badge"
            >
              <span class="material-symbols-outlined text-xs">alarm</span>
              {{ pendingSchedules }} Pendentes Hoje
            </span>
          </div>
          <h3
            class="headline-md text-on-surface m-0 flex items-center gap-2 group-hover:text-primary transition-colors"
          >
            Agenda de Medicamentos
            <span
              class="material-symbols-outlined text-base text-on-surface-variant/50 group-hover:translate-x-1 transition-transform"
            >
              arrow_forward
            </span>
          </h3>
          <p class="body-sm text-on-surface-variant mt-1 leading-relaxed">
            Grade horária do dia, aprazamentos por residente, checagem à beira
            do leito e administração de doses pelo plantão de enfermagem.
          </p>
          <div class="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-surface-variant/60">
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Realizados</span
              >
              <span
                class="text-base font-black text-primary mt-0.5 block"
                data-test="metric-realizados"
                >{{ administeredSchedules.length }} doses</span
              >
            </div>
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Pendentes</span
              >
              <span
                class="text-base font-black text-on-surface-variant mt-0.5 block"
                data-test="metric-pendentes"
                >{{ pendingSchedules }} doses</span
              >
            </div>
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Atrasados</span
              >
              <span
                class="text-base font-black text-secondary mt-0.5 block"
                data-test="metric-atrasados"
                >{{ lateSchedules.length }} alertas</span
              >
            </div>
          </div>
          <div
            v-if="nextPending"
            class="mt-4 p-3 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between"
            data-test="next-appointment"
          >
            <div class="flex items-center gap-3">
              <span
                class="text-xs font-black text-primary bg-surface-container-lowest px-2 py-1 rounded-lg shadow-sm"
                data-test="next-peak-time"
                >{{ timeLabel(nextPending.scheduled_at) }}</span
              >
              <div>
                <p class="text-xs font-bold text-on-surface" data-test="next-peak-label">
                  {{ peakShiftLabel(nextPending.scheduled_at) }}
                </p>
                <p class="text-[11px] text-on-surface-variant" data-test="next-peak-count">
                  {{ residentCountLabel }}
                </p>
              </div>
            </div>
            <span class="material-symbols-outlined text-primary text-sm"
              >notifications_active</span
            >
          </div>
          <div
            v-else-if="!loading"
            class="mt-4 p-3 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
            data-test="next-appointment-empty"
          >
            Sem aprazamentos pendentes para as próximas horas.
          </div>
        </div>
        <div class="mt-6 pt-2">
          <RouterLink
            :to="{ name: 'medications-schedule' }"
            class="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary label-md flex items-center justify-center gap-2 hover:bg-primary-container transition-colors shadow-sm h-12"
            data-test="btn-open-agenda"
          >
            Abrir Agenda de Medicamentos
            <span class="material-symbols-outlined text-sm">arrow_forward</span>
          </RouterLink>
        </div>
      </div>

      <!-- Pilar 2: Farmácia -->
      <div
        class="bg-surface-container-lowest rounded-2xl p-6 border border-surface-variant shadow-sm transition-all relative overflow-hidden group flex flex-col justify-between"
        data-test="pillar-pharmacy"
      >
        <div
          class="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-10 -mt-10 pointer-events-none transition-transform group-hover:scale-110"
        />
        <div>
          <div class="flex items-center justify-between mb-4">
            <div
              class="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"
            >
              <span class="material-symbols-outlined text-2xl">inventory_2</span>
            </div>
            <span
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20"
              data-test="pharmacy-active-badge"
            >
              <span class="material-symbols-outlined text-xs">check_circle</span>
              {{ pharmacyKpi.total }} Fármacos Ativos
            </span>
          </div>
          <h3
            class="headline-md text-on-surface m-0 flex items-center gap-2 group-hover:text-primary transition-colors"
          >
            Farmácia
            <span
              class="material-symbols-outlined text-base text-on-surface-variant/50 group-hover:translate-x-1 transition-transform"
            >
              arrow_forward
            </span>
          </h3>
          <p class="body-sm text-on-surface-variant mt-1 leading-relaxed">
            Inventário mestre de medicamentos, catálogo de dosagens e
            apresentações, controle de lotes, armários físicos, câmaras frias e
            conformidade Anvisa.
          </p>
          <div class="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-surface-variant/60">
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Estoque Regular</span
              >
              <span
                class="text-base font-black text-primary mt-0.5 block"
                data-test="metric-regular"
                >{{ pharmacyKpi.regular }} itens</span
              >
            </div>
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Reposição</span
              >
              <span
                class="text-base font-black text-tertiary mt-0.5 block"
                data-test="metric-reposicao"
                >{{ pharmacyKpi.low }} alertas</span
              >
            </div>
            <div class="bg-surface-container p-3 rounded-xl">
              <span class="text-[11px] font-semibold text-on-surface-variant block"
                >Zerados</span
              >
              <span
                class="text-base font-black text-secondary mt-0.5 block"
                data-test="metric-zerados"
                >{{ pharmacyKpi.out }} críticos</span
              >
            </div>
          </div>
          <div
            v-if="pharmacyAlert"
            class="mt-4 p-3 rounded-xl border flex items-center justify-between"
            :class="
              pharmacyAlert.level === 'critical'
                ? 'bg-error-container/30 border-error/30'
                : 'bg-tertiary/10 border-tertiary/20'
            "
            data-test="pharmacy-critical"
          >
            <div class="flex items-center gap-3">
              <span
                class="text-xs font-black px-2 py-1 rounded-lg bg-surface-container-lowest"
                :class="
                  pharmacyAlert.level === 'critical'
                    ? 'text-error'
                    : 'text-tertiary'
                "
                data-test="pharmacy-critical-title"
                >{{ pharmacyAlert.badge }}</span
              >
              <div>
                <p class="text-xs font-bold text-on-surface">
                  {{ formatNamesList(pharmacyAlert.names) }}
                </p>
                <p class="text-[11px] text-on-surface-variant">
                  {{ pharmacyAlert.hint }}
                </p>
              </div>
            </div>
            <span
              class="material-symbols-outlined text-sm"
              :class="pharmacyAlert.level === 'critical' ? 'text-error' : 'text-tertiary'"
              >warning</span
            >
          </div>
        </div>
        <div class="mt-6 pt-2">
          <RouterLink
            :to="{ name: 'medications-pharmacy' }"
            class="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary label-md flex items-center justify-center gap-2 hover:bg-primary-container transition-colors shadow-sm h-12"
            data-test="btn-open-pharmacy"
          >
            Abrir Farmácia
            <span class="material-symbols-outlined text-sm">arrow_forward</span>
          </RouterLink>
        </div>
      </div>
    </div>

    <!-- Linha do Tempo + Conformidade -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
      <div
        class="lg:col-span-2 bg-surface-container-lowest rounded-2xl p-6 border border-surface-variant shadow-sm"
        data-test="timeline"
      >
        <div class="flex items-center justify-between mb-5">
          <div class="flex items-center gap-2.5">
            <div
              class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"
            >
              <span class="material-symbols-outlined text-lg">history</span>
            </div>
            <div>
              <h4 class="label-md text-on-surface font-bold">
                Registro em Tempo Real
              </h4>
              <p class="text-[11px] text-on-surface-variant">
                Últimas checagens e movimentações na casa
              </p>
            </div>
          </div>
          <RouterLink
            :to="{ name: 'medications-schedule' }"
            class="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            data-test="timeline-link"
          >
            Ver agenda completa
            <span class="material-symbols-outlined text-xs">chevron_right</span>
          </RouterLink>
        </div>
        <div v-if="loading" class="space-y-3" data-test="hub-loading">
          <div
            v-for="i in 3"
            :key="i"
            class="h-16 bg-surface-container-high rounded-lg animate-pulse"
          />
        </div>
        <div v-else-if="recentChecks.length === 0" class="space-y-3">
          <div
            class="p-6 rounded-xl flex flex-col items-center justify-center text-center text-on-surface-variant"
            data-test="timeline-empty"
          >
            <span
              class="material-symbols-outlined text-4xl text-on-surface-variant/50 mb-2"
              >inbox</span
            >
            Nenhuma checagem registrada hoje ainda.
          </div>
        </div>
        <div v-else class="space-y-3">
          <div
            v-for="(item, index) in recentChecks"
            :key="item.id"
            class="flex items-center justify-between p-3.5 rounded-xl bg-surface-container/70 border border-surface-variant/60 hover:bg-surface-container transition-colors"
            :data-test="`timeline-item-${index}`"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span
                class="text-xs font-black text-on-surface-variant bg-surface-container-lowest px-2.5 py-1 rounded-lg border border-surface-variant/80 shrink-0"
                >{{ timeLabel(item.scheduled_at) }}</span
              >
              <div class="min-w-0">
                <p class="text-xs font-bold text-on-surface truncate">
                  {{ item.resident?.name ?? "Residente" }}
                  <template v-if="item.resident?.room">
                    <span class="font-normal text-on-surface-variant"
                      >• Quarto {{ item.resident.room }}</span
                    >
                  </template>
                </p>
                <p class="text-[11px] text-on-surface-variant truncate">
                  {{ medicationLine(item) }}
                  <template v-if="item.status === 'administered'">
                    —
                    <span class="text-primary font-semibold"
                      >Checado no plantão</span
                    >
                  </template>
                </p>
              </div>
            </div>
            <span
              class="px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0"
              :class="
                item.status === 'late'
                  ? 'bg-secondary/10 text-secondary border border-secondary/20'
                  : 'bg-primary/10 text-primary border border-primary/20'
              "
            >
              {{ item.status === "late" ? "Atrasado" : "Checado" }}
            </span>
          </div>
        </div>
      </div>

      <div
        class="bg-surface-container-lowest rounded-2xl p-6 border border-surface-variant shadow-sm flex flex-col justify-between"
        data-test="conformity"
      >
        <div>
          <div class="flex items-center gap-2.5 mb-4">
            <div
              class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"
            >
              <span class="material-symbols-outlined text-lg">verified_user</span>
            </div>
            <div>
              <h4 class="label-md text-on-surface font-bold">
                Conformidade Sanitária
              </h4>
              <p class="text-[11px] text-on-surface-variant">
                Anvisa RDC 502 / SNGPC
              </p>
            </div>
          </div>
          <p class="body-sm text-on-surface-variant leading-relaxed mb-4">
            O controle de psicotrópicos e antimicrobianos exige conferência de
            assinatura farmacêutica ao dar baixa física.
          </p>
          <div class="space-y-2 mb-4">
            <div
              class="flex items-center justify-between text-xs py-1.5 border-b border-surface-variant/60"
              data-test="conformity-controlled"
            >
              <span class="text-on-surface-variant"
                >Portaria 344 (Tarja Preta):</span
              >
              <span class="font-bold text-on-surface"
                >{{ conformity.controlled }} fármacos controlados</span
              >
            </div>
            <div
              class="flex items-center justify-between text-xs py-1.5"
              data-test="conformity-thermolabile"
            >
              <span class="text-on-surface-variant"
                >Termolábeis (2°C a 8°C):</span
              >
              <span class="font-bold text-primary"
                >{{ conformity.thermolabile }} fármacos refrigerados</span
              >
            </div>
          </div>
        </div>
        <div class="space-y-2 pt-2 border-t border-surface-variant/60">
          <button
            type="button"
            class="w-full py-2 px-3 rounded-xl border border-surface-variant hover:bg-surface-container text-on-surface label-md flex items-center justify-center gap-2 transition-colors h-11"
            data-test="btn-export-pdf"
          >
            <span class="material-symbols-outlined text-base text-on-surface-variant"
              >picture_as_pdf</span
            >
            Exportar Livro Anvisa (PDF)
          </button>
          <button
            type="button"
            class="w-full py-2 px-3 rounded-xl border border-surface-variant hover:bg-surface-container text-on-surface label-md flex items-center justify-center gap-2 transition-colors h-11"
            data-test="btn-export-xlsx"
          >
            <span class="material-symbols-outlined text-base text-on-surface-variant"
              >table_view</span
            >
            Planilha de Rastreio (.XLSX)
          </button>
        </div>
      </div>
    </div>

    <StockEntryModal
      :open="showStockModal"
      :medications="activeMedications"
      :submitting="stockSubmitting"
      @close="showStockModal = false"
      @submit="handleStockSubmit"
    />
  </div>
</template>