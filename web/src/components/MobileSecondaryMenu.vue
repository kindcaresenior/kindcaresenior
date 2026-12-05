<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabelKey } from "@/shared/composables/usePermission";
import { useRouteAccess } from "@/router/access";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";
import { useLocale } from "@/i18n";
import { NUTRITION_ROUTES } from "@/modules/nutrition/constants";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { t } = useLocale();
// Cada item aparece só para quem abre a rota de destino (`meta.roles`, TASK-735).
const { canAccess } = useRouteAccess();
const { isOpen, close } = useMobileMenu();

const user = computed(() => authStore.user);

const userInitials = computed(() => {
  const name = user.value?.name?.trim() ?? "";
  return (
    name
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
});

const userRoleLabel = computed(() => {
  const roles = user.value?.roles ?? [];
  return roles.length ? t(roleLabelKey(roles[0])) : "";
});

const emergencyActive = computed(() =>
  ["emergency-contacts", "emergency-contact-new", "emergency-contact-edit", "on-call-list"].includes(
    String(route.name ?? ""),
  ),
);
const sosActive = computed(() => route.name === "emergency-sos");
const staffScheduleActive = computed(() => String(route.name ?? "").startsWith("staff-schedule"));
// O registro de hidratação/refeição tem subitem próprio (TASK-737).
const nutritionActive = computed(() =>
  Object.values(NUTRITION_ROUTES).some(
    (name) => name !== NUTRITION_ROUTES.intakeRegister && route.name === name,
  ),
);

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close();
  }
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));

// Close menu on navigation.
watch(
  () => route.fullPath,
  () => {
    close();
  },
);

interface MoreItem {
  /** Sufixo do `data-test` (`more-item-<id>`). */
  id: string;
  labelKey: string;
  icon: string;
  routeName: string;
  active: () => boolean;
  /** Subitem do item anterior (recuado), como na sidebar. */
  nested?: boolean;
}

interface MoreSubgroup {
  id: string;
  headingKey: string;
  items: MoreItem[];
}

interface MoreGroup {
  id: string;
  /** Sem título: o bloco principal, como na sidebar. */
  headingKey?: string;
  entries: Array<MoreItem | MoreSubgroup>;
}

const routeIs = (name: string) => () => route.name === name;
const routeStarts = (prefix: string) => () => String(route.name ?? "").startsWith(prefix);

// Mesma ordem e grupos da sidebar (`AppSidebar`): o que está na barra inferior
// (Início, Residentes, Evoluções, Medicamentos) não se repete aqui.
const MORE_GROUPS: MoreGroup[] = [
  {
    id: "main",
    entries: [
      { id: "nutrition", labelKey: "common.nav.nutrition", icon: "restaurant_menu", routeName: NUTRITION_ROUTES.entry, active: () => nutritionActive.value },
      {
        id: "nutrition-intake",
        labelKey: "common.nav.nutritionIntake",
        icon: "water_drop",
        routeName: NUTRITION_ROUTES.intakeRegister,
        active: routeIs(NUTRITION_ROUTES.intakeRegister),
        nested: true,
      },
      // Escalas de funcionários (TASK-735). A agenda de medicação fica em Medicamentos → "Abrir agenda".
      { id: "scales", labelKey: "common.nav.scales", icon: "calendar_month", routeName: "staff-schedule-list", active: () => staffScheduleActive.value },
      // Atual também nos relatórios internos, como na barra e no breadcrumb.
      {
        id: "reports",
        labelKey: "common.nav.reports",
        icon: "assessment",
        routeName: "reports",
        active: () => routeStarts("reports")() || routeIs("resident-evolution-report")(),
      },
    ],
  },
  {
    id: "administration",
    headingKey: "common.sidebar.administration",
    entries: [
      { id: "facilities", labelKey: "common.nav.facility", icon: "business", routeName: "facilities", active: routeIs("facilities") },
      {
        id: "records",
        headingKey: "common.nav.records",
        items: [
          { id: "funcionarios", labelKey: "common.nav.employees", icon: "person", routeName: "funcionarios-list", active: routeIs("funcionarios-list") },
          { id: "users", labelKey: "common.nav.users", icon: "manage_accounts", routeName: "users", active: routeIs("users") },
          { id: "wings", labelKey: "common.nav.wings", icon: "meeting_room", routeName: "wings", active: routeStarts("wings") },
          { id: "emergency-contacts", labelKey: "common.nav.emergencyContacts", icon: "contact_phone", routeName: "emergency-contacts", active: () => emergencyActive.value },
        ],
      },
      { id: "settings", labelKey: "common.nav.settings", icon: "settings", routeName: "settings", active: routeIs("settings") },
    ],
  },
];

// Cada item aparece só para quem abre a rota; subgrupos e grupos vazios somem.
const visibleGroups = computed(() =>
  MORE_GROUPS.map((group) => ({
    ...group,
    entries: group.entries
      .map((entry) =>
        "items" in entry ? { ...entry, items: entry.items.filter((i) => canAccess(i.routeName)) } : entry,
      )
      .filter((entry) => ("items" in entry ? entry.items.length > 0 : canAccess(entry.routeName))),
  })).filter((group) => group.entries.length > 0),
);

