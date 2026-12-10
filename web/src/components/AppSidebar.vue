<script setup lang="ts">
import BrandMark from "@/components/BrandMark.vue";
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabelKey } from "@/shared/composables/usePermission";
import { useRouteAccess } from "@/router/access";
import { useLocale } from "@/i18n";
import { NUTRITION_ROUTES } from "@/modules/nutrition/constants";
import SidebarNavItem, { type NavItem } from "./SidebarNavItem.vue";

const router = useRouter();
const authStore = useAuthStore();
// Itens visíveis só para quem abre a rota de destino (`meta.roles`, TASK-735).
const { canAccess } = useRouteAccess();
const { t } = useLocale();

const collapsed = ref(localStorage.getItem("sidebar-collapsed") !== "false");

const user = computed(() => authStore.user);
const canViewEmergency = computed(() => canAccess("emergency-sos"));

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

const toggleLabel = computed(() =>
  t(collapsed.value ? "common.sidebar.expand" : "common.sidebar.collapse"),
);

function toggleCollapsed() {
  collapsed.value = !collapsed.value;
  localStorage.setItem("sidebar-collapsed", String(collapsed.value));
}

const nav: NavItem[] = [
  { labelKey: "common.nav.dashboard", icon: "dashboard", to: { name: "dashboard" } },
  { labelKey: "common.nav.residents", icon: "groups", to: { name: "resident-list" } },
  { labelKey: "common.nav.dailyEvolution", icon: "assignment", to: { name: "daily-evolution" } },
  {
    labelKey: "common.nav.medications",
    icon: "medication",
    to: { name: "medications-hub" },
    children: [
      {
        labelKey: "common.nav.medicationsOverview",
        icon: "dashboard",
        to: { name: "medications-hub" },
      },
      {
        labelKey: "common.nav.medicationsSchedule",
        icon: "schedule",
        to: { name: "medications-schedule" },
      },
      {
        labelKey: "common.nav.pharmacy",
        icon: "inventory_2",
        to: { name: "medications-pharmacy" },
      },
      {
        labelKey: "common.nav.medicationsStorage",
        icon: "shelves",
        to: { name: "storage-locations" },
      },
    ],
  },
  {
    labelKey: "common.nav.nutrition",
    icon: "restaurant_menu",
    to: { name: NUTRITION_ROUTES.entry },
    activeNames: Object.values(NUTRITION_ROUTES),
    // TASK-737: registro de hidratação/refeição como subitem, igual ao "Mais".
    // Quem não abre o registro (cozinha) fica só com Visão Geral, e o grupo
    // vira um link simples (ver `visibleItems`).
    children: [
      {
        labelKey: "common.nav.nutritionOverview",
        icon: "dashboard",
        to: { name: NUTRITION_ROUTES.entry },
        activeNames: Object.values(NUTRITION_ROUTES).filter((n) => n !== NUTRITION_ROUTES.intakeRegister),
      },
      {
        labelKey: "common.nav.nutritionIntake",
        icon: "water_drop",
        to: { name: NUTRITION_ROUTES.intakeRegister },
      },
    ],
  },
  // Escalas de funcionários (TASK-703): lista de profissionais e, a partir
  // dela, a grade semanal de cada um.
  {
    labelKey: "common.nav.scales",
    icon: "calendar_month",
    to: { name: "staff-schedule-list" },
    activeNames: ["staff-schedule"],
  },
  // Relatórios (TASK-312). A autorização real continua no backend.
  { labelKey: "common.nav.reports", icon: "assessment", to: { name: "reports" } },
];

// Filtra itens e subitens pela rota de destino: só aparece o que o usuário abre.
const visibleNav = computed(() => visibleItems(nav));
const visibleAdminNav = computed(() => visibleItems(adminNav));

function visibleItems(items: NavItem[]): NavItem[] {
  return items
    .filter(canOpen)
    .map((item) => (item.children ? { ...item, children: item.children.filter(canOpen) } : item))
    // Um grupo com rota própria e um só subitem visível vira link simples.
    .map((item) => (item.to && item.children?.length === 1 ? { ...item, children: undefined } : item))
    // Um grupo sem nenhum subitem visível não leva a lugar nenhum.
    .filter((item) => !item.children || item.children.length > 0);
}

// Um grupo sem rota própria (`to: null`) depende só dos subitens.
function canOpen(item: Pick<NavItem, "to">): boolean {
  return !item.to || canAccess(item.to.name);
}

