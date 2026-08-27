<script setup lang="ts">
import { ref } from "vue";

const isDark = ref(false);

function toggleTheme() {
  isDark.value = !isDark.value;
  // TODO: implementar tema escuro completo no design system.
  document.documentElement.classList.toggle("dark", isDark.value);
}
</script>

<template>
  <header
    class="app-topbar flex justify-end items-center w-full px-4 md:px-10 h-16 bg-surface border-b border-outline-variant/30 sticky top-0 z-30 gap-4"
  >
    <button
      class="text-on-surface-variant hover:text-primary transition-colors"
      aria-label="Ajuda"
    >
      <span class="material-symbols-outlined">help</span>
    </button>
    <button
      class="text-on-surface-variant hover:text-primary transition-colors"
      aria-label="Alternar tema"
      @click="toggleTheme"
    >
      <span class="material-symbols-outlined">dark_mode</span>
    </button>
  </header>
</template>