async function handleLogout() {
  close();
  await authStore.logout();
  router.push("/login");
}
</script>

<template>
  <transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-full"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-full"
  >
    <div
      v-if="isOpen"
      id="mobile-secondary-menu"
      class="fixed inset-0 z-50 flex flex-col justify-end md:hidden"
      data-test="more-drawer"
    >
      <!-- Backdrop -->
      <div
        class="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
        data-test="more-drawer-backdrop"
        @click="close"
      />

      <!-- Drawer Content -->
      <div
        class="relative w-full bg-surface-container-lowest rounded-t-2xl shadow-2xl border-t border-outline-variant/30 max-h-[85vh] flex flex-col overflow-hidden z-10"
        style="padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));"
      >
        <!-- Drawer Handle & Header -->
        <div class="p-4 pb-2 border-b border-outline-variant/30 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold shadow-sm"
            >
              {{ userInitials }}
            </div>
            <div class="min-w-0">
              <p class="font-bold text-sm text-on-surface truncate">
                {{ user?.name }}
              </p>
              <p class="text-xs text-on-surface-variant truncate">
                {{ userRoleLabel }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="p-2 rounded-full hover:bg-surface-container text-on-surface-variant transition-colors"
            :aria-label="t('common.mobile.closeMenu')"
            data-test="more-drawer-close"
            @click="close"
          >
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <!-- Drawer Navigation Items -->
        <div class="p-3 overflow-y-auto space-y-1">
          <!-- Emergency / SOS (compact) -->
          <template v-if="canAccess('emergency-sos')">
          <div
            class="px-4 py-3 flex items-center gap-3 rounded-xl"
            :class="{ 'bg-primary/10': sosActive }"
            data-test="sos-row"
          >
            <button
              type="button"
              :aria-label="t('common.mobile.emergencyButton')"
              :title="t('common.mobile.emergencyButton')"
              class="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 active:scale-95 flex flex-col items-center justify-center transition-all shadow-xs group flex-shrink-0"
              :aria-current="sosActive ? 'page' : undefined"
              data-test="sos-button"
              @click="router.push({ name: 'emergency-sos' }); close()"
            >
              <span class="material-symbols-outlined text-xl text-rose-600 animate-pulse">
                emergency
              </span>
              <span
                class="text-[9px] font-bold text-rose-700 tracking-tight leading-none"
              >
                SOS
              </span>
            </button>
            <div class="min-w-0">
              <p class="font-medium text-sm text-on-surface">{{ t("common.mobile.emergency") }}</p>
              <p class="text-xs text-on-surface-variant">{{ t("common.mobile.emergencyButton") }}</p>
            </div>
          </div>

          <div class="my-2 border-t border-outline-variant/30" />
          </template>

          <!-- Grupos como na sidebar (TASK-737); a ordem fica em MORE_GROUPS. -->
          <section
            v-for="(group, index) in visibleGroups"
            :key="group.id"
            class="space-y-1"
            :class="{ 'pt-3 mt-2 border-t border-outline-variant/30': index > 0 }"
            :aria-label="group.headingKey ? t(group.headingKey) : undefined"
            :data-test="`more-group-${group.id}`"
          >
            <h3
              v-if="group.headingKey"
              class="px-4 pb-1 text-xs font-semibold text-outline uppercase tracking-wider"
            >
              {{ t(group.headingKey) }}
            </h3>
            <template v-for="entry in group.entries" :key="entry.id">
              <h4
                v-if="'items' in entry"
                class="px-4 pt-2 pb-1 text-xs font-medium text-on-surface-variant"
                :data-test="`more-subgroup-${entry.id}`"
              >
                {{ t(entry.headingKey) }}
              </h4>
              <button
                v-for="item in 'items' in entry ? entry.items : [entry]"
                :key="item.id"
                type="button"
                class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
                :class="{ 'bg-primary/10 text-primary font-bold': item.active(), 'pl-6': 'items' in entry || item.nested }"
                :aria-current="item.active() ? 'page' : undefined"
                :data-test="`more-item-${item.id}`"
                @click="router.push({ name: item.routeName }); close()"
              >
                <span class="material-symbols-outlined text-primary" aria-hidden="true">{{ item.icon }}</span>
                <span>{{ t(item.labelKey) }}</span>
              </button>
            </template>
          </section>
        </div>

        <!-- Sair: fora da área que rola, sempre visível mesmo em 360×800 (TASK-737) -->
        <div class="px-3 pt-2 border-t border-outline-variant/30 shrink-0" data-test="more-drawer-footer">
          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-error hover:bg-error-container/20 transition-colors"
            data-test="more-item-logout"
            @click="handleLogout"
          >
            <span class="material-symbols-outlined text-error">logout</span>
            <span>{{ t("common.sidebar.logout") }}</span>
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>