const adminNav: NavItem[] = [
  { labelKey: "common.nav.facility", icon: "business", to: { name: "facilities" } },
  {
    labelKey: "common.nav.records",
    icon: "folder",
    to: null,
    children: [
      // TODO: rota 'rooms' será criada pela tarefa de quartos.
      { labelKey: "common.nav.employees", icon: "person", to: { name: "funcionarios-list" } },
      { labelKey: "common.nav.users", icon: "manage_accounts", to: { name: "users" } },
      {
        labelKey: "common.nav.wings",
        icon: "meeting_room",
        to: { name: "wings" },
        activeNames: ["wings-new", "wings-edit"],
      },
      // Contatos de emergência e lista de plantão (TASK-706).
      {
        labelKey: "common.nav.emergencyContacts",
        icon: "contact_phone",
        to: { name: "emergency-contacts" },
        activeNames: ["emergency-contact-new", "emergency-contact-edit", "on-call-list"],
      },
    ],
  },
  // Everyone: the language preference lives there (global parameters are admin-only).
  { labelKey: "common.nav.settings", icon: "settings", to: { name: "settings" } },
];

async function handleLogout() {
  await authStore.logout();
  router.push("/login");
}
</script>

<template>
  <nav
    class="app-sidebar hidden md:flex flex-col h-screen sticky top-0 border-r border-outline-variant/30 flex-shrink-0 z-40 select-none transition-all duration-300"
    :class="
      collapsed
        ? 'w-20 items-center bg-surface-container-lowest shadow-[2px_0_12px_rgba(0,0,0,0.02)]'
        : 'w-64 bg-surface-container-low shadow-sm'
    "
    :aria-label="t('common.sidebar.mainMenu')"
  >
    <!-- Modo colapsado: marca + alternador -->
    <div v-if="collapsed" class="flex flex-col items-center gap-3 w-full px-2 pt-4">
      <div
        class="relative group p-1.5 rounded-xl flex items-center justify-center text-primary hover:bg-primary/10 transition-colors"
        :title="t('common.brand')"
      >
        <BrandMark class="w-9 h-9" />
        <span class="sr-only">{{ t("common.brand") }}</span>
        <span
          class="absolute left-full ml-3 px-2.5 py-1 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50 whitespace-nowrap"
          aria-hidden="true"
          >{{ t("common.brand") }}</span
        >
      </div>
      <button
        type="button"
        data-test="sidebar-toggle"
        class="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-primary hover:bg-surface-container transition-colors focus-ring"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        aria-controls="sidebar-menu"
        :aria-expanded="!collapsed"
        @click="toggleCollapsed"
      >
        <span class="material-symbols-outlined text-[20px]" aria-hidden="true"
          >keyboard_double_arrow_right</span
        >
      </button>
      <div class="w-8 h-px bg-outline-variant/60 mt-1"></div>
    </div>

    <!-- Modo expandido: marca + alternador -->
    <div v-else class="h-16 pl-5 pr-3 flex items-center gap-2 shrink-0">
      <BrandMark class="w-8 h-8 text-primary" />
      <span class="headline-md font-bold text-primary tracking-tight">{{ t("common.brand") }}</span>
      <button
        type="button"
        data-test="sidebar-toggle"
        class="ml-auto w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-primary hover:bg-surface-container transition-colors focus-ring"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        aria-controls="sidebar-menu"
        :aria-expanded="!collapsed"
        @click="toggleCollapsed"
      >
        <span class="material-symbols-outlined text-[20px]" aria-hidden="true"
          >keyboard_double_arrow_left</span
        >
      </button>
    </div>

    <!-- Modo colapsado: trilho de navegação (com scroll próprio quando a
         altura da janela não comporta todos os ícones; o rodapé permanece
         sempre visível) -->
    <div
      v-if="collapsed"
      id="sidebar-menu"
      class="flex-1 min-h-0 w-full overflow-y-auto scrollbar-thin"
    >
      <!-- `my-auto` centraliza quando há espaço sobrando, mas resolve para 0
           quando o conteúdo é mais alto que a janela — assim o topo nunca
           fica inalcançável em telas baixas (`justify-center` cortava). -->
      <div class="min-h-full flex flex-col items-center px-2.5 py-2">
        <div class="my-auto flex w-full flex-col items-center gap-1.5">
          <ul class="flex flex-col items-center gap-1.5 w-full">
            <SidebarNavItem v-for="item in visibleNav" :key="item.labelKey" :item="item" :collapsed="true" />
          </ul>
          <div class="w-8 h-px bg-outline-variant/60 my-1"></div>
          <ul class="flex flex-col items-center gap-1.5 w-full">
            <SidebarNavItem
              v-for="item in visibleAdminNav"
              :key="item.labelKey"
              :item="item"
              :collapsed="true"
              :subtle="true"
            />
          </ul>
        </div>
      </div>
    </div>

    <!-- Modo expandido: menu (inalterado) -->
    <div v-else id="sidebar-menu" class="flex-1 overflow-y-auto py-4 px-2 scrollbar-thin">
      <ul class="space-y-2">
        <SidebarNavItem v-for="item in visibleNav" :key="item.labelKey" :item="item" />
      </ul>

      <div class="pt-4 mt-4 border-t border-outline-variant/30">
        <span class="px-4 text-xs font-semibold text-outline uppercase tracking-wider mb-2 block">{{
          t("common.sidebar.administration")
        }}</span>
        <ul class="space-y-2">
          <SidebarNavItem v-for="item in visibleAdminNav" :key="item.labelKey" :item="item" />
        </ul>
      </div>

      <!-- Emergency Button -->
      <div v-if="canViewEmergency" class="mt-8 px-2">
        <RouterLink
          :to="{ name: 'emergency-sos' }"
          class="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg border border-secondary text-secondary font-label label-md hover:bg-secondary/10 transition-colors"
          data-test="sidebar-sos"
        >
          <span class="material-symbols-outlined" aria-hidden="true">emergency</span>
          {{ t("common.sidebar.emergency") }}
        </RouterLink>
      </div>
    </div>

    <!-- Modo colapsado: rodapé (emergência, avatar, sair) -->
    <div
      v-if="collapsed"
      class="flex flex-col items-center gap-3 w-full px-2 pt-3 border-t border-outline-variant/30"
    >
      <RouterLink
        v-if="canViewEmergency"
        :to="{ name: 'emergency-sos' }"
        data-test="sidebar-sos"
        class="relative emergency-pulse w-12 h-12 rounded-xl bg-error-container/60 border border-error/40 text-error hover:bg-error-container fill-icon flex items-center justify-center transition-all active:scale-95 group focus-ring shadow-sm"
        :aria-label="t('common.sidebar.emergencyMedical')"
        :title="t('common.sidebar.emergencyMedical')"
      >
        <span class="material-symbols-outlined text-2xl" aria-hidden="true"
          >emergency</span
        >
        <span
          class="absolute left-full ml-3 px-3 py-1.5 bg-error text-on-error font-bold text-xs uppercase tracking-wide rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
          aria-hidden="true"
          >{{ t("common.sidebar.quickEmergency") }}</span
        >
      </RouterLink>
      <div class="w-8 h-px bg-outline-variant/60"></div>
      <div class="flex flex-col items-center gap-2">
        <div class="relative group">
          <div
            class="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-base shadow-sm focus-ring"
            role="img"
            :aria-label="user?.name ?? t('common.sidebar.fallbackUser')"
            tabindex="0"
          >
            {{ userInitials }}
          </div>
          <div
            class="absolute left-full ml-3 bottom-0 px-3 py-2 bg-inverse-surface text-inverse-on-surface text-xs rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity whitespace-nowrap z-50 leading-snug"
            aria-hidden="true"
          >
            <p class="font-bold">{{ user?.name }}</p>
            <p class="text-outline text-[11px]">{{ userRoleLabel }}</p>
          </div>
        </div>
        <button
          type="button"
          class="relative group w-10 h-10 rounded-lg flex items-center justify-center text-outline hover:text-secondary hover:bg-secondary/10 transition-colors focus-ring"
          :aria-label="t('common.sidebar.logout')"
          :title="t('common.sidebar.logoutSystem')"
          @click="handleLogout"
        >
          <span class="material-symbols-outlined" aria-hidden="true">logout</span>
          <span
            class="absolute left-full ml-3 px-2.5 py-1 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
            aria-hidden="true"
            >{{ t("common.sidebar.logoutSystem") }}</span
          >
        </button>
      </div>
    </div>

    <!-- Modo expandido: rodapé com perfil (inalterado) -->
    <div v-else class="p-4 border-t border-outline-variant/30 bg-surface">
      <div class="flex items-center gap-3 mb-4 px-2">
        <div
          class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold shadow-sm"
        >
          {{ userInitials }}
        </div>
        <div class="min-w-0">
          <p class="font-label label-md text-on-surface truncate">
            {{ user?.name }}
          </p>
          <p class="font-body-sm body-sm text-on-surface-variant truncate">
            {{ userRoleLabel }}
          </p>
        </div>
        <button
          class="ml-auto text-on-surface-variant hover:text-secondary transition-colors"
          :aria-label="t('common.sidebar.logout')"
          @click="handleLogout"
        >
          <span class="material-symbols-outlined">logout</span>
        </button>
      </div>
    </div>
  </nav>
</template>
