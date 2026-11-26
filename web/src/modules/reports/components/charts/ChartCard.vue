<script setup lang="ts">
/**
 * Cartão dos quatro gráficos do relatório de evolução (TASK-724e).
 *
 * Concentra o que é igual em todos: título/subtítulo, legenda, estado vazio
 * (sem SVG nenhum), a tabela `sr-only` e a faixa de rodapé. O desenho em si
 * vive no slot `chart`.
 */
interface ChartFooter {
  text: string;
  boxClass?: string;
  textClass?: string;
  dotClass?: string;
  test?: string;
}

defineProps<{
  title: string;
  subtitle?: string;
  /** Quando definida a série está vazia: some o SVG e aparece a mensagem. */
  emptyMessage?: string;
  footer?: ChartFooter | null;
  dataTest: string;
}>();
</script>

<template>
  <article class="flex flex-col rounded-xl bg-surface p-5 shadow-sm" :data-test="dataTest">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h3 class="headline-sm font-semibold text-on-surface">{{ title }}</h3>
        <p v-if="subtitle" class="body-sm text-on-surface-variant">{{ subtitle }}</p>
      </div>
      <div v-if="!emptyMessage" class="flex flex-wrap items-center gap-3 label-md text-on-surface-variant">
        <slot name="legend" />
      </div>
    </div>

    <p v-if="emptyMessage" class="body-sm mt-4 text-on-surface-variant" :data-test="`${dataTest}-empty`">
      {{ emptyMessage }}
    </p>
    <template v-else>
      <div class="mt-4">
        <slot name="chart" />
      </div>
      <slot name="table" />
      <div
        v-if="footer"
        class="mt-3 rounded-xl px-3 py-2"
        :class="footer.boxClass ?? 'bg-surface-container-low'"
        :data-test="footer.test ?? `${dataTest}-footer`"
      >
        <p class="label-md flex items-center gap-1.5" :class="footer.textClass ?? 'text-on-surface'">
          <span v-if="footer.dotClass" class="h-1.5 w-1.5 shrink-0 rounded-full" :class="footer.dotClass" />
          {{ footer.text }}
        </p>
      </div>
    </template>
  </article>
</template>
