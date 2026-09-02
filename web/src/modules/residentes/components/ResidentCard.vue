<template>
  <article
    class="bg-surface-container-lowest rounded-xl border-t-8 border-b border-outline-variant/20 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between h-full group"
    :class="borderClass"
    data-test="resident-card"
  >
    <div>
      <div class="flex justify-between items-start mb-4">
        <div
          class="w-16 h-16 rounded-full overflow-hidden border-2 border-surface-container-low flex-shrink-0 flex items-center justify-center bg-surface-container-high"
        >
          <img
            v-if="resident.photo_url"
            :src="resident.photo_url"
            :alt="resident.name"
            class="w-full h-full object-cover"
          />
          <span v-else class="text-headline-md text-on-surface-variant font-bold">
            {{ initials }}
          </span>
        </div>
        <div class="flex flex-col items-end gap-1.5 shrink-0">
          <ResidentStatusBadge :status="resident.status" />
          <ResidentCareStatusBadge :status="resident.care_status" />
        </div>
      </div>

      <h3 class="headline-md text-on-surface mb-2 truncate" :title="resident.name">
        {{ resident.name }}
      </h3>

      <div class="flex flex-wrap gap-y-2 gap-x-4 text-body-sm text-on-surface-variant mb-4">
        <div class="flex items-center gap-1">
          <span class="material-symbols-outlined text-outline text-[18px]">cake</span>
          {{ age }}
        </div>
        <div class="flex items-center gap-1">
          <span class="material-symbols-outlined text-outline text-[18px]">bed</span>
          Qto {{ resident.room || "—" }}
        </div>
        <div class="flex items-center gap-1 w-full mt-1">
          <span class="material-symbols-outlined text-outline text-[18px]">event</span>
          Adm: {{ admissionDate }}
        </div>
      </div>
    </div>

    <div class="flex gap-2 mt-4 pt-4 border-t border-outline-variant/30">
      <router-link
        :to="{ name: 'resident-detail', params: { id: resident.id } }"
        class="flex-1 bg-surface-container hover:bg-surface-container-high text-on-surface font-label text-sm py-2 rounded-md transition-colors flex items-center justify-center gap-2"
      >
        <span class="material-symbols-outlined text-[20px]">visibility</span>
        Ficha
      </router-link>
      <router-link
        v-if="canEdit"
        :to="{ name: 'resident-edit', params: { id: resident.id } }"
        class="bg-surface-container hover:bg-surface-container-high text-on-surface p-2 rounded-md transition-colors flex items-center justify-center"
        :title="`Editar ${resident.name}`"
      >
        <span class="material-symbols-outlined text-[20px]">edit</span>
      </router-link>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue"
import type { Resident } from "../api"
import ResidentStatusBadge from "./ResidentStatusBadge.vue"
import ResidentCareStatusBadge from "./ResidentCareStatusBadge.vue"
import { usePermission } from "@/shared/composables/usePermission"

const props = defineProps<{
  resident: Resident
}>()

const { hasRole } = usePermission()
const canEdit = computed(() => hasRole(["admin", "nurse"]))

const initials = computed(() => {
  const parts = props.resident.name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  const first = parts[0][0] ?? ""
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? "" : ""
  return (first + last).toUpperCase()
})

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
    leave: "border-outline",
    hospitalized: "border-tertiary",
    pre_admission: "border-outline",
    discharged: "border-secondary",
    transferred: "border-tertiary",
    deceased: "border-error",
  }
  return map[props.resident.status] || "border-outline"
})
</script>
