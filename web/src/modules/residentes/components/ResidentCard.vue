<template>
  <article
    class="bg-surface-container-lowest rounded-xl shadow-sm transition-shadow hover:shadow-md overflow-hidden"
  >
    <div class="border-t-8" :class="borderClass" />

    <div class="p-4">
      <div class="flex items-start gap-3 mb-4">
        <div class="w-12 h-12 rounded-full flex-shrink-0 bg-surface-container-low flex items-center justify-center overflow-hidden">
        <span class="material-symbols-outlined text-primary text-xl">
          person
        </span>
        </div>

        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-on-surface truncate">
            {{ resident.name }}
          </p>
          <ResidentStatusBadge :status="resident.status" class="mt-1" />
        </div>
      </div>

      <dl class="grid grid-cols-3 gap-2 text-center">
        <div>
          <dt class="text-xs text-on-surface-variant">Idade</dt>
          <dd class="text-sm font-medium text-on-surface">{{ age }}</dd>
        </div>
        <div>
          <dt class="text-xs text-on-surface-variant">Quarto</dt>
          <dd class="text-sm text-on-surface">{{ resident.room || "—" }}</dd>
        </div>
        <div>
          <dt class="text-xs text-on-surface-variant">Admissão</dt>
          <dd class="text-sm text-on-surface">{{ admissionDate }}</dd>
        </div>
      </dl>

      <div class="mt-4 pt-3 border-t border-outline-variant/40 flex justify-between">
        <router-link
          :to="{ name: 'resident-detail', params: { id: resident.id } }"
          class="text-sm font-medium text-primary hover:underline"
        >
          Ficha
        </router-link>
        <router-link
          v-if="canEdit"
          :to="{ name: 'resident-edit', params: { id: resident.id } }"
          class="text-sm font-medium text-secondary hover:underline"
        >
          Editar
        </router-link>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { Resident } from "../api"
import ResidentStatusBadge from "./ResidentStatusBadge.vue"
import { usePermission } from "@/shared/composables/usePermission"

const props = defineProps<{
  resident: Resident
}>()

const { hasRole } = usePermission()
const canEdit = computed(() => hasRole(["admin", "nurse"]))

const age = computed(() => {
  if (!props.resident.birth_date) return "—"
  const birth = new Date(props.resident.birth_date)
  const today = new Date()
  let years = today.getFullYear() - birth.getFullYear()
  const month = today.getMonth() - birth.getMonth()
  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
    years--
  }
  return years > 0 ? `${years} anos` : "—"
})

const admissionDate = computed(() => {
  if (!props.resident.admission_date) return "—"
  return new Date(props.resident.admission_date).toLocaleDateString("pt-BR", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  })
})

const borderClass = computed(() => {
  const map: Record<string, string> = {
    active: "border-primary",
    discharged: "border-secondary",
    transferred: "border-tertiary",
  }
  return map[props.resident.status] || "border-outline"
})
</script>
