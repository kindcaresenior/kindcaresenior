<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabel } from "@/shared/composables/usePermission";

const route = useRoute();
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

interface NavSubItem {
  label: string;
  icon: string;
  to: { name: string };
}

interface NavItem {
  label: string;
  icon: string;
  to?: { name: string } | null;
  children?: NavSubItem[];
}

const expandedItems = ref<Set<string>>(new Set());

function isExpanded(item: NavItem): boolean {
  if (item.children && item.label === "Medicamentos" && isMedicationModuleActive.value) {
    return true;
  }
  return expandedItems.value.has(item.label);
}

function toggleExpand(item: NavItem) {
  if (expandedItems.value.has(item.label)) {
    expandedItems.value.delete(item.label);
  } else {
    expandedItems.value.add(item.label);
  }
}

const MEDICATION_ROUTES = new Set([
  "medications-hub",
  "medications-schedule",
  "medications-pharmacy",
  "medication-new",
  "medication-edit",
  "medication-schedule-new",
  "medication-schedule-edit",
]);

const isMedicationModuleActive = computed(() => MEDICATION_ROUTES.has(route.name as string));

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
      { label: "Quartos", icon: "king_bed", to: { name: "rooms" } },
      { label: "Funcionários", icon: "person", to: { name: "funcionarios-list" } },
      { label: "Usuários", icon: "manage_accounts", to: { name: "users" } },
    ],
  },
  { label: "Configurações", icon: "settings", to: null },
];

function isItemActive(item: NavItem): boolean {
  if (item.to && route.name === item.to.name) return true;
  if (item.children) {
    return item.children.some((child) => route.name === child.to.name);
  }
  return false;
}

function isSubItemActive(child: NavSubItem): boolean {
  return route.name === child.to.name;
}

async function handleLogout() {
  await authStore.logout();
  router.push("/login");
}
</script>

<template>
  <nav
    class="app-sidebar hidden lg:flex flex-col w-64 bg-surface-container-low shadow-sm h-screen sticky top-0 border-r border-outline-variant/30 flex-shrink-0 z-40"
  >
    <div class="p-6 flex items-center gap-3">
      <span class="material-symbols-outlined text-primary text-3xl">favorite</span>
      <span class="text-headline-md font-bold text-primary tracking-tight">KindCareSenior</span>
    </div>

    <div class="flex-1 overflow-y-auto py-4 px-2">
      <ul class="space-y-2">
        <li v-for="item in nav" :key="item.label">
          <template v-if="item.children">
            <div
              class="flex items-center justify-between px-4 py-3 rounded-lg font-label-md text-label-md cursor-pointer transition-colors"
              :class="
                isItemActive(item)
                  ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary'
                  : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
              "
              data-test="nav-parent"
              @click="toggleExpand(item)"
            >
              <div class="flex items-center gap-3">
                <span class="material-symbols-outlined">{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </div>
              <span
                class="material-symbols-outlined text-lg transition-transform"
                :class="{ 'rotate-180': isExpanded(item) }"
                >expand_more</span
              >
            </div>
            <ul
              v-if="isExpanded(item)"
              class="mt-1.5 ml-4 pl-3.5 border-l-2 border-outline-variant/40 space-y-1"
            >
              <li v-for="child in item.children" :key="child.label">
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
                    <span>{{ child.label }}</span>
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
            class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md transition-colors"
            :class="
              isItemActive(item)
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
            "
          >
            <span class="material-symbols-outlined" :class="{ 'fill-icon': isItemActive(item) }">{{
              item.icon
            }}</span>
            {{ item.label }}
          </RouterLink>
          <a
            v-else
            href="#"
            @click.prevent
            class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <span class="material-symbols-outlined">{{ item.icon }}</span>
            {{ item.label }}
          </a>
        </li>
      </ul>

      <div class="pt-4 mt-4 border-t border-outline-variant/30">
        <span class="px-4 text-xs font-semibold text-outline uppercase tracking-wider mb-2 block"
          >Administração</span
        >
        <ul class="space-y-2">
          <li v-for="item in adminNav" :key="item.label">
            <RouterLink
              v-if="item.to"
              :to="item.to"
              class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md transition-colors"
              :class="
                isItemActive(item)
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
              "
            >
              <span
                class="material-symbols-outlined"
                :class="{ 'fill-icon': isItemActive(item) }"
                >{{ item.icon }}</span
              >
              {{ item.label }}
            </RouterLink>
            <a
              v-else
              href="#"
              @click.prevent
              class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              <span class="material-symbols-outlined">{{ item.icon }}</span>
              {{ item.label }}
            </a>
          </li>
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
