<script setup lang="ts">
import { useLocale } from "@/i18n";
import AppModal from "./AppModal.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    tone?: "danger" | "primary";
  }>(),
  { tone: "danger" },
);

const emit = defineEmits<{ (e: "confirm"): void; (e: "close"): void }>();

// Os textos padrão vêm do catálogo — `withDefaults` não tem acesso ao `t`,
// então a resolução acontece no template quando a prop não é informada.
const { t } = useLocale();
</script>

<template>
  <AppModal :open="open" :title="title" @close="emit('close')">
    <p class="body-md text-on-surface-variant">{{ message }}</p>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" data-test="cancel-action" @click="emit('close')">
        {{ cancelText ?? t("common.actions.cancel") }}
      </button>
      <button
        type="button"
        data-test="confirm-action"
        :class="tone === 'danger' ? 'btn-tertiary w-full sm:w-auto' : 'btn-primary w-full sm:w-auto'"
        @click="emit('confirm')"
      >
        {{ confirmText ?? t("common.actions.confirm") }}
      </button>
    </template>
  </AppModal>
</template>
