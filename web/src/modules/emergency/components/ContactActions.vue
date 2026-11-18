<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { telHref, whatsappHref } from "../domain";

const props = defineProps<{
  name: string;
  phone: string;
  whatsapp: string | null;
}>();

const { t } = useLocale();
const whatsappLink = computed(() => whatsappHref(props.whatsapp));
</script>

<template>
  <div class="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
    <a
      :href="telHref(phone)"
      class="btn-tertiary"
      :class="{ 'min-[400px]:col-span-2': !whatsappLink }"
      :aria-label="t('emergency.actions.callName', { name })"
      data-test="call"
    >
      <span class="material-symbols-outlined" aria-hidden="true">call</span>
      {{ t("emergency.actions.call") }}
    </a>
    <a
      v-if="whatsappLink"
      :href="whatsappLink"
      target="_blank"
      rel="noopener noreferrer"
      class="btn-primary"
      :aria-label="t('emergency.actions.whatsappName', { name })"
      data-test="whatsapp"
    >
      <span class="material-symbols-outlined" aria-hidden="true">chat</span>
      {{ t("emergency.actions.whatsapp") }}
    </a>
  </div>
</template>
