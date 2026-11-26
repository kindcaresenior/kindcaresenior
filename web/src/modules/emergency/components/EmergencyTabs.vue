<script setup lang="ts">
import { useLocale } from "@/i18n";

defineProps<{ active: "contacts" | "onCall" }>();

const { t } = useLocale();

const tabs = [
  { id: "contacts", labelKey: "emergency.tabs.contacts", to: { name: "emergency-contacts" } },
  { id: "onCall", labelKey: "emergency.tabs.onCall", to: { name: "on-call-list" } },
] as const;
</script>

<template>
  <nav class="flex gap-1 border-b border-outline-variant/40" :aria-label="t('emergency.tabs.label')">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.id"
      :to="tab.to"
      class="inline-flex min-h-11 items-center px-4 text-sm font-semibold border-b-2 -mb-px transition-colors"
      :class="
        active === tab.id
          ? 'border-primary text-primary'
          : 'border-transparent text-on-surface-variant hover:text-on-surface'
      "
      :aria-current="active === tab.id ? 'page' : undefined"
      :data-test="`tab-${tab.id}`"
    >
      {{ t(tab.labelKey) }}
    </RouterLink>
  </nav>
</template>
