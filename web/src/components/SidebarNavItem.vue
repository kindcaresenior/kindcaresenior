<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useLocale } from "@/i18n";
import SidebarFlyout from "./SidebarFlyout.vue";
import SidebarTooltip from "./SidebarTooltip.vue";

// `labelKey` é a chave de tradução (ver `src/i18n/catalogs`). O texto é
// resolvido aqui, com `t()`, para que trocar o idioma reflita no menu sem
// remontar os itens. O identificador do submenu deriva da chave (e não do
// texto traduzido) para não mudar junto com o idioma.
export interface NavSubItem {
  labelKey: string;
  icon: string;
  to: { name: string };
  /** Papéis que podem ver o subitem. Ausente = todos que veem o item pai. */
  roles?: string[];
  /** Outras rotas que também pertencem a este subitem. */
  activeNames?: string[];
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
  /**
   * Outras rotas que também pertencem a este item (ex.: a grade de escala de um
   * funcionário mantém "Escalas" destacado). O `to` já conta.
   */
  activeNames?: string[];
}

const props = defineProps<{ item: NavItem; collapsed?: boolean; subtle?: boolean }>();

const route = useRoute();
const { t } = useLocale();

const label = computed(() => t(props.item.labelKey));

const expanded = ref(false);
const flyoutOpen = ref(false);
const tooltipVisible = ref(false);
const rootEl = ref<HTMLElement | null>(null);
const flyoutRef = ref<InstanceType<typeof SidebarFlyout> | null>(null);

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
  if (props.item.activeNames?.includes(route.name as string)) return true;
  if (props.item.children) {
    return props.item.children.some(isSubItemActive);
  }
  return false;
});

