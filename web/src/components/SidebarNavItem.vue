<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useLocale } from "@/i18n";

// `labelKey` é a chave de tradução (ver `src/i18n/catalogs`). O texto é
// resolvido aqui, com `t()`, para que trocar o idioma reflita no menu sem
// remontar os itens. O identificador do submenu deriva da chave (e não do
// texto traduzido) para não mudar junto com o idioma.
export interface NavSubItem {
  labelKey: string;
  icon: string;
  to: { name: string };
}

export interface NavItem {
  labelKey: string;
  icon: string;
  to?: { name: string } | null;
  children?: NavSubItem[];
  /**
   * Papéis (valores do enum `UserRole`, em inglês) que podem ver este item.
   * Ausente = visível para todos. A autorização real continua no backend —
   * aqui é só conveniência de UI (TASK-312).
   */
  roles?: string[];
}

const props = defineProps<{ item: NavItem; collapsed?: boolean; subtle?: boolean }>();

const route = useRoute();
const { t } = useLocale();

const label = computed(() => t(props.item.labelKey));

const expanded = ref(false);
const flyoutOpen = ref(false);
const rootEl = ref<HTMLElement | null>(null);
const flyoutButton = ref<HTMLElement | null>(null);

// O id do submenu deriva do ÚLTIMO segmento da chave de tradução
// ("common.nav.medications" → "medications"): estável entre idiomas e
// independente do texto exibido.
const sectionId = computed(() => {
  const slug = props.item.labelKey.split(".").pop() ?? props.item.labelKey;
  return `sidebar-submenu-${slug.toLowerCase()}`;
});

const MEDICATION_ROUTES = new Set([
  "medications-hub",
  "medications-schedule",
  "medications-pharmacy",
  "medication-new",
  "medication-edit",
  "medication-schedule-new",
  "medication-schedule-edit",
]);

const isMedicationModuleActive = computed(() =>
  MEDICATION_ROUTES.has(route.name as string),
);

const isExpanded = computed(() => {
  if (
    props.item.children &&
    props.item.labelKey === "common.nav.medications" &&
    isMedicationModuleActive.value
  ) {
    return true;
  }
  return expanded.value;
});

function toggleExpand() {
  expanded.value = !expanded.value;
}

const isItemActive = computed(() => {
  if (props.item.to && route.name === props.item.to.name) return true;
  if (props.item.children) {
    return props.item.children.some((child) => route.name === child.to.name);
  }
  return false;
});

function isSubItemActive(child: NavSubItem): boolean {
  return route.name === child.to.name;
}

const isCollapsed = computed(() => props.collapsed === true);

const railClass = computed(() => {
  if (isItemActive.value) {
    return "bg-primary/10 text-primary ring-1 ring-primary/30 font-medium shadow-sm";
  }
  if (props.subtle) {
    return "text-outline hover:text-primary hover:bg-surface-container";
  }
  return "text-on-surface-variant hover:text-primary hover:bg-surface-container";
});

function toggleFlyout() {
  flyoutOpen.value = !flyoutOpen.value;
  if (flyoutOpen.value) {
    void nextTick(() => flyoutButton.value?.focus());
  }
}

function closeFlyout(restoreFocus = false) {
  if (!flyoutOpen.value) return;
  flyoutOpen.value = false;
  if (restoreFocus) flyoutButton.value?.focus();
}

function onDocumentClick(event: MouseEvent) {
  if (!rootEl.value?.contains(event.target as Node)) closeFlyout();
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") closeFlyout(true);
}

watch(flyoutOpen, (open) => {
  if (open) {
    document.addEventListener("click", onDocumentClick, true);
    document.addEventListener("keydown", onDocumentKeydown);
  } else {
    document.removeEventListener("click", onDocumentClick, true);
    document.removeEventListener("keydown", onDocumentKeydown);
  }
});

watch(() => route.name, () => closeFlyout());

watch(isCollapsed, (nowCollapsed) => {
  if (!nowCollapsed) closeFlyout();
});

onUnmounted(() => {
  document.removeEventListener("click", onDocumentClick, true);
  document.removeEventListener("keydown", onDocumentKeydown);
});
</script>

