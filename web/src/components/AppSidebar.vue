<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabel } from "@/shared/composables/usePermission";
import SidebarNavItem, { type NavItem } from "./SidebarNavItem.vue";

const router = useRouter();
const authStore = useAuthStore();

const collapsed = ref(localStorage.getItem("sidebar-collapsed") !== "false");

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
  return roles.length ? (roleLabel(roles[0]) ?? "") : "";
});

const toggleLabel = computed(() =>
  collapsed.value ? "Expandir barra de navegação" : "Recolher barra de navegação",
);

function toggleCollapsed() {
  collapsed.value = !collapsed.value;
  localStorage.setItem("sidebar-collapsed", String(collapsed.value));
}

const nav: NavItem[] = [
  { label: "Dashboard", icon: "dashboard", to: { name: "dashboard" } },
  { label: "Residentes", icon: "groups", to: { name: "resident-list" } },
  {
    label: "Medicamentos",
    icon: "medication",
    to: { name: "medications-hub" },
    children: [
      {
        label: "Visão Geral",
        icon: "dashboard",
        to: { name: "medications-hub" },
      },
      {
        label: "Agenda de Medicamentos",
        icon: "schedule",
        to: { name: "medications-schedule" },
      },
      {
        label: "Farmácia",
        icon: "inventory_2",
        to: { name: "medications-pharmacy" },
      },
    ],
  },
  // TODO: rota 'schedules' será criada pela tarefa de escalas.
  { label: "Escalas", icon: "calendar_month", to: null },
  // TODO: rota 'reports' será criada pela tarefa de relatórios.
  { label: "Relatórios", icon: "assessment", to: null },
];

const adminNav: NavItem[] = [
  { label: "Instituição", icon: "business", to: { name: "facilities" } },
  {
    label: "Cadastros",
    icon: "folder",
    to: null,
    children: [
      // TODO: rota 'rooms' será criada pela tarefa de quartos.
      { label: "Funcionários", icon: "person", to: { name: "funcionarios-list" } },
      { label: "Usuários", icon: "manage_accounts", to: { name: "users" } },
    ],
  },
  { label: "Configurações", icon: "settings", to: null },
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
    aria-label="Menu lateral"
  >
    <!-- Modo colapsado: marca + alternador -->
    <div v-if="collapsed" class="flex flex-col items-center gap-3 w-full px-2 pt-4">
      <div
        class="relative group p-2.5 rounded-xl flex items-center justify-center text-primary hover:bg-primary/10 transition-colors"
        title="KindCareSenior"
      >
        <span class="material-symbols-outlined text-3xl" aria-hidden="true"
          >favorite</span
        >
        <span class="sr-only">KindCareSenior</span>
        <span
          class="absolute left-full ml-3 px-2.5 py-1 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50 whitespace-nowrap"
          aria-hidden="true"
          >KindCareSenior</span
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
    <div v-else class="p-6 flex items-center gap-3">
      <span class="material-symbols-outlined text-primary text-3xl" aria-hidden="true"
        >favorite</span
      >
      <span class="headline-md font-bold text-primary tracking-tight">KindCareSenior</span>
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

    <!-- Modo colapsado: trilho de navegação -->
    <div
      v-if="collapsed"
      id="sidebar-menu"
      class="flex flex-col items-center gap-1.5 w-full px-2.5 my-auto"
    >
      <ul class="flex flex-col items-center gap-1.5 w-full">
        <SidebarNavItem v-for="item in nav" :key="item.label" :item="item" :collapsed="true" />
      </ul>
      <div class="w-8 h-px bg-outline-variant/60 my-1"></div>
      <ul class="flex flex-col items-center gap-1.5 w-full">
        <SidebarNavItem
          v-for="item in adminNav"
          :key="item.label"
          :item="item"
          :collapsed="true"
          :subtle="true"
        />
      </ul>
    </div>

    <!-- Modo expandido: menu (inalterado) -->
    <div v-else id="sidebar-menu" class="flex-1 overflow-y-auto py-4 px-2">
      <ul class="space-y-2">
        <SidebarNavItem v-for="item in nav" :key="item.label" :item="item" />
      </ul>

      <div class="pt-4 mt-4 border-t border-outline-variant/30">
        <span class="px-4 text-xs font-semibold text-outline uppercase tracking-wider mb-2 block"
          >Administração</span
        >
        <ul class="space-y-2">
          <SidebarNavItem v-for="item in adminNav" :key="item.label" :item="item" />
        </ul>
      </div>

      <!-- Emergency Button -->
      <div class="mt-8 px-2">
        <button
          class="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg border border-secondary text-secondary font-label label-md hover:bg-secondary/10 transition-colors"
        >
          <span class="material-symbols-outlined">emergency</span> EMERGÊNCIA
        </button>
      </div>
    </div>

    <!-- Modo colapsado: rodapé (emergência, avatar, sair) -->
    <div
      v-if="collapsed"
      class="flex flex-col items-center gap-3 w-full px-2 pt-3 border-t border-outline-variant/30"
    >
      <button
        type="button"
        class="relative emergency-pulse w-12 h-12 rounded-xl bg-error-container/60 border border-error/40 text-error hover:bg-error-container fill-icon flex items-center justify-center transition-all active:scale-95 group focus-ring shadow-sm"
        aria-label="Emergência médica"
        title="Emergência médica"
      >
        <span class="material-symbols-outlined text-2xl" aria-hidden="true"
          >emergency</span
        >
        <span
          class="absolute left-full ml-3 px-3 py-1.5 bg-error text-on-error font-bold text-xs uppercase tracking-wide rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
          aria-hidden="true"
          >Emergência Rápida</span
        >
      </button>
      <div class="w-8 h-px bg-outline-variant/60"></div>
      <div class="flex flex-col items-center gap-2">
        <div class="relative group">
          <div
            class="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-base shadow-sm focus-ring"
            role="img"
            :aria-label="user?.name ?? 'Usuário'"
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
          aria-label="Sair"
          title="Sair do sistema"
          @click="handleLogout"
        >
          <span class="material-symbols-outlined" aria-hidden="true">logout</span>
          <span
            class="absolute left-full ml-3 px-2.5 py-1 bg-inverse-surface text-inverse-on-surface text-xs font-semibold rounded-md shadow-md opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap z-50"
            aria-hidden="true"
            >Sair do sistema</span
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
          aria-label="Sair"
          @click="handleLogout"
        >
          <span class="material-symbols-outlined">logout</span>
        </button>
      </div>
    </div>
  </nav>
</template>
