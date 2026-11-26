<script setup lang="ts">
import { computed } from "vue";

/**
 * Tabela genérica dos relatórios (TASK-312).
 *
 * Cuida do "esqueleto": `<thead>` acessível, linha vazia e estado vazio
 * obrigatório. Cada coluna pode ser sobrescrita com um slot nomeado
 * `cell-<key>`; sem slot, cai no valor cru da linha.
 *
 * Os `label`s chegam JÁ traduzidos — o componente não conhece i18n.
 *
 * Em telas pequenas a tabela vira uma lista de cartões: são 8–12 colunas
 * (estoque chega a ~2.000px), e rolagem horizontal nessa largura deixaria a
 * maior parte dos dados fora da tela. O padrão de cartões é o mesmo das
 * outras listas do app (ver `UserListView`). A primeira coluna vira o título
 * do cartão; as demais, pares rótulo/valor.
 */
export interface ReportColumn {
  key: string;
  label: string;
  align?: "left" | "right";
}

const props = defineProps<{
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
  rowKey: (row: Record<string, unknown>, index: number) => string | number;
  /** Texto exibido quando `rows` está vazio (estado vazio obrigatório). */
  emptyMessage: string;
  /** Placeholder para célula nula (vem do catálogo). */
  fallback?: string;
  /** Descritivo para leitores de tela. */
  caption?: string;
  loading?: boolean;
}>();

const primaryColumn = computed<ReportColumn | undefined>(() => props.columns[0]);
const detailColumns = computed<ReportColumn[]>(() => props.columns.slice(1));

/** Valor cru da célula, usado quando a view não define um slot `cell-<key>`. */
function rawValue(row: Record<string, unknown>, key: string): unknown {
  return row[key] ?? props.fallback ?? "—";
}
</script>

<template>
  <div
    class="rounded-2xl border border-surface-variant bg-surface-container-lowest overflow-hidden"
  >
    <template v-if="rows.length > 0">
      <!-- Desktop: tabela (rolagem horizontal só se ainda faltar espaço) -->
      <div class="hidden md:block overflow-x-auto">
        <table class="min-w-full body-md" data-test="report-table">
          <caption v-if="caption" class="sr-only">{{ caption }}</caption>
          <thead>
            <tr class="border-b border-surface-variant">
              <th
                v-for="col in columns"
                :key="col.key"
                scope="col"
                class="label-sm text-on-surface-variant px-4 py-3 whitespace-nowrap"
                :class="col.align === 'right' ? 'text-right' : 'text-left'"
              >
                {{ col.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in rows"
              :key="rowKey(row, index)"
              class="border-b border-surface-variant/50 last:border-0 hover:bg-surface-container-low"
            >
              <td
                v-for="col in columns"
                :key="col.key"
                class="px-4 py-3 text-on-surface whitespace-nowrap"
                :class="col.align === 'right' ? 'text-right' : 'text-left'"
              >
                <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]">
                  {{ rawValue(row, col.key) }}
                </slot>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile: um cartão por linha, com todos os campos visíveis -->
      <div class="md:hidden divide-y divide-surface-variant" data-test="report-cards">
        <article
          v-for="(row, index) in rows"
          :key="rowKey(row, index)"
          class="p-4"
          data-test="report-card"
        >
          <h3 v-if="primaryColumn" class="label-lg text-on-surface m-0 break-words">
            <slot
              :name="`cell-${primaryColumn.key}`"
              :row="row"
              :value="row[primaryColumn.key]"
            >
              {{ rawValue(row, primaryColumn.key) }}
            </slot>
          </h3>

          <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            <div v-for="col in detailColumns" :key="col.key" class="min-w-0">
              <dt class="label-sm text-on-surface-variant">{{ col.label }}</dt>
              <dd class="body-md text-on-surface m-0 break-words">
                <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]">
                  {{ rawValue(row, col.key) }}
                </slot>
              </dd>
            </div>
          </dl>
        </article>
      </div>
    </template>

    <div
      v-else-if="!loading"
      class="p-10 text-center body-md text-on-surface-variant"
      data-test="report-empty"
    >
      <span
        class="material-symbols-outlined text-4xl block mx-auto mb-2 opacity-50"
        aria-hidden="true"
      >
        inbox
      </span>
      {{ emptyMessage }}
    </div>

    <!-- Skeleton enquanto carrega: o estado vazio só aparece com dados. -->
    <div v-else class="p-6 space-y-3" data-test="report-table-loading">
      <div
        v-for="n in 5"
        :key="n"
        class="h-5 rounded bg-surface-container-low animate-pulse"
        :style="{ width: `${100 - n * 8}%` }"
      />
    </div>
  </div>
</template>
