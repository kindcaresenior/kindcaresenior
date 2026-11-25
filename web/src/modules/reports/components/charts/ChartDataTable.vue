<script setup lang="ts">
/**
 * Tabela `sr-only` compartilhada pelos quatro gráficos (TASK-724e).
 *
 * O SVG é `role="img"` e resume o gráfico no `aria-label`; os valores
 * exatos ficam aqui, legíveis por leitor de tela. A primeira coluna é o
 * cabeçalho de linha (a data), as demais são células de dado.
 */
defineProps<{
  caption: string;
  columns: string[];
  rows: string[][];
}>();
</script>

<template>
  <!-- sr-only on the wrapper: a table ignores the 1px width and would widen the page. -->
  <div class="sr-only">
  <table data-test="chart-data-table">
    <caption>{{ caption }}</caption>
    <thead>
      <tr>
        <th v-for="column in columns" :key="column" scope="col">{{ column }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, rowIndex) in rows" :key="rowIndex">
        <template v-for="(cell, cellIndex) in row" :key="cellIndex">
          <th v-if="cellIndex === 0" scope="row">{{ cell }}</th>
          <td v-else>{{ cell }}</td>
        </template>
      </tr>
    </tbody>
  </table>
  </div>
</template>
