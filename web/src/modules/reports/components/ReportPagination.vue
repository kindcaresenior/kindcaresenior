<script setup lang="ts">
import { useLocale } from "@/i18n";

/**
 * Controles de paginação dos relatórios (TASK-312).
 *
 * Recebe números já calculados pela view (via `useReportPagination`) e só
 * emite a página pedida — a rolagem de volta para a tabela é responsabilidade
 * de quem chama, que conhece o elemento.
 */
defineProps<{
  page: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
  total: number;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: "change", page: number): void;
}>();

const { t } = useLocale();
</script>

<template>
  <div
    class="mt-4 flex flex-wrap items-center justify-between gap-3"
    data-test="report-pagination"
  >
    <p class="body-sm text-on-surface-variant m-0" data-test="pagination-info">
      {{
        t("reports.pagination.summary", {
          start: rangeStart,
          end: rangeEnd,
          total,
        })
      }}
    </p>

    <div class="flex items-center gap-2">
      <button
        type="button"
        class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-surface-variant text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        data-test="prev-page"
        :aria-label="t('reports.pagination.previous')"
        :disabled="page <= 1 || loading"
        @click="emit('change', page - 1)"
      >
        <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
      </button>

      <span class="label-sm text-on-surface-variant" data-test="pagination-page">
        {{ t("reports.pagination.page", { page, total: totalPages }) }}
      </span>

      <button
        type="button"
        class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-surface-variant text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        data-test="next-page"
        :aria-label="t('reports.pagination.next')"
        :disabled="page >= totalPages || loading"
        @click="emit('change', page + 1)"
      >
        <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button>
    </div>
  </div>
</template>
