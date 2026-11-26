<template>
  <div class="relative w-full" ref="rootEl">
    <label v-if="label" :for="inputId" class="block text-sm font-semibold text-on-surface mb-1.5">
      {{ label }}
    </label>

    <div
      class="relative flex items-center gap-2 border-[1.5px] border-outline-variant rounded-[10px] bg-surface px-2.5 transition-colors focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(13,148,136,0.12)]"
    >
      <svg class="w-[18px] h-[18px] text-on-surface-variant flex-shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r="6.5" stroke="currentColor" stroke-width="1.6" />
        <path d="M17 17L13.6 13.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>

      <input
        :id="inputId"
        ref="inputEl"
        v-model="query"
        type="text"
        autocomplete="off"
        :placeholder="placeholder ?? t('common.actions.search') + '…'"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="isOpen"
        :aria-controls="listboxId"
        :aria-activedescendant="activeId"
        class="min-h-11 flex-1 border-none outline-none bg-transparent py-2.5 text-sm text-on-surface min-w-0 placeholder:text-on-surface-variant/60"
        @input="onInput"
        @keydown="onKeydown"
        @focus="onFocus"
      />

      <button
        v-if="query && !loading"
        type="button"
        class="border-none bg-transparent cursor-pointer text-on-surface-variant p-1 rounded-md hover:text-on-surface hover:bg-surface-container-low flex-shrink-0"
        :aria-label="t('common.actions.clear')"
        @click="clear"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </button>

      <span
        v-if="loading"
        class="w-3.5 h-3.5 border-2 border-outline-variant border-t-primary rounded-full animate-[spin_0.6s_linear_infinite] flex-shrink-0"
        aria-hidden="true"
      />
    </div>

    <Transition name="ac-pop">
      <ul
        v-if="isOpen"
        :id="listboxId"
        ref="listEl"
        class="absolute left-0 right-0 top-full mt-1.5 bg-surface-container-lowest border border-outline-variant/40 rounded-xl shadow-[0_10px_25px_-5px_rgba(0,0,0,0.1),0_8px_10px_-6px_rgba(0,0,0,0.06)] py-1.5 z-50 max-h-60 overflow-y-auto list-none m-0"
        role="listbox"
      >
        <li v-if="!loading && filtered.length === 0" class="px-3 py-3 text-on-surface-variant text-sm text-center">
          {{ emptyText ?? t("common.states.noResults") }}
        </li>

        <li
          v-for="(item, index) in filtered"
          :key="getKey(item, index)"
          :id="`${listboxId}-opt-${index}`"
          role="option"
          class="px-3 py-2 flex items-center justify-between cursor-pointer transition-colors rounded-lg mx-1"
          :class="
            index === activeIndex
              ? 'bg-primary/10'
              : 'hover:bg-surface-container-low'
          "
          :aria-selected="index === activeIndex"
          @mousedown.prevent="select(item)"
          @mouseenter="activeIndex = index"
        >
          <slot name="item" :item="item" :query="query" :active="index === activeIndex">
            <span class="text-sm text-on-surface" v-html="highlight(getLabel(item))"></span>
          </slot>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount, nextTick } from "vue";
import { useLocale } from "@/i18n";

type OptionLabel = string | ((item: unknown) => string);
type OptionKey = string | ((item: unknown) => string | number);

interface Props {
  modelValue?: string;
  options?: unknown[] | null;
  search?: ((query: string) => Promise<unknown[]>) | null;
  optionLabel?: OptionLabel | null;
  optionKey?: OptionKey | null;
  placeholder?: string;
  label?: string;
  emptyText?: string;
  debounceMs?: number;
  minChars?: number;
  maxResults?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: null,
  search: null,
  optionLabel: null,
  optionKey: null,
  label: "",
  debounceMs: 200,
  minChars: 1,
  maxResults: 8,
});

const emit = defineEmits<{
  "update:modelValue": [value: string];
  select: [item: unknown];
}>();

const { t } = useLocale();

const uid = Math.random().toString(36).slice(2, 9);
const inputId = `ac-input-${uid}`;
const listboxId = `ac-listbox-${uid}`;

const rootEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const listEl = ref<HTMLElement | null>(null);

const query = ref(props.modelValue);
const isOpen = ref(false);
const loading = ref(false);
const activeIndex = ref(-1);
const results = ref<unknown[]>([]);

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let requestToken = 0;

const activeId = computed(() =>
  activeIndex.value >= 0 ? `${listboxId}-opt-${activeIndex.value}` : undefined,
);

