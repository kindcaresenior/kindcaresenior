<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { BLOCK_TYPES } from "../constants";
import { blockAccentClass, isOvernight, normalizeTimeInput } from "../domain";
import type { BlockType, EditableBlock } from "../types";

const props = withDefaults(
  defineProps<{
    block: EditableBlock;
    /** Mensagens já traduzidas (validação local + servidor). */
    errors: string[];
    /** Dia desligado: a faixa continua editável, só fica esmaecida. */
    muted: boolean;
    /** Salvamento em andamento: a grade não pode ser editada. */
    locked?: boolean;
  }>(),
  { locked: false },
);

const emit = defineEmits<{
  (e: "update", patch: Partial<EditableBlock>): void;
  (e: "remove"): void;
  (e: "settle"): void;
}>();

const { t } = useLocale();

const overnight = computed(() => isOvernight(props.block));

type TimeField = "start_time" | "end_time";

// Atualiza a cada tecla (os totais acompanham a digitação) e normaliza ao sair
// do campo: "730" vira "07:30".
function onTimeInput(field: TimeField, event: Event) {
  emit("update", { [field]: (event.target as HTMLInputElement).value });
}

function onTimeBlur(field: TimeField) {
  const normalized = normalizeTimeInput(props.block[field]);
  if (normalized !== props.block[field]) emit("update", { [field]: normalized });
  emit("settle");
}

function onType(event: Event) {
  emit("update", { block_type: (event.target as HTMLSelectElement).value as BlockType });
  emit("settle");
}

function onNotes(event: Event) {
  emit("update", { notes: (event.target as HTMLInputElement).value });
}
</script>

<template>
  <div
    class="rounded-lg border-l-4 pl-2.5 pr-2 py-2 space-y-1.5 transition-opacity"
    :class="[
      blockAccentClass(block.block_type),
      muted ? 'opacity-50' : '',
      errors.length > 0 ? 'ring-1 ring-error' : '',
    ]"
    data-test="shift-block"
  >
    <div class="flex items-center gap-1">
      <select
        :value="block.block_type"
        :disabled="locked"
        :aria-label="t('staff.schedule.block.type')"
        class="min-w-0 flex-1 rounded-field border border-outline-variant bg-surface-input px-1.5 py-1 text-xs font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
        data-test="block-type"
        @change="onType"
      >
        <option v-for="type in BLOCK_TYPES" :key="type" :value="type">
          {{ t(`staff.schedule.blockType.${type}`) }}
        </option>
      </select>
      <button
        type="button"
        class="shrink-0 rounded-full p-1 text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
        :aria-label="t('staff.schedule.block.remove')"
        :disabled="locked"
        data-test="remove-block"
        @click="emit('remove')"
      >
        <span class="material-symbols-outlined text-[18px]">delete</span>
      </button>
    </div>

    <div class="grid grid-cols-2 gap-1.5">
      <div>
        <label :for="`${block.key}-start`" class="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          {{ t("staff.schedule.block.start") }}
        </label>
        <input
          :id="`${block.key}-start`"
          type="text"
          inputmode="numeric"
          maxlength="5"
          autocomplete="off"
          placeholder="00:00"
          :value="block.start_time"
          :disabled="locked"
          class="w-full rounded-field border border-outline-variant bg-surface-input px-2 py-1 text-sm font-bold text-on-surface tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary"
          data-test="block-start"
          @input="onTimeInput('start_time', $event)"
          @blur="onTimeBlur('start_time')"
        />
      </div>
      <div>
        <label :for="`${block.key}-end`" class="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          {{ t("staff.schedule.block.end") }}
        </label>
        <input
          :id="`${block.key}-end`"
          type="text"
          inputmode="numeric"
          maxlength="5"
          autocomplete="off"
          placeholder="00:00"
          :value="block.end_time"
          :disabled="locked"
          class="w-full rounded-field border border-outline-variant bg-surface-input px-2 py-1 text-sm font-bold text-on-surface tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary"
          data-test="block-end"
          @input="onTimeInput('end_time', $event)"
          @blur="onTimeBlur('end_time')"
        />
      </div>
    </div>

    <p v-if="overnight" class="flex items-center gap-1 text-[11px] font-medium text-on-surface-variant" data-test="overnight">
      <span class="material-symbols-outlined text-[14px]" aria-hidden="true">bedtime</span>
      {{ t("staff.schedule.block.overnight") }}
    </p>

    <input
      type="text"
      maxlength="255"
      :value="block.notes"
      :disabled="locked"
      :placeholder="t('staff.schedule.block.notesPlaceholder')"
      :aria-label="t('staff.schedule.block.notes')"
      class="w-full rounded-field border border-transparent bg-transparent px-1 py-0.5 text-xs text-on-surface-variant placeholder:text-outline focus:border-outline-variant focus:bg-white focus:outline-none"
      data-test="block-notes"
      @input="onNotes"
    />

    <ul v-if="errors.length > 0" class="space-y-0.5" role="alert" data-test="block-errors">
      <li v-for="message in errors" :key="message" class="text-[11px] font-semibold text-error">
        {{ message }}
      </li>
    </ul>
  </div>
</template>
