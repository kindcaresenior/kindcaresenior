<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabel } from "@/shared/composables/usePermission";
import SidebarNavItem, { type NavItem } from "./SidebarNavItem.vue";

const router = useRouter();
const authStore = useAuthStore();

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
    class="app-sidebar hidden md:flex flex-col w-64 bg-surface-container-low shadow-sm h-screen sticky top-0 border-r border-outline-variant/30 flex-shrink-0 z-40"
  >
    <div class="p-6 flex items-center gap-3">
      <span class="material-symbols-outlined text-primary text-3xl">favorite</span>
      <span class="text-headline-md font-bold text-primary tracking-tight">KindCareSenior</span>
    </div>

    <div class="flex-1 overflow-y-auto py-4 px-2">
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
          class="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg border border-secondary text-secondary font-label-md text-label-md hover:bg-secondary/10 transition-colors"
        >
          <span class="material-symbols-outlined">emergency</span> EMERGÊNCIA
        </button>
      </div>
    </div>

    <!-- Sidebar Footer & User Info -->
    <div class="p-4 border-t border-outline-variant/30 bg-surface">
      <div class="flex items-center gap-3 mb-4 px-2">
        <div
          class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold shadow-sm"
        >
          {{ userInitials }}
        </div>
        <div class="min-w-0">
          <p class="font-label-md text-label-md text-on-surface truncate">
            {{ user?.name }}
          </p>
          <p class="font-body-sm text-body-sm text-on-surface-variant truncate">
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