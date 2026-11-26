<script setup lang="ts">
/**
 * Card de KPI dos relatórios (TASK-312).
 *
 * Recebe `label` e `value` JÁ traduzidos/formatados: o componente não conhece
 * i18n nem `Intl` — quem chama usa `t()`/`n()`/`d()` do `useLocale()`
 * (AGENTS.md: nunca locale fixo).
 */
defineProps<{
  label: string;
  /** Texto pronto para exibir (já formatado pelo chamador). */
  value: string;
  /** Texto auxiliar opcional (unidade, comparação). */
  hint?: string;
  /** Pinta o valor com a cor de alerta (ex.: "zerado", "crítico"). */
  tone?: "default" | "attention" | "critical" | "good";
  icon?: string;
}>();

const TONE_CLASSES: Record<string, string> = {
  default: "text-on-surface",
  attention: "text-secondary",
  critical: "text-error",
  good: "text-tertiary",
};
</script>

<template>
  <div
    class="bg-surface-container-lowest rounded-2xl border border-surface-variant p-4 flex flex-col gap-1"
    :data-test="`report-kpi-${label}`"
  >
    <div class="flex items-center gap-2">
      <span v-if="icon" class="material-symbols-outlined text-lg text-primary">
        {{ icon }}
      </span>
      <span class="label-sm text-on-surface-variant">{{ label }}</span>
    </div>

    <span class="headline-md" :class="TONE_CLASSES[tone ?? 'default']">
      {{ value }}
    </span>

    <span v-if="hint" class="body-sm text-on-surface-variant">{{ hint }}</span>
  </div>
</template>
