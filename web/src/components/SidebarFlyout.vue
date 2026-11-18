<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useLocale } from "@/i18n";
import { useAnchoredFloating } from "@/shared/composables/useAnchoredFloating";
import type { NavSubItem } from "./SidebarNavItem.vue";

// Flyout de submenu da sidebar colapsada. Como o tooltip, é teleportado para
// o `body` e posicionado com `position: fixed`, então não sofre o clipping
// horizontal do `#sidebar-menu`.
//
// A abertura/fechamento (clique fora, Escape, scroll, resize, rota) é
// controlada pelo `SidebarNavItem`, que é dono do estado. Este componente
// cuida apenas da renderização, do posicionamento e do foco inicial.
const props = defineProps<{
  anchor: HTMLElement | null;
  open: boolean;
  id: string;
  items: NavSubItem[];
}>();

const route = useRoute();
const { t } = useLocale();

const panelEl = ref<HTMLElement | null>(null);
const { style, update } = useAnchoredFloating(() => props.anchor, panelEl);

function isActive(child: NavSubItem): boolean {
  return route.name === child.to.name || !!child.activeNames?.includes(route.name as string);
}

// Ao abrir, leva o foco para o primeiro item — assim o flyout é alcançável
// por teclado (Tab/Enter no botão pai), sem depender da ordem do `Teleport`.
function focusFirstItem(): void {
  panelEl.value?.querySelector<HTMLElement>("a, button")?.focus();
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    await nextTick();
    update();
    focusFirstItem();
  },
  { immediate: true },
);

defineExpose({ panelEl });
</script>

<template>
  <Teleport to="body">
    <ul
      v-if="open"
      :id="id"
      ref="panelEl"
      data-test="nav-flyout"
      role="menu"
      class="fixed z-[100] min-w-52 bg-surface-container-lowest border border-outline-variant/40 rounded-xl shadow-soft-lg py-2"
      :style="style"
    >
      <li v-for="child in items" :key="child.labelKey" role="none">
        <RouterLink
          :to="child.to"
          role="menuitem"
          class="flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold transition-colors motion-reduce:transition-none"
          :class="
            isActive(child)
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
  </Teleport>
</template>
