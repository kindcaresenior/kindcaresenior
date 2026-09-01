<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"

type ResidentStatus = "active" | "discharged" | "transferred"

interface Props {
  status: ResidentStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: "active",
})

const statusMap: Record<ResidentStatus, { pt: string; badge: string }> = {
  active: { pt: "Ativo", badge: "badge-success" },
  discharged: { pt: "Desligado", badge: "badge-muted" },
  transferred: { pt: "Transferido", badge: "badge-warning" },
}

const translatedStatus = computed(() => statusMap[props.status]?.pt ?? "—")
const badgeClass = computed(() => statusMap[props.status]?.badge ?? "badge-muted")
</script>
