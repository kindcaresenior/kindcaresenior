<script setup lang="ts">
import { computed, ref } from "vue";
import { type Shift, shiftOf, timeLabel } from "../../domain";
import type { MedicationSchedule } from "../../api";

const props = defineProps<{
  schedules: MedicationSchedule[];
  canConfirm: boolean;
}>();

const emit = defineEmits<{
  (e: "confirm", schedule: MedicationSchedule): void;
}>();

const activeShift = ref<Shift>("manha");
const search = ref("");

const filteredSchedules = computed(() => {
  const q = search.value.trim().toLowerCase();
  return props.schedules.filter((s) => {
    if (shiftOf(s.scheduled_at) !== activeShift.value) return false;
    if (!q) return true;
    const residentName = s.resident?.name?.toLowerCase() ?? "";
    const medicationName = s.medication?.name?.toLowerCase() ?? "";
    return residentName.includes(q) || medicationName.includes(q);
  });
});

const shiftTabs: { id: Shift; label: string }[] = [
  { id: "manha", label: "Manhã" },
  { id: "tarde", label: "Tarde" },
  { id: "noite", label: "Noite" },
];

const statusBadge = (status: string): { text: string; cls: string } | null => {
  switch (status) {
    case "late":
      return {
        text: "Atrasado",
        cls: "bg-secondary-container/20 text-secondary",
      };
    case "administered":
      return { text: "Checado", cls: "bg-primary-container/20 text-primary" };
    case "cancelled":
      return { text: "Cancelado", cls: "bg-surface-container-high text-on-surface-variant" };
    default:
      return { text: "Pendente", cls: "bg-surface-container-high text-on-surface-variant" };
  }
};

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

const routeLabelPortuguês = (route?: string | null): string => {
  switch (route) {
    case "oral":
      return "Oral";
    case "subcutaneous":
      return "Subcutânea";
    case "intramuscular":
      return "Intramuscular";
    case "topical":
      return "Tópica";
    default:
      return "Outra";
  }
};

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
        Agendamentos do dia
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
          {{ tab.label }}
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
          placeholder="Filtrar por nome"
          class="pl-10 pr-4 py-2 rounded-full border border-surface-variant bg-surface-container-low text-body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all w-full max-w-full min-w-0"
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
            {{ statusBadge(sched.status)!.text }}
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
              {{ sched.resident?.name ?? `Residente #${sched.resident_id}` }}
            </p>
            <p class="text-[11px] text-on-surface-variant truncate">
              <template v-if="sched.medication">{{ sched.medication.name }}</template>
              <template v-else>Medicamento #{{ sched.medication_id }}</template>
              <span
                v-if="sched.prescription && (sched.prescription as any)?.dosage"
                class="font-medium text-primary"
                >{{ (sched.prescription as any).dosage }}</span
              >
              <span
                v-if="sched.prescription && (sched.prescription as any)?.route"
                >• {{ routeLabelPortuguês((sched.prescription as any).route) }}</span
              >
            </p>
          </div>
        </div>

        <!-- Full-width admin button -->
        <div class="flex gap-2">
          <button
            v-if="canConfirm && sched.status === 'pending'"
            type="button"
            class="flex-1 h-10 px-3 rounded-lg bg-primary text-on-primary label-sm flex items-center justify-center gap-1 transition-colors"
            :data-test="`btn-confirm-schedule-${sched.id}`"
            title="Checar dose"
            @click="emit('confirm', sched)"
          >
            <span class="material-symbols-outlined text-[18px]">check_circle</span>
            Checar
          </button>
          <button
            type="button"
            class="w-10 h-10 rounded-lg text-on-surface-variant hover:bg-surface-container flex items-center justify-center transition-colors"
            title="Mais opções"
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
      Nenhum agendamento para este turno.
    </div>

    <!-- Tabela (Desktop) -->
    <div class="hidden lg:block overflow-x-auto flex-1">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-surface-variant bg-surface-container-low/50">
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">Horário</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">Residente</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">Medicamento</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold">Status</th>
            <th class="px-6 py-5 label-md text-on-surface-variant font-semibold text-right">Ações</th>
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
                  Residente #{{ sched.resident_id }}
                </span>
              </div>
            </td>
            <td class="px-6 py-5">
              <div class="body-md text-on-surface">
                <span v-if="sched.medication">{{ sched.medication.name }}</span>
                <span v-else>Medicamento #{{ sched.medication_id }}</span>
                <span
                  v-if="sched.prescription && (sched.prescription as any)?.dosage"
                  class="text-on-surface-variant text-sm"
                >
                  {{ (sched.prescription as any).dosage }}
                </span>
              </div>
              <div
                v-if="sched.prescription && (sched.prescription as any)?.route"
                class="body-sm text-on-surface-variant"
              >
                {{ routeLabelPortuguês((sched.prescription as any).route) }}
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
                {{ statusBadge(sched.status)!.text }}
              </span>
            </td>
            <td class="px-6 py-5 text-right">
              <div
                class="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <button
                  v-if="canConfirm && sched.status === 'pending'"
                  type="button"
                  class="p-2 rounded-full text-primary hover:bg-primary-container/10 transition-colors"
                  :data-test="`btn-confirm-schedule-${sched.id}`"
                  title="Confirmar administração"
                  @click="emit('confirm', sched)"
                >
                  <span class="material-symbols-outlined text-[20px]">check_circle</span>
                </button>
                <button
                  type="button"
                  class="p-2 rounded-full text-on-surface-variant hover:bg-surface-variant transition-colors"
                  title="Mais opções"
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
              Nenhum agendamento para este turno.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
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
