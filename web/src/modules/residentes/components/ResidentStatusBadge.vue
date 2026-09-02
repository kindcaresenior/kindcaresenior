<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { ResidentStatus } from "../api"

interface Props {
  status: ResidentStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: "active",
})

const statusMap: Record<ResidentStatus, { pt: string; badge: string }> = {
  active: { pt: "Ativo", badge: "badge-success" },
  leave: { pt: "Ausente", badge: "badge-muted" },
  hospitalized: { pt: "Hospitalizado", badge: "badge-warning" },
  pre_admission: { pt: "Pré-admissão", badge: "badge-muted" },
  discharged: { pt: "Alta", badge: "badge-muted" },
  transferred: { pt: "Transferido", badge: "badge-warning" },
  deceased: { pt: "Óbito", badge: "badge-danger" },
}

const translatedStatus = computed(() => statusMap[props.status]?.pt ?? "—")
const badgeClass = computed(() => statusMap[props.status]?.badge ?? "badge-muted")
</script>
