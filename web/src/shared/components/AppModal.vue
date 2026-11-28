<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { useLocale } from "@/i18n";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    closeOnBackdrop?: boolean;
    trapFocus?: boolean;
  }>(),
  { closeOnBackdrop: true },
);

const emit = defineEmits<{ (e: "close"): void }>();

const { t } = useLocale();
const dialog = ref<HTMLElement | null>(null);

function close() {
  emit("close");
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close();
  } else if (event.key === "Tab" && props.trapFocus && dialog.value) {
    const focusable = Array.from(dialog.value.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
    ));
    const first = focusable[0];
    const last = focusable.at(-1);
    const active = document.activeElement;
    if (!focusable.some((element) => element === active) || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      window.addEventListener("keydown", onKeydown);
      requestAnimationFrame(() => dialog.value?.focus());
    } else {
      window.removeEventListener("keydown", onKeydown);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
    @click.self="closeOnBackdrop && close()"
  >
    <div
      ref="dialog"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      tabindex="-1"
      class="w-full max-w-lg bg-surface-container-lowest rounded-lg shadow-[var(--shadow-soft-lg)] border border-outline-variant/40 outline-none max-h-[90vh] flex flex-col"
    >
      <div
        v-if="title || $slots.header"
        class="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-outline-variant/40"
      >
        <slot name="header">
          <h2 class="headline-md text-on-surface truncate pr-2">{{ title }}</h2>
        </slot>
        <button
          type="button"
          class="text-on-surface-variant hover:text-on-surface transition-colors rounded-full p-1 flex-shrink-0"
          :aria-label="t('common.actions.close')"
          @click="close"
        >
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div class="px-4 sm:px-6 py-5 overflow-y-auto min-w-0">
        <slot />
      </div>

      <div
        v-if="$slots.footer"
        class="px-4 sm:px-6 py-4 border-t border-outline-variant/40 flex flex-col-reverse sm:flex-row justify-end gap-3"
      >
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>