function isSubItemActive(child: NavSubItem): boolean {
  return route.name === child.to.name || !!child.activeNames?.includes(route.name as string);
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

// `:focus-visible` distingue foco por teclado de foco por clique. A checagem
// via `CSS.supports("selector(...)")` evita falsos negativos de ambientes que
// aceitam o seletor mas nunca o casam (jsdom, por exemplo) — nesses casos
// caímos para "qualquer foco", que ainda mostra o tooltip sem quebrar nada.
const focusVisibleSupported = (() => {
  try {
    return (
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("selector(:focus-visible)")
    );
  } catch {
    return false;
  }
})();

function isFocusVisible(event: FocusEvent): boolean {
  if (!focusVisibleSupported) return true;
  const target = event.currentTarget as Element | null;
  if (!target) return false;
  try {
    return target.matches(":focus-visible");
  } catch {
    return true;
  }
}

function showTooltip(): void {
  if (flyoutOpen.value) return;
  tooltipVisible.value = true;
}

function hideTooltip(): void {
  tooltipVisible.value = false;
}

function onFocus(event: FocusEvent): void {
  if (isFocusVisible(event)) showTooltip();
}

function getTriggerEl(): HTMLElement | null {
  return rootEl.value?.querySelector<HTMLElement>("button, a") ?? null;
}

function toggleFlyout(): void {
  flyoutOpen.value = !flyoutOpen.value;
  if (flyoutOpen.value) tooltipVisible.value = false;
}

function closeFlyout(restoreFocus = false): void {
  if (!flyoutOpen.value) return;
  flyoutOpen.value = false;
  if (restoreFocus) getTriggerEl()?.focus();
}

function onDocumentClick(event: MouseEvent): void {
  if (!flyoutOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  // O flyout é teleportado para o `body`, então `rootEl.contains` não basta:
  // cliques dentro do painel também precisam ser ignorados.
  if (rootEl.value?.contains(target)) return;
  if (flyoutRef.value?.panelEl?.contains(target)) return;
  closeFlyout();
}

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;
  tooltipVisible.value = false;
  closeFlyout(true);
}

function onWindowResize(): void {
  closeFlyout();
}

function onMenuScroll(): void {
  closeFlyout();
}

// O flyout é posicionado com `position: fixed` a partir da âncora: se o menu
// rolar (ou a janela mudar de tamanho), a posição ficaria defasada — melhor
// fechar.
const hasOverlay = computed(() => flyoutOpen.value || tooltipVisible.value);

watch(hasOverlay, (open) => {
  if (open) {
    document.addEventListener("click", onDocumentClick, true);
    document.addEventListener("keydown", onDocumentKeydown);
  } else {
    document.removeEventListener("click", onDocumentClick, true);
    document.removeEventListener("keydown", onDocumentKeydown);
  }
});

watch(flyoutOpen, (open) => {
  const menu = document.getElementById("sidebar-menu");
  if (open) {
    window.addEventListener("resize", onWindowResize);
    menu?.addEventListener("scroll", onMenuScroll, { passive: true });
  } else {
    window.removeEventListener("resize", onWindowResize);
    menu?.removeEventListener("scroll", onMenuScroll);
  }
});

watch(() => route.name, () => {
  hideTooltip();
  closeFlyout();
});

watch(isCollapsed, (nowCollapsed) => {
  if (!nowCollapsed) {
    hideTooltip();
    closeFlyout();
  }
});

onUnmounted(() => {
  document.removeEventListener("click", onDocumentClick, true);
  document.removeEventListener("keydown", onDocumentKeydown);
  window.removeEventListener("resize", onWindowResize);
  document.getElementById("sidebar-menu")?.removeEventListener("scroll", onMenuScroll);
});
</script>

<template>
  <li ref="rootEl" class="relative">
    <template v-if="isCollapsed">
      <template v-if="item.children">
        <button
          type="button"
          class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
          :class="railClass"
          :aria-label="label"
          :aria-expanded="flyoutOpen"
          :aria-controls="flyoutOpen ? sectionId : undefined"
          aria-haspopup="menu"
          data-test="nav-parent"
          @click="toggleFlyout"
          @mouseenter="showTooltip"
          @mouseleave="hideTooltip"
          @focus="onFocus"
          @blur="hideTooltip"
        >
          <span
            class="material-symbols-outlined text-2xl"
            :class="{ 'fill-icon': isItemActive }"
            aria-hidden="true"
            >{{ item.icon }}</span
          >
          <span
            v-if="isItemActive"
            class="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-primary rounded-r-full"
            aria-hidden="true"
          ></span>
          <span
            v-else
            class="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-outline"
            aria-hidden="true"
          ></span>
        </button>
        <SidebarFlyout
          ref="flyoutRef"
          :anchor="rootEl"
          :open="flyoutOpen"
          :id="sectionId"
          :items="item.children"
        />
      </template>
      <RouterLink
        v-else-if="item.to"
        :to="item.to"
        :aria-label="label"
        class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
        :class="railClass"
        @mouseenter="showTooltip"
        @mouseleave="hideTooltip"
        @focus="onFocus"
        @blur="hideTooltip"
      >
        <span
          class="material-symbols-outlined text-2xl"
          :class="{ 'fill-icon': isItemActive }"
          aria-hidden="true"
          >{{ item.icon }}</span
        >
        <span
          v-if="isItemActive"
          class="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-primary rounded-r-full"
          aria-hidden="true"
        ></span>
      </RouterLink>
      <button
        v-else
        type="button"
        aria-disabled="true"
        :aria-label="label"
        class="relative group w-12 h-12 rounded-xl flex items-center justify-center transition-all focus-ring shrink-0"
        :class="railClass"
        @mouseenter="showTooltip"
        @mouseleave="hideTooltip"
        @focus="onFocus"
        @blur="hideTooltip"
      >
        <span class="material-symbols-outlined text-2xl" aria-hidden="true">{{
          item.icon
        }}</span>
      </button>

      <SidebarTooltip
        :anchor="rootEl"
        :visible="tooltipVisible && !flyoutOpen"
        :label="label"
        :active="isItemActive"
        :submodule-count="item.children?.length"
      />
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
