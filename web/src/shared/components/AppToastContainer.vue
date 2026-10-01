<script setup lang="ts">
import { useToast, type ToastType } from "@/shared/composables/useToast";
import { useLocale } from "@/i18n";

const { toasts, dismiss } = useToast();
const { t } = useLocale();

function iconFor(type: ToastType): string {
  if (type === "success") return "check_circle";
  if (type === "error") return "error";
  return "info";
}

function toneFor(type: ToastType): string {
  if (type === "success")
    return "bg-primary-container text-on-primary-container";
  if (type === "error")
    return "bg-error-container text-on-error-container";
  return "bg-surface-container-high text-on-surface";
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        role="status"
        class="flex items-center gap-3 px-4 py-3 rounded-lg shadow-[var(--shadow-soft)]"
        :class="toneFor(toast.type)"
      >
        <span class="material-symbols-outlined">{{ iconFor(toast.type) }}</span>
        <span class="flex-1 body-sm">{{ toast.message }}</span>
        <button
          type="button"
          class="rounded-full p-0.5 hover:bg-black/10 transition-colors"
          :aria-label="t('common.actions.close')"
          @click="dismiss(toast.id)"
        >
          <span class="material-symbols-outlined text-base">close</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>
