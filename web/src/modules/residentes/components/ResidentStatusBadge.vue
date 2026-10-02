<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { useTranslator } from "@/i18n"
import type { ResidentStatus } from "../domain"

interface Props {
  status: ResidentStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: () => ({ value: "active" as const, labelKey: "residents.status.active", cssClass: "badge badge-success" }),
})

const { t } = useTranslator()

const translatedStatus = computed(() => t(props.status.labelKey))
const badgeClass = computed(() => props.status.cssClass)
</script>
