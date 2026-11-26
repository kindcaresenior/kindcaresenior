<script setup lang="ts">
import { computed, ref } from "vue";
import type { ResidentStatus } from "../domain";
import { useTranslator } from "@/i18n";

const photoFailed = ref(false);

const { t } = useTranslator();

export interface ResidentHeader {
  id: string | number;
  name: string;
  age: number;
  gender?: string;
  photoUrl?: string;
  room: string;
  /** Wing name, when the resident has one (TASK-711). */
  wing?: string | null;
  admissionDate?: string;
  status: ResidentStatus;
  // Rótulos já traduzidos pela view (`t(resident.getFullStatusKey())`): o header
  // recebe TEXTO pronto e não chave, para não duplicar a resolução do domínio.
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
    allergyLoading?: boolean;
    allergyError?: boolean;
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
  const last =
    parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";

  return (first + last).toUpperCase();
});
</script>

<template>
  <section
    class="relative w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-5 shadow-sm"
    data-purpose="resident-header-summary"
  >
    <!-- Barra superior -->
    <div
      class="absolute inset-x-0 top-0 h-1.5 rounded-t-2xl bg-primary"
      aria-hidden="true"
    />

    <div class="flex min-w-0 w-full flex-col gap-4 pt-1">
      <!-- Identidade -->
      <div class="flex min-w-0 w-full items-center gap-4">
        <!-- Avatar -->
        <div
          class="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-primary-fixed bg-primary-fixed/40 flex items-center justify-center md:h-20 md:w-20"
        >
          <img
            v-if="resident.photoUrl && !photoFailed"
            :src="resident.photoUrl"
            :alt="resident.name"
            class="h-full w-full object-cover"
            @error="photoFailed = true"
          />

          <span v-else class="text-xl font-bold text-on-primary-fixed-variant">
            {{ initials }}
          </span>
        </div>

        <!-- Informações -->
        <div class="min-w-0 flex-1">
          <h1
            class="min-w-0 break-words text-xl font-extrabold tracking-tight leading-snug text-on-surface md:text-2xl"
          >
            {{ resident.name }}
          </h1>

          <p
            class="mt-0.5 text-xs font-medium text-on-surface-variant md:text-base"
          >
            {{ t("residents.detail.header.age", { count: resident.age }) }}
            <template v-if="resident.gender">
              • {{ resident.gender }}
            </template>
          </p>

          <!-- Status -->
          <div class="mt-2 flex min-w-0 flex-wrap gap-1.5">
            <span
              data-test="resident-status"
              class="inline-flex max-w-full shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-on-primary md:px-3 md:py-1"
            >
              <span
                class="material-symbols-outlined shrink-0 text-[14px]"
              >
                check_circle
              </span>

              <span class="truncate">
                {{ resident.statusLabel }}
              </span>
            </span>

            <span
              v-if="resident.careStatusLabel"
              class="inline-flex max-w-full shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-on-secondary md:px-3 md:py-1"
            >
              <span class="truncate">
                {{ resident.careStatusLabel }}
              </span>
            </span>
          </div>
        </div>
      </div>

      <!-- Divisor -->
      <div
        class="h-px w-full bg-outline-variant/20"
        aria-hidden="true"
      />

      <!-- Acomodação / Admissão -->
      <div
        class="grid min-w-0 w-full grid-cols-2 gap-3 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-3 text-xs text-on-surface-variant md:text-sm"
      >
        <!-- Acomodação -->
        <div
          class="flex min-w-0 items-start gap-2.5"
          data-test="resident-room"
        >
          <span
            class="material-symbols-outlined shrink-0 text-lg mt-0.5 text-on-surface-variant"
          >
            bed
          </span>

          <div class="min-w-0 flex-1">
            <span
              class="block truncate text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/60 md:text-xs"
            >
              {{ t("residents.detail.header.accommodation") }}
            </span>

            <span
              class="block truncate font-bold text-on-surface"
              :title="t('residents.detail.header.room', { room: resident.room })"
            >
              {{ t("residents.detail.header.room", { room: resident.room }) }}
            </span>
            <span
              v-if="resident.wing"
              class="block truncate text-on-surface-variant"
              :title="t('residents.detail.header.wing', { name: resident.wing })"
              data-test="resident-wing"
            >
              {{ t("residents.detail.header.wing", { name: resident.wing }) }}
            </span>
          </div>
        </div>

        <!-- Admissão -->
        <div
          class="flex min-w-0 items-start gap-2.5"
        >
          <span
            class="material-symbols-outlined shrink-0 text-lg mt-0.5 text-on-surface-variant"
          >
            calendar_today
          </span>

          <div class="min-w-0 flex-1">
            <span
              class="block truncate text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/60 md:text-xs"
            >
              {{ t("residents.detail.header.admission") }}
            </span>

            <span
              class="block truncate font-semibold text-on-surface"
            >
              {{ resident.admissionDate || "—" }}
            </span>
          </div>
        </div>
      </div>

      <!-- Alergias -->
      <div v-if="allergyError" role="alert" class="rounded-xl border border-error/30 bg-error-container/60 px-3 py-2 text-error body-sm" data-test="allergy-header-error">
        {{ t("residents.detail.header.allergiesError") }}
      </div>
      <div v-else-if="allergyLoading" role="status" class="rounded-xl bg-surface-container px-3 py-2 text-on-surface-variant body-sm" data-test="allergy-header-loading">
        {{ t("residents.detail.header.allergiesLoading") }}
      </div>
      <div
        v-else-if="hasAllergies"
        class="flex min-w-0 items-center gap-2 rounded-xl border border-error/30 bg-error-container/60 px-3 py-2 text-xs font-bold text-error md:text-sm"
      >
        <span
          class="material-symbols-outlined shrink-0 text-base text-error"
        >
          warning
        </span>

        <span class="min-w-0 break-words">
          {{ t("residents.detail.header.allergies", { list: resident.allergies?.join(", ") }) }}
        </span>
      </div>

      <!-- Editar -->
      <button
        v-if="showEditButton"
        type="button"
        class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-xs font-bold text-on-primary shadow-sm transition-colors hover:bg-primary-container sm:w-auto sm:self-auto sm:py-2.5 sm:text-sm"
        data-test="btn-edit-resident"
        @click="$emit('edit')"
      >
        <span class="material-symbols-outlined shrink-0 text-[16px]">
          edit
        </span>

        {{ t("residents.detail.header.editProfile") }}
      </button>
    </div>

    <!-- Slot opcional -->
    <div
      v-if="$slots.navigation"
      class="mt-4 min-w-0 border-t border-outline-variant/20 pt-3"
    >
      <slot name="navigation" />
    </div>
  </section>
</template>