<script setup lang="ts">
import { useLocale } from "@/i18n";

const { t } = useLocale();
const sourceCodeUrl = import.meta.env.VITE_SOURCE_CODE_URL?.trim()
  || import.meta.env.VITE_REPOSITORY_URL?.trim();
</script>

<template>
  <a v-if="sourceCodeUrl" :href="sourceCodeUrl" target="_blank" rel="noopener">
    {{ t("common.sourceCode") }}
  </a>
</template>