<template>
  <li ref="rootEl" class="relative">
    <template v-if="isCollapsed">
      <template v-if="item.children">
        <button
          ref="flyoutButton"
          type="button"
          class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
          :class="railClass"
          :aria-label="label"
          :aria-expanded="flyoutOpen"
          :aria-controls="flyoutOpen ? sectionId : undefined"
          data-test="nav-parent"
          @click="toggleFlyout"
        >
          <span
            class="material-symbols-outlined text-2xl"
            :class="{ 'fill-icon': isItemActive }"
            aria-hidden="true"
            >{{ item.icon }}</span
          >
          <span
            v-if="isItemActive"
            class="absolute -left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-primary rounded-r-full"
            aria-hidden="true"
          ></span>
          <span
            v-else
            class="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-outline"
            aria-hidden="true"
          ></span>
          <span
            v-if="!flyoutOpen"
            class="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
            aria-hidden="true"
          >
            {{ label }}
            <span v-if="isItemActive" class="text-inverse-primary font-normal">{{
              t("common.nav.activeSuffix")
            }}</span>
            <span v-else class="text-[10px] text-outline">{{
              t("common.nav.submodules", { count: item.children.length })
            }}</span>
          </span>
        </button>
        <ul
          v-if="flyoutOpen"
          :id="sectionId"
          class="absolute left-full top-0 ml-3 min-w-52 bg-surface-container-lowest border border-outline-variant/40 rounded-xl shadow-soft-lg py-2 z-50"
        >
          <li v-for="child in item.children" :key="child.labelKey">
            <RouterLink
              :to="child.to"
              class="flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold transition-colors"
              :class="
                isSubItemActive(child)
                  ? 'text-primary bg-primary/5'
                  : 'text-on-surface-variant hover:text-primary hover:bg-primary/5'
              "
            >
              <span class="material-symbols-outlined text-base" aria-hidden="true">{{
                child.icon
              }}</span>
              <span>{{ t(child.labelKey) }}</span>
            </RouterLink>
          </li>
        </ul>
      </template>
      <RouterLink
        v-else-if="item.to"
        :to="item.to"
        :aria-label="label"
        class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
        :class="railClass"
      >
        <span
          class="material-symbols-outlined text-2xl"
          :class="{ 'fill-icon': isItemActive }"
          aria-hidden="true"
          >{{ item.icon }}</span
        >
        <span
          v-if="isItemActive"
          class="absolute -left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-primary rounded-r-full"
          aria-hidden="true"
        ></span>
        <span
          class="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
          aria-hidden="true"
        >
          {{ label
          }}<span v-if="isItemActive" class="text-inverse-primary font-normal">
            {{ t("common.nav.activeSuffix") }}</span
          >
        </span>
      </RouterLink>
      <button
        v-else
        type="button"
        aria-disabled="true"
        :aria-label="label"
        class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
        :class="railClass"
      >
        <span class="material-symbols-outlined text-2xl" aria-hidden="true">{{
          item.icon
        }}</span>
        <span
          class="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
          aria-hidden="true"
          >{{ label }}</span
        >
      </button>
    </template>
    <template v-else>
      <template v-if="item.children">
        <button
          type="button"
          class="w-full text-left flex items-center justify-between px-4 py-3 rounded-lg font-label label-md cursor-pointer transition-colors"
          :class="
            isItemActive
              ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary'
              : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
          "
          data-test="nav-parent"
          :aria-expanded="isExpanded"
          :aria-controls="isExpanded ? sectionId : undefined"
          @click="toggleExpand"
        >
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined">{{ item.icon }}</span>
            <span>{{ label }}</span>
          </div>
          <span
            class="material-symbols-outlined text-lg transition-transform"
            :class="{ 'rotate-180': isExpanded }"
            >expand_more</span
          >
        </button>
        <ul
          v-if="isExpanded"
          :id="sectionId"
          class="mt-1.5 ml-4 pl-3.5 border-l-2 border-outline-variant/40 space-y-1"
        >
          <li v-for="child in item.children" :key="child.labelKey">
            <RouterLink
              :to="child.to"
              class="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors"
              :class="
                isSubItemActive(child)
                  ? 'text-primary bg-primary/5'
                  : 'text-on-surface-variant hover:text-primary hover:bg-primary/5'
              "
            >
              <div class="flex items-center gap-2.5">
                <span class="material-symbols-outlined text-base">{{ child.icon }}</span>
                <span>{{ t(child.labelKey) }}</span>
              </div>
              <span
                v-if="isSubItemActive(child)"
                class="w-1.5 h-1.5 rounded-full bg-primary"
              ></span>
            </RouterLink>
          </li>
        </ul>
      </template>
      <RouterLink
        v-else-if="item.to"
        :to="item.to"
        class="flex items-center gap-3 px-4 py-3 rounded-lg font-label label-md transition-colors"
        :class="
          isItemActive
            ? 'bg-primary text-on-primary shadow-sm'
            : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
        "
      >
        <span class="material-symbols-outlined" :class="{ 'fill-icon': isItemActive }">{{
          item.icon
        }}</span>
        {{ label }}
      </RouterLink>
      <a
        v-else
        href="#"
        @click.prevent
        class="flex items-center gap-3 px-4 py-3 rounded-lg font-label label-md text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
      >
        <span class="material-symbols-outlined">{{ item.icon }}</span>
        {{ label }}
      </a>
    </template>
  </li>
</template>
