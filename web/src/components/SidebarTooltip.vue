<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import { useAnchoredFloating } from "@/shared/composables/useAnchoredFloating";

// Tooltip da sidebar colapsada. Renderizado via `<Teleport to="body">` e
// posicionado com `position: fixed` a partir da âncora, para não ser cortado
// pelo `overflow-y-auto` do `#sidebar-menu`.
//
// O `aria-label` do botão/link já anuncia o item; o tooltip é puramente
// visual e por isso permanece `aria-hidden`.
const props = defineProps<{
  anchor: HTMLElement | null;
  visible: boolean;
  label: string;
  active?: boolean;
  submoduleCount?: number;
}>();

const { t } = useLocale();
const panelEl = ref<HTMLElement | null>(null);
const { style, update } = useAnchoredFloating(() => props.anchor, panelEl, {
  align: "center",
});

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) return;
    // Aguarda o painel existir no DOM para medir a altura antes de posicionar.
    await nextTick();
    update();
  },
  { immediate: true },
);
</script>

<template>
  <Teleport to="body">
    <span
      v-if="visible"
      ref="panelEl"
      data-test="nav-tooltip"
      class="fixed z-[100] px-2.5 py-1.5 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md whitespace-nowrap pointer-events-none"
      :style="style"
      aria-hidden="true"
    >
      {{ label }}
      <span v-if="active" class="text-inverse-primary font-normal">{{
        t("common.nav.activeSuffix")
      }}</span>
      <span v-else-if="submoduleCount" class="text-[10px] text-outline">{{
        t("common.nav.submodules", { count: submoduleCount })
      }}</span>
    </span>
  </Teleport>
</template>
