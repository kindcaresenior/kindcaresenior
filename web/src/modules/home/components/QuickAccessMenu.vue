<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import type { RouteLocationRaw } from "vue-router";
import { useLocale } from "@/i18n";
import { useRouteAccess } from "@/router/access";
import { INTAKE_KIND_QUERY, NUTRITION_ROUTES } from "@/modules/nutrition/constants";

// "Acesso rápido" do dashboard (TASK-779): atalhos de navegação, sem substituir
// o menu lateral nem a barra inferior. Cada item aparece só para quem abre a
// rota (`meta.roles`); sem nenhum item, o componente não renderiza nada.
// O cadastro de residente fica por último, separado dos atalhos da rotina
// (TASK-780).
// Teclado no padrão Menu Button da W3C: Enter/Espaço/setas abrem, setas,
// Home e End navegam, Esc fecha e volta ao botão, Tab sai e fecha.
const { t } = useLocale();
const { canAccess } = useRouteAccess();

interface QuickAccessItem {
  id: string;
  labelKey: string;
  icon: string;
  routeName: string;
  to: RouteLocationRaw;
  // Administrative action, after a separator (TASK-780).
  admin?: boolean;
}

const ALL_ITEMS: QuickAccessItem[] = [
  { id: "evolutions", labelKey: "common.nav.dailyEvolution", icon: "assignment", routeName: "daily-evolution", to: { name: "daily-evolution" } },
  { id: "medications", labelKey: "common.nav.medicationsSchedule", icon: "medication", routeName: "medications-schedule", to: { name: "medications-schedule" } },
  {
    id: "meal",
    labelKey: "home.dashboard.quickAccess.meal",
    icon: "restaurant",
    routeName: NUTRITION_ROUTES.intakeRegister,
    to: { name: NUTRITION_ROUTES.intakeRegister, query: { [INTAKE_KIND_QUERY]: "meal" } },
  },
  {
    id: "hydration",
    labelKey: "home.dashboard.quickAccess.hydration",
    icon: "water_drop",
    routeName: NUTRITION_ROUTES.intakeRegister,
    to: { name: NUTRITION_ROUTES.intakeRegister, query: { [INTAKE_KIND_QUERY]: "hydration" } },
  },
  {
    id: "new-resident",
    labelKey: "home.dashboard.quickAccess.newResident",
    icon: "person_add",
    routeName: "resident-new",
    to: { name: "resident-new" },
    admin: true,
  },
];

const items = computed(() => ALL_ITEMS.filter((item) => canAccess(item.routeName)));
const routineItems = computed(() => items.value.filter((item) => !item.admin));
const adminItems = computed(() => items.value.filter((item) => item.admin));

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const list = ref<HTMLElement | null>(null);
const menuId = "quick-access-menu";

function menuItems(): HTMLElement[] {
  return Array.from(list.value?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []);
}

async function openMenu(focus: "first" | "last" = "first") {
  open.value = true;
  await nextTick();
  const all = menuItems();
  (focus === "first" ? all[0] : all[all.length - 1])?.focus();
}

function closeMenu(restoreFocus: boolean) {
  open.value = false;
  if (restoreFocus) button.value?.focus();
}

function toggle() {
  if (open.value) closeMenu(true);
  else void openMenu();
}

function onButtonKeydown(event: KeyboardEvent) {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    void openMenu(event.key === "ArrowDown" ? "first" : "last");
  }
}

function onMenuKeydown(event: KeyboardEvent) {
  const all = menuItems();
  const at = all.indexOf(document.activeElement as HTMLElement);
  switch (event.key) {
    case "Escape":
      event.preventDefault();
      closeMenu(true);
      return;
    case "ArrowDown":
      event.preventDefault();
      all[(at + 1) % all.length]?.focus();
      return;
    case "ArrowUp":
      event.preventDefault();
      all[(at - 1 + all.length) % all.length]?.focus();
      return;
    case "Home":
      event.preventDefault();
      all[0]?.focus();
      return;
    case "End":
      event.preventDefault();
      all[all.length - 1]?.focus();
      return;
    case "Tab":
      // Shift+Tab goes back to the button, the previous stop on the page.
      // Tab lets the browser move on: the menu closes on `focusout`.
      if (event.shiftKey) {
        event.preventDefault();
        closeMenu(true);
      }
  }
}

// Focus left the component (Tab, or a click on something focusable).
function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (open.value && next && !root.value?.contains(next)) closeMenu(false);
}

// A click outside closes the menu, even on something that takes no focus.
function onDocumentPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) closeMenu(false);
}

watch(open, (isOpen) => {
  if (isOpen) document.addEventListener("pointerdown", onDocumentPointerDown);
  else document.removeEventListener("pointerdown", onDocumentPointerDown);
});

onBeforeUnmount(() => document.removeEventListener("pointerdown", onDocumentPointerDown));
</script>

<template>
  <div v-if="items.length" ref="root" class="relative" data-test="quick-access" @focusout="onFocusOut">
    <button
      ref="button"
      type="button"
      class="btn-secondary min-h-11 min-w-11 justify-center px-3 md:px-4"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="menuId"
      data-test="quick-access-button"
      @click="toggle"
      @keydown="onButtonKeydown"
    >
      <span class="material-symbols-outlined" aria-hidden="true">bolt</span>
      <span>{{ t("home.dashboard.quickAccess.label") }}</span>
    </button>

    <ul
      v-show="open"
      :id="menuId"
      ref="list"
      role="menu"
      :aria-label="t('home.dashboard.quickAccess.label')"
      class="absolute left-0 md:left-auto md:right-0 top-full z-40 mt-2 min-w-56 list-none m-0 p-1 rounded-md border border-outline-variant/40 bg-surface-container-lowest shadow-soft-lg"
      data-test="quick-access-menu"
      @keydown="onMenuKeydown"
    >
      <li v-for="item in routineItems" :key="item.id" role="none">
        <RouterLink
          :to="item.to"
          role="menuitem"
          tabindex="-1"
          class="flex min-h-11 items-center gap-3 rounded-sm px-3 text-on-surface hover:bg-surface-container-low focus:bg-surface-container-low focus:outline-none"
          :data-test="`quick-access-${item.id}`"
          @click="closeMenu(false)"
        >
          <span class="material-symbols-outlined text-primary" aria-hidden="true">{{ item.icon }}</span>
          <span class="body-md">{{ t(item.labelKey) }}</span>
        </RouterLink>
      </li>
      <li
        v-if="routineItems.length && adminItems.length"
        role="separator"
        class="my-1 border-t border-outline-variant/40"
        data-test="quick-access-separator"
      />
      <li v-for="item in adminItems" :key="item.id" role="none">
        <RouterLink
          :to="item.to"
          role="menuitem"
          tabindex="-1"
          class="flex min-h-11 items-center gap-3 rounded-sm px-3 text-on-surface hover:bg-surface-container-low focus:bg-surface-container-low focus:outline-none"
          :data-test="`quick-access-${item.id}`"
          @click="closeMenu(false)"
        >
          <span class="material-symbols-outlined text-primary" aria-hidden="true">{{ item.icon }}</span>
          <span class="body-md">{{ t(item.labelKey) }}</span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
