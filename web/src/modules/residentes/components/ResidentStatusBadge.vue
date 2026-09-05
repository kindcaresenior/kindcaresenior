<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { ResidentStatus } from "../domain"

interface Props {
  status: ResidentStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: () => ({ value: "active" as const, label: "Ativo", cssClass: "badge badge-success" }),
})

const translatedStatus = computed(() => props.status.label)
const badgeClass = computed(() => props.status.cssClass)
</script>
