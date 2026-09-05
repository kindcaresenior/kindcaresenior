<script setup lang="ts">
import { computed } from "vue";
import type { ResidentStatus } from "../domain";

export interface ResidentHeader {
  id: string | number;
  name: string;
  age: number;
  gender?: string;
  photoUrl?: string;
  room: string;
  admissionDate?: string;
  status: ResidentStatus;
  statusLabel: string;
  careStatus?: string;
  careStatusLabel?: string;
  allergies?: string[];
}

const props = withDefaults(
  defineProps<{
    resident: ResidentHeader;
    variant?: "default" | "compact";
    showEditButton?: boolean;
  }>(),
  {
    variant: "default",
    showEditButton: true,
  }
);

defineEmits<{
  (e: "edit"): void;
}>();

const hasAllergies = computed(
  () => props.resident.allergies && props.resident.allergies.length > 0
);

const initials = computed(() => {
  const parts = props.resident.name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
});
</script>

<template>
  <div
    class="bg-surface-container-lowest rounded-2xl border-t-8 border-t-primary border-x border-b border-outline-variant/20 p-5 shadow-sm"
  >
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <!-- Lado Esquerdo: Avatar + Informações Principais -->
      <div class="flex items-center gap-4 min-w-0">
        <div
          class="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-surface-container-high flex-shrink-0 flex items-center justify-center bg-surface-container-high"
        >
          <img
            v-if="resident.photoUrl"
            :src="resident.photoUrl"
            :alt="resident.name"
            class="w-full h-full object-cover"
          />
          <span v-else class="text-headline-sm text-on-surface-variant font-bold">
            {{ initials }}
          </span>
        </div>

        <div class="min-w-0 space-y-1">
          <!-- Nome e Idade -->
          <div class="flex items-baseline gap-2 flex-wrap">
            <h2 class="text-headline-sm font-bold text-on-surface truncate">
              {{ resident.name }}
            </h2>
            <span class="text-body-md text-on-surface-variant font-medium">
              {{ resident.age }} anos
              <template v-if="resident.gender">• {{ resident.gender }}</template>
            </span>
          </div>

          <!-- Metadados (Quarto, Admissão, Alergias) -->
          <div class="flex items-center gap-4 text-body-sm text-on-surface-variant flex-wrap pt-1">
            <div class="flex items-center gap-1.5" data-test="resident-room">
              <span class="material-symbols-outlined text-[18px]">bed</span>
              <span>Quarto {{ resident.room }}</span>
            </div>

            <div v-if="resident.admissionDate" class="flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px]">calendar_today</span>
              <span>Admissão: {{ resident.admissionDate }}</span>
            </div>

            <!-- Alerta de Alergia -->
            <div v-if="hasAllergies" class="flex items-center gap-1.5 text-error font-semibold">
              <span class="material-symbols-outlined text-[18px]">warning</span>
              <span>Alergias: {{ resident.allergies?.join(", ") }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Lado Direito: Badges de Status + Ação -->
      <div
        class="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-3 flex-shrink-0"
      >
        <div class="flex items-center gap-2">
          <!-- Badge de Status Ativo/Inativo -->
          <span
            data-test="resident-status"
            class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-label-sm font-semibold bg-primary-container text-on-primary-container"
          >
            <span class="material-symbols-outlined text-[14px]">check_circle</span>
            {{ resident.statusLabel }}
          </span>

          <!-- Badge de Condição Clínica (Se existir) -->
          <span
            v-if="resident.careStatusLabel"
            class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-label-sm font-semibold bg-tertiary-container text-on-tertiary-container"
          >
            {{ resident.careStatusLabel }}
          </span>
        </div>

        <!-- Botão Editar -->
        <button
          v-if="showEditButton"
          type="button"
          class="btn-primary h-10 px-4 text-label-md flex items-center gap-2 rounded-lg"
          @click="$emit('edit')"
        >
          <span class="material-symbols-outlined text-[18px]">edit</span>
          <span>Editar Perfil</span>
        </button>
      </div>
    </div>

    <!-- Slot Opcional para Navegação por Abas (Se for a página interna do prontuário) -->
    <div v-if="$slots.navigation" class="mt-6 pt-4 border-t border-outline-variant/20">
      <slot name="navigation" />
    </div>
  </div>
</template>
