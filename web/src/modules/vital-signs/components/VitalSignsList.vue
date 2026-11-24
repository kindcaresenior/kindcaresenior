<script setup lang="ts">
import { useLocale } from "@/i18n";
import { VITAL_SIGN_DISPLAY_ICONS } from "../domain/fields";
import type { VitalSignDisplayItem } from "../domain/display";

withDefaults(
  defineProps<{
    items: VitalSignDisplayItem[];
    /** `chips`: compacto (lista de evoluções); `tiles`: cartões grandes (visão geral). */
    layout?: "chips" | "tiles";
  }>(),
  { layout: "chips" },
);

const { t } = useLocale();
</script>

<template>
  <div
    v-if="layout === 'tiles'"
    class="grid grid-cols-2 md:grid-cols-4 gap-2.5"
    data-purpose="vital-signs-group"
  >
    <div
      v-for="item in items"
      :key="item.key"
      class="bg-surface-container-low/60 border border-outline-variant/20 rounded-xl p-3 flex flex-col items-center justify-center text-center"
      :data-test="`vital-item-${item.key}`"
    >
      <span class="text-[11px] md:text-sm font-semibold text-on-surface-variant mb-1">{{
        t(`vitalSigns.labels.${item.key}`)
      }}</span>
      <span class="text-lg font-black text-primary tracking-tight">{{ item.value }}</span>
      <span v-if="!item.raw" class="text-[10px] md:text-xs text-outline font-medium">{{
        t(`vitalSigns.units.${item.key}`)
      }}</span>
    </div>
  </div>
  <div
    v-else
    class="grid grid-cols-2 sm:grid-cols-4 gap-2"
    data-purpose="vital-signs-group"
  >
    <div
      v-for="item in items"
      :key="item.key"
      class="flex items-center gap-1.5 bg-primary/10 border border-primary/20 px-2.5 py-1.5 rounded-full text-on-primary-fixed min-w-0"
      :data-test="`vital-item-${item.key}`"
    >
      <span class="material-symbols-outlined text-primary text-base shrink-0">{{
        VITAL_SIGN_DISPLAY_ICONS[item.key]
      }}</span>
      <span class="text-xs font-bold truncate min-w-0">
        {{ t(`vitalSigns.abbreviations.${item.key}`) }}: {{ item.value
        }}<template v-if="!item.raw">{{ ` ${t(`vitalSigns.units.${item.key}`)}` }}</template>
      </span>
    </div>
  </div>
</template>
