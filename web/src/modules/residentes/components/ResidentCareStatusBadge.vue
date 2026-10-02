<template>
  <span class="badge" :class="badgeClass">
    {{ translatedStatus }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { useTranslator } from "@/i18n"
import type { ResidentCareStatus } from "../domain"

interface Props {
  status: ResidentCareStatus
}

const props = withDefaults(defineProps<Props>(), {
  status: () => ({ value: "stable" as const, labelKey: "residents.careStatus.stable", cssClass: "badge badge-success" }),
})

const { t } = useTranslator()

const translatedStatus = computed(() => t(props.status.labelKey))
const badgeClass = computed(() => props.status.cssClass)
</script>