<script setup lang="ts">
import { useLocale } from "@/i18n";

/**
 * Botão de exportação CSV (TASK-312).
 *
 * Dispara um evento em vez de chamar a API direto: quem controla o estado
 * (loading/erro) é o store da view. O `aria-label` é obrigatório porque o
 * rótulo visível encurta para "Exportar" em telas estreitas.
 */
defineProps<{
  loading?: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: "export"): void;
}>();

const { t } = useLocale();
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-2 border border-primary text-primary label-md px-4 py-2.5 rounded-lg hover:bg-primary/5 transition-all h-12 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-primary"
    :disabled="loading || disabled"
    :aria-label="t('reports.actions.exportAria')"
    data-test="report-export"
    @click="emit('export')"
  >
    <span
      v-if="loading"
      class="material-symbols-outlined text-lg animate-spin"
      aria-hidden="true"
    >
      progress_activity
    </span>
    <span v-else class="material-symbols-outlined text-lg" aria-hidden="true">
      download
    </span>
    {{ loading ? t("reports.actions.exporting") : t("reports.actions.export") }}
  </button>
</template>
