<template>
  <div class="w-full bg-surface-container-lowest rounded-2xl p-8 sm:p-16 flex flex-col items-center justify-center text-center shadow-sm border border-outline-variant/20 min-h-[400px]">
    <div class="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-surface-container-low flex items-center justify-center mb-6">
      <span class="material-symbols-outlined text-4xl sm:text-5xl text-primary/70">
        person_search
      </span>
    </div>

    <h3 class="text-xl sm:text-2xl font-bold text-on-surface mb-2">
      {{ t("residents.emptyState.title") }}
    </h3>

    <p class="text-on-surface-variant text-sm sm:text-base max-w-md mb-8 leading-relaxed">
      {{ t("residents.emptyState.description") }}
    </p>

    <button
      v-if="canCreate"
      type="button"
      class="btn-secondary"
      @click="emit('add')"
    >
      <span class="material-symbols-outlined text-xl">add</span>
      {{ t("residents.emptyState.addFirst") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { usePermission } from "@/shared/composables/usePermission"
import { useTranslator } from "@/i18n"

const emit = defineEmits<{
  (e: "add"): void
}>()

const { t } = useTranslator()
const { hasRole } = usePermission()
const canCreate = hasRole(["admin", "nurse"])
</script>
