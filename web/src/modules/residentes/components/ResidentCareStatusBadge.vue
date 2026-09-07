<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { ResidentCareStatus } from "../domain"

interface Props {
  status: ResidentCareStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: () => ({ value: "stable" as const, label: "Estável", cssClass: "badge badge-success" }),
})

const translatedStatus = computed(() => props.status.label)
const badgeClass = computed(() => props.status.cssClass)
</script>