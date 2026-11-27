<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { roleLabelKey, usePermission } from "@/shared/composables/usePermission";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";
import { useLocale } from "@/i18n";
import { EMERGENCY_VIEWER_ROLES } from "@/modules/emergency/constants";
import { REPORTS_HUB_ROLES } from "@/modules/reports/constants";
import { NUTRITION_ENTRY_ROLES, NUTRITION_ROUTES } from "@/modules/nutrition/constants";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { t } = useLocale();
const { hasRole, isAdmin } = usePermission();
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
const nutritionActive = computed(() =>
  Object.values(NUTRITION_ROUTES).some((name) => route.name === name),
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
          <template v-if="hasRole(EMERGENCY_VIEWER_ROLES)">
          <div
            class="px-4 py-3 flex items-center gap-3"
            data-test="sos-row"
          >
            <button
              type="button"
              :aria-label="t('common.mobile.emergencyButton')"
              :title="t('common.mobile.emergencyButton')"
              class="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 active:scale-95 flex flex-col items-center justify-center transition-all shadow-xs group flex-shrink-0"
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

          <!-- Escalas: saiu da barra inferior na TASK-719 (mesma rota e visibilidade de antes) -->
          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'medications-schedule' }"
            data-test="more-item-scales"
            @click="router.push({ name: 'medications-schedule' }); close()"
          >
            <span class="material-symbols-outlined text-primary">calendar_month</span>
            <span>{{ t("common.nav.scales") }}</span>
          </button>

          <!-- Funcionários (Admin / Nurse) -->
          <button
            v-if="hasRole(['admin', 'nurse'])"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'funcionarios-list' }"
            data-test="more-item-funcionarios"
            @click="router.push({ name: 'funcionarios-list' })"
          >
            <span class="material-symbols-outlined text-primary">person</span>
            <span>{{ t("common.nav.employees") }}</span>
          </button>

          <!-- Usuários (Admin only) -->
          <button
            v-if="isAdmin"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'users' }"
            data-test="more-item-users"
            @click="router.push({ name: 'users' })"
          >
            <span class="material-symbols-outlined text-primary">manage_accounts</span>
            <span>{{ t("common.nav.users") }}</span>
          </button>

          <!-- Alas (Admin / Nurse), mesmos papéis da rota -->
          <button
            v-if="hasRole(['admin', 'nurse'])"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': String(route.name ?? '').startsWith('wings') }"
            data-test="more-item-wings"
            @click="router.push({ name: 'wings' }); close()"
          >
            <span class="material-symbols-outlined text-primary">meeting_room</span>
            <span>{{ t("common.nav.wings") }}</span>
          </button>

          <!-- Contatos de emergência: junto dos cadastros, mesmos papéis da rota -->
          <button
            v-if="hasRole(EMERGENCY_VIEWER_ROLES)"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': emergencyActive }"
            data-test="more-item-emergency-contacts"
            @click="router.push({ name: 'emergency-contacts' }); close()"
          >
            <span class="material-symbols-outlined text-primary">contact_phone</span>
            <span>{{ t("common.nav.emergencyContacts") }}</span>
          </button>

          <!-- Instituição (Admin only) -->
          <button
            v-if="isAdmin"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'facilities' }"
            data-test="more-item-facilities"
            @click="router.push({ name: 'facilities' })"
          >
            <span class="material-symbols-outlined text-primary">business</span>
            <span>{{ t("common.nav.facility") }}</span>
          </button>

          <button
            v-if="hasRole(NUTRITION_ENTRY_ROLES)"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': nutritionActive }"
            :aria-current="nutritionActive ? 'page' : undefined"
            data-test="more-item-nutrition"
            @click="router.push({ name: NUTRITION_ROUTES.entry }); close()"
          >
            <span class="material-symbols-outlined text-primary" aria-hidden="true">restaurant_menu</span>
            <span>{{ t("common.nav.nutrition") }}</span>
          </button>

          <!-- Relatórios: papéis de ReportPolicy::viewAny -->
          <button
            v-if="hasRole(REPORTS_HUB_ROLES)"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'reports' }"
            data-test="more-item-reports"
            @click="router.push({ name: 'reports' }); close()"
          >
            <span class="material-symbols-outlined text-primary">assessment</span>
            <span>{{ t("common.nav.reports") }}</span>
          </button>

          <!-- Configurações (Todos) -->
          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm text-on-surface hover:bg-surface-container transition-colors"
            :class="{ 'bg-primary/10 text-primary font-bold': route.name === 'settings' }"
            data-test="more-item-settings"
            @click="router.push({ name: 'settings' }); close()"
          >
            <span class="material-symbols-outlined text-primary">settings</span>
            <span>{{ t("common.nav.settings") }}</span>
          </button>

          <div class="my-2 border-t border-outline-variant/30" />

          <!-- Sair -->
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
