<template>
  <span class="badge" :class="badgeClass" data-test="care-status-badge">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { ResidentCareStatus } from "../api"

interface Props {
  status: ResidentCareStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: "stable",
})

const statusMap: Record<ResidentCareStatus, { pt: string; badge: string }> = {
  stable: { pt: "Estável", badge: "badge-success" },
  under_observation: { pt: "Observação", badge: "badge-warning" },
  special_care: { pt: "Cuidados Especiais", badge: "badge-danger" },
}

const translatedStatus = computed(() => statusMap[props.status]?.pt ?? "—")
const badgeClass = computed(() => statusMap[props.status]?.badge ?? "badge-muted")
</script>
