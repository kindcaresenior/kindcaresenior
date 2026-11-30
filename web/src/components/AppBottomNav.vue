<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";
import { useLocale } from "@/i18n";
import { useRouteAccess } from "@/router/access";
import { NUTRITION_ROUTES } from "@/modules/nutrition/constants";

const route = useRoute();
const router = useRouter();
const { isOpen, toggle } = useMobileMenu();
const { t } = useLocale();
const { canAccess } = useRouteAccess();

interface MainNavItem {
  labelKey: string;
  icon: string;
  routeName: string;
}

// A agenda de medicação saiu da barra na TASK-719 (com seis colunas, ~57 px em
// 360 px, os rótulos truncavam) e fica em Medicamentos → "Abrir agenda".
// Main bottom navigation items (chave de tradução + ícone; o texto é
// resolvido no template para acompanhar a troca de idioma). A visibilidade
// vem do `meta.roles` da rota de destino (TASK-735), nunca de uma lista aqui.
const mainNav: MainNavItem[] = [
  { labelKey: "common.mobile.home", icon: "home", routeName: "dashboard" },
  { labelKey: "common.nav.residents", icon: "groups", routeName: "resident-list" },
  { labelKey: "common.nav.dailyEvolution", icon: "assignment", routeName: "daily-evolution" },
  { labelKey: "common.nav.medications", icon: "medication", routeName: "medications-hub" },
];

const visibleMainNav = computed(() => mainNav.filter((item) => canAccess(item.routeName)));

// Tailwind v4 não gera classes montadas dinamicamente: mapa literal. Os itens
// visíveis mais o "Mais": de 2 (só Início) a 5 colunas.
const GRID_COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};
const gridClass = computed(() => GRID_COLS[visibleMainNav.value.length + 1] ?? "grid-cols-4");

function isNavActive(routeName: string): boolean {
  if (!route.name) return false;
  const current = String(route.name);
  if (routeName === "dashboard") return current === "dashboard";
  if (routeName === "resident-list") return current.startsWith("resident");
  if (routeName === "medications-hub") return current.startsWith("medication");
  return current === routeName;
}

// Check if any "Mais"/secondary menu item route is currently active. A agenda
// de medicação pertence a "Medicamentos", então não acende o "Mais".
const isMoreActive = computed(() => {
  const moreRouteNames = ["staff-schedule", "funcionarios-list", "users", "facilities", "emergency-sos", "emergency-contact", "on-call-list", "wings", NUTRITION_ROUTES.entry];
  return moreRouteNames.some((r) => String(route.name ?? "").startsWith(r));
});

function navigateTo(routeName: string | null) {
  if (!routeName) return;
  router.push({ name: routeName });
}
</script>

<template>
  <div>
    <!-- Bottom Navigation Bar (Mobile Only: < 768px) -->
    <nav
      class="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest border-t border-outline-variant/30 md:hidden shadow-lg"
      style="padding-bottom: env(safe-area-inset-bottom, 0px);"
      :aria-label="t('common.mobile.nav')"
      data-test="bottom-nav"
    >
      <div class="grid h-16 items-center px-1" :class="gridClass" data-test="bottom-nav-grid">
        <!-- Itens principais (filtrados por papel) -->
        <button
          v-for="item in visibleMainNav"
          :key="item.routeName"
          type="button"
          class="flex flex-col items-center justify-center h-full min-w-0 py-1 text-xs font-medium transition-colors"
          :class="
            isNavActive(item.routeName)
              ? 'text-primary font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          :data-test="`bottom-nav-${item.routeName}`"
          @click="navigateTo(item.routeName)"
        >
          <span
            class="material-symbols-outlined text-2xl transition-transform"
            :class="{ 'scale-110': isNavActive(item.routeName) }"
          >
            {{ item.icon }}
          </span>
          <span class="text-[11px] leading-tight mt-0.5 truncate max-w-full px-0.5" :title="t(item.labelKey)">
            {{ t(item.labelKey) }}
          </span>
        </button>

        <!-- 5. Item "Mais" (único gatilho do menu secundário desde 898a44f) -->
        <button
          type="button"
          class="flex flex-col items-center justify-center h-full py-1 text-xs font-medium transition-colors"
          :class="
            isOpen || isMoreActive
              ? 'text-primary font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          :aria-expanded="isOpen"
          aria-controls="mobile-secondary-menu"
          data-test="bottom-nav-more"
          @click="toggle"
        >
          <span
            class="material-symbols-outlined text-2xl transition-transform"
            :class="{ 'scale-110': isOpen || isMoreActive }"
          >
            more_horiz
          </span>
          <span class="text-[11px] leading-tight mt-0.5">{{ t("common.mobile.more") }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
