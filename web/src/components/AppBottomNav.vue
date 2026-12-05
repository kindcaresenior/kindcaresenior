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

interface NavDestination {
  labelKey: string;
  icon: string;
  routeName: string;
  /** Rotas (além da própria) em que o item fica ativo. */
  isActive: (current: string) => boolean;
}

/** Uma posição da barra: mostra o primeiro destino que o usuário abre. */
type NavSlot = NavDestination[];

const MAX_DESTINATIONS = 4;

const startsWith = (...prefixes: string[]) => (current: string) => prefixes.some((p) => current.startsWith(p));

// Barra por papel (TASK-737): posições em ordem de prioridade; cada papel vê as
// que abre (`meta.roles` da rota, TASK-735), até quatro, mais o "Mais". Nenhuma
// lista de papéis aqui. A agenda de medicação fica em Medicamentos → "Abrir
// agenda" (com seis colunas, ~57 px em 360 px, os rótulos truncavam).
const NAV_SLOTS: NavSlot[] = [
  [{ labelKey: "common.mobile.home", icon: "home", routeName: "dashboard", isActive: (c) => c === "dashboard" }],
  [
    {
      labelKey: "common.nav.residents",
      icon: "groups",
      routeName: "resident-list",
      isActive: (c) => c.startsWith("resident") && c !== "resident-evolution-report",
    },
  ],
  [{ labelKey: "common.nav.dailyEvolution", icon: "assignment", routeName: "daily-evolution", isActive: (c) => c === "daily-evolution" }],
  // Rótulo curto: "Medicamentos" truncava em 360 px.
  [{ labelKey: "common.mobile.medicationsShort", icon: "medication", routeName: "medications-hub", isActive: startsWith("medication", "storage-locations") }],
  // Nutrição para quem abre o dashboard de Nutrição; senão, a Cozinha.
  [
    // O registro de hidratação/refeição tem subitem próprio no "Mais": lá ele é o atual.
    {
      labelKey: "common.nav.nutrition",
      icon: "restaurant_menu",
      routeName: NUTRITION_ROUTES.dashboard,
      isActive: (c) => c.startsWith("nutrition") && c !== NUTRITION_ROUTES.intakeRegister,
    },
    { labelKey: "common.mobile.kitchen", icon: "soup_kitchen", routeName: NUTRITION_ROUTES.kitchenMap, isActive: startsWith("nutrition") },
  ],
  [
    {
      labelKey: "common.nav.reports",
      icon: "assessment",
      routeName: "reports",
      isActive: (c) => c.startsWith("reports") || c === "resident-evolution-report",
    },
  ],
  [
    {
      labelKey: "common.mobile.contacts",
      icon: "contact_phone",
      routeName: "emergency-contacts",
      isActive: startsWith("emergency-contact", "on-call-list"),
    },
  ],
];

const visibleMainNav = computed(() =>
  NAV_SLOTS.map((slot) => slot.find((d) => canAccess(d.routeName)))
    .filter((d): d is NavDestination => d !== undefined)
    .slice(0, MAX_DESTINATIONS),
);

// Tailwind v4 não gera classes montadas dinamicamente: mapa literal. Os itens
// visíveis mais o "Mais": de 2 (só Início) a 5 colunas.
const GRID_COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};
const gridClass = computed(() => GRID_COLS[visibleMainNav.value.length + 1] ?? "grid-cols-4");

const currentName = computed(() => String(route.name ?? ""));

function isNavActive(item: NavDestination): boolean {
  return item.isActive(currentName.value);
}

// O "Mais" acende nas rotas que vivem nele, a menos que um item da barra já
// represente a rota (ex.: Cozinha na barra da cozinha). A agenda de medicação
// pertence a "Medicamentos".
const MORE_ROUTE_PREFIXES = [
  "staff-schedule",
  "funcionarios",
  "user",
  "facilities",
  "emergency-sos",
  "emergency-contact",
  "on-call-list",
  "wings",
  "nutrition",
  "reports",
  "resident-evolution-report",
];
const isMoreActive = computed(() => {
  const current = currentName.value;
  if (visibleMainNav.value.some(isNavActive)) return false;
  return MORE_ROUTE_PREFIXES.some((p) => current.startsWith(p));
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
            isNavActive(item)
              ? 'text-primary font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          :data-test="`bottom-nav-${item.routeName}`"
          :aria-current="isNavActive(item) ? 'page' : undefined"
          @click="navigateTo(item.routeName)"
        >
          <span
            class="material-symbols-outlined text-2xl transition-transform"
            :class="{ 'scale-110': isNavActive(item) }"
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