function getLabel(item: unknown): string {
  if (typeof props.optionLabel === "function") return props.optionLabel(item);
  if (item && typeof item === "object") {
    if (typeof props.optionLabel === "string") {
      return String((item as Record<string, unknown>)[props.optionLabel] ?? "");
    }
    const obj = item as Record<string, unknown>;
    if (typeof obj.name === "string") return obj.name;
    if (typeof obj.label === "string") return obj.label;
    if (typeof obj.title === "string") return obj.title;
  }
  return typeof item === "string" ? item : String(item ?? "");
}

function getKey(item: unknown, index: number): string | number {
  if (typeof props.optionKey === "function") return props.optionKey(item);
  if (typeof props.optionKey === "string" && item && typeof item === "object") {
    return (item as Record<string, unknown>)[props.optionKey] as string | number;
  }
  return `${getLabel(item)}-${index}`;
}

const filtered = computed(() => {
  if (props.search) return results.value.slice(0, props.maxResults);
  const list = props.options ?? [];
  const q = query.value.trim().toLowerCase();
  if (!q) return [];
  return list
    .filter((item) => getLabel(item).toLowerCase().includes(q))
    .slice(0, props.maxResults);
});

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlight(text: string): string {
  const q = query.value.trim();
  if (!q) return text;
  const re = new RegExp(`(${escapeRegExp(q)})`, "ig");
  return text.replace(re, "<mark>$1</mark>");
}

function openIfPossible(): void {
  if (query.value.trim().length >= props.minChars) isOpen.value = true;
}

async function runAsyncSearch(): Promise<void> {
  const q = query.value.trim();
  if (!props.search || q.length < props.minChars) {
    results.value = [];
    return;
  }
  const token = ++requestToken;
  loading.value = true;
  try {
    const data = await props.search(q);
    if (token === requestToken) results.value = Array.isArray(data) ? data : [];
  } catch {
    if (token === requestToken) results.value = [];
  } finally {
    if (token === requestToken) loading.value = false;
  }
}

// Drops the current options and any pending or in-flight query, so options
// from an earlier text can never be selected after the text changes.
function cancelPendingSearch(): void {
  clearTimeout(debounceTimer as ReturnType<typeof setTimeout>);
  requestToken++;
  results.value = [];
  loading.value = false;
}

async function refresh(): Promise<void> {
  openIfPossible();
  await runAsyncSearch();
}

defineExpose({ refresh });

function onInput(): void {
  emit("update:modelValue", query.value);
  activeIndex.value = -1;
  openIfPossible();

  if (props.search) {
    cancelPendingSearch();
    if (query.value.trim().length < props.minChars) return;
    loading.value = true;
    debounceTimer = setTimeout(runAsyncSearch, props.debounceMs);
  }
}

function onFocus(): void {
  openIfPossible();
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (!isOpen.value) {
      openIfPossible();
      return;
    }
    activeIndex.value = Math.min(activeIndex.value + 1, filtered.value.length - 1);
    scrollActiveIntoView();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
    scrollActiveIntoView();
  } else if (e.key === "Enter") {
    if (isOpen.value && activeIndex.value >= 0) {
      e.preventDefault();
      select(filtered.value[activeIndex.value]);
    }
  } else if (e.key === "Escape") {
    isOpen.value = false;
    activeIndex.value = -1;
  }
}

function scrollActiveIntoView(): void {
  nextTick(() => {
    const list = listEl.value;
    if (!list) return;
    const el = list.querySelector(`#${listboxId}-opt-${activeIndex.value}`);
    if (el) el.scrollIntoView({ block: "nearest" });
  });
}

function select(item: unknown): void {
  if (!item) return;
  query.value = getLabel(item);
  emit("update:modelValue", getLabel(item));
  emit("select", item);
  isOpen.value = false;
  activeIndex.value = -1;
  inputEl.value?.focus();
}

function clear(): void {
  query.value = "";
  cancelPendingSearch();
  emit("update:modelValue", "");
  isOpen.value = false;
  activeIndex.value = -1;
  inputEl.value?.focus();
}

function onClickOutside(e: MouseEvent): void {
  if (rootEl.value && !rootEl.value.contains(e.target as Node)) {
    isOpen.value = false;
    activeIndex.value = -1;
  }
}

document.addEventListener("mousedown", onClickOutside);
onBeforeUnmount(() => {
  document.removeEventListener("mousedown", onClickOutside);
  clearTimeout(debounceTimer as ReturnType<typeof setTimeout>);
});

watch(
  () => props.modelValue,
  (val) => {
    if (val !== query.value) query.value = val;
  },
);
</script>

<style scoped>
.ac-pop-enter-active,
.ac-pop-leave-active {
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}
.ac-pop-enter-from,
.ac-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .ac-pop-enter-active,
  .ac-pop-leave-active {
    transition: none;
  }
}
</style>
