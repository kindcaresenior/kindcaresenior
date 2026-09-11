<script setup lang="ts">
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
  { confirmText: "Confirmar", cancelText: "Cancelar", tone: "danger" },
);

const emit = defineEmits<{ (e: "confirm"): void; (e: "close"): void }>();
</script>

<template>
  <AppModal :open="open" :title="title" @close="emit('close')">
    <p class="body-md text-on-surface-variant">{{ message }}</p>

    <template #footer>
      <button type="button" class="btn-secondary w-full sm:w-auto" data-test="cancel-action" @click="emit('close')">
        {{ cancelText }}
      </button>
      <button
        type="button"
        data-test="confirm-action"
        :class="tone === 'danger' ? 'btn-tertiary w-full sm:w-auto' : 'btn-primary w-full sm:w-auto'"
        @click="emit('confirm')"
      >
        {{ confirmText }}
      </button>
    </template>
  </AppModal>
</template>
