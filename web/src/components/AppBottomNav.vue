<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";

const route = useRoute();
const router = useRouter();
const { isOpen, toggle } = useMobileMenu();

// Main bottom navigation items
const mainNav = [
  { label: "Início", icon: "home", routeName: "dashboard" },
  { label: "Residentes", icon: "groups", routeName: "resident-list" },
  { label: "Medicamentos", icon: "medication", routeName: "medications-hub" },
  { label: "Escalas", icon: "calendar_month", routeName: "medications-schedule" },
];

function isNavActive(routeName: string): boolean {
  if (!route.name) return false;
  const current = String(route.name);
  if (routeName === "dashboard") return current === "dashboard";
  if (routeName === "resident-list") return current.startsWith("resident");
  if (routeName === "medications-hub") return current.startsWith("medication");
  if (routeName === "medications-schedule") return current.includes("schedule");
  return current === routeName;
}

// Check if any "Mais"/secondary menu item route is currently active
const isMoreActive = computed(() => {
  const moreRouteNames = ["funcionarios-list", "users", "facilities"];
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
      aria-label="Navegação móvel"
      data-test="bottom-nav"
    >
      <div class="grid grid-cols-5 h-16 items-center px-1">
        <!-- 4 Main Nav Items -->
        <button
          v-for="item in mainNav"
          :key="item.routeName"
          type="button"
          class="flex flex-col items-center justify-center h-full py-1 text-xs font-medium transition-colors"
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
          <span class="text-[11px] leading-tight mt-0.5 truncate max-w-full px-0.5">
            {{ item.label }}
          </span>
        </button>

        <!-- 5. Item "Mais" -->
        <button
          type="button"
          class="flex flex-col items-center justify-center h-full py-1 text-xs font-medium transition-colors"
          :class="
            isOpen || isMoreActive
              ? 'text-primary font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          data-test="bottom-nav-more"
          @click="toggle"
        >
          <span
            class="material-symbols-outlined text-2xl transition-transform"
            :class="{ 'scale-110': isOpen || isMoreActive }"
          >
            more_horiz
          </span>
          <span class="text-[11px] leading-tight mt-0.5">Mais</span>
        </button>
      </div>
    </nav>
  </div>
</template>