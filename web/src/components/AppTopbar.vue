<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useLocale } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";
import { NUTRITION_ROUTES } from "@/modules/nutrition/constants";

const route = useRoute();
const { t } = useLocale();

const showMobileSearch = ref(false);
// Only views that teleport a search box into the topbar get the button.
const hasSearch = computed(() => route.meta.topbarSearch === true);
watch(hasSearch, (value) => {
  if (!value) showMobileSearch.value = false;
});

// Migalhas de pão por rota: apenas o ícone (não traduzível) e a chave de
// tradução do texto. Rotas não mapeadas mostram só o nome do produto.
const brand = computed(() => t("common.brand"));

const breadcrumbMap: Record<
  string,
  { icon: string; crumbKey?: string; subKey?: string }
> = {
  dashboard: { icon: "dashboard", crumbKey: "common.nav.dashboard" },
  "dashboard-history": { icon: "dashboard", crumbKey: "common.nav.dashboard" },
  "daily-evolution": { icon: "assignment", crumbKey: "common.nav.dailyEvolution" },
  "resident-list": {
    icon: "groups",
    crumbKey: "common.nav.residents",
    subKey: "common.nav.list",
  },
  "resident-new": {
    icon: "groups",
    crumbKey: "common.nav.residents",
    subKey: "common.nav.new",
  },
  "resident-edit": {
    icon: "groups",
    crumbKey: "common.nav.residents",
    subKey: "common.actions.edit",
  },
  "resident-detail": {
    icon: "groups",
    crumbKey: "common.nav.residents",
    subKey: "common.nav.details",
  },
  facilities: { icon: "business", crumbKey: "common.nav.facilities" },
  "facilities-new": {
    icon: "business",
    crumbKey: "common.nav.facilities",
    subKey: "common.nav.newFeminine",
  },
  "facilities-edit": {
    icon: "business",
    crumbKey: "common.nav.facilities",
    subKey: "common.actions.edit",
  },
  users: { icon: "manage_accounts", crumbKey: "common.nav.users" },
  "user-new": { icon: "manage_accounts", crumbKey: "common.nav.users", subKey: "common.nav.new" },
  "user-edit": {
    icon: "manage_accounts",
    crumbKey: "common.nav.users",
    subKey: "common.actions.edit",
  },
  wings: { icon: "meeting_room", crumbKey: "common.nav.wings" },
  "wings-new": {
    icon: "meeting_room",
    crumbKey: "common.nav.wings",
    subKey: "common.nav.newFeminine",
  },
  "wings-edit": {
    icon: "meeting_room",
    crumbKey: "common.nav.wings",
    subKey: "common.actions.edit",
  },
  "funcionarios-list": { icon: "person", crumbKey: "common.nav.employees" },
  "funcionarios-new": {
    icon: "person",
    crumbKey: "common.nav.employees",
    subKey: "common.nav.new",
  },
  "funcionarios-edit": {
    icon: "person",
    crumbKey: "common.nav.employees",
    subKey: "common.actions.edit",
  },
  "funcionarios-detail": {
    icon: "person",
    crumbKey: "common.nav.employees",
    subKey: "common.nav.details",
  },
  "medications-hub": { icon: "medication", crumbKey: "common.nav.medications" },
  "medications-schedule": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.schedule",
  },
  "medications-pharmacy": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.pharmacy",
  },
  "medication-new": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.new",
  },
  "medication-edit": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.actions.edit",
  },
  "medication-schedule-new": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.newSchedule",
  },
  "medication-schedule-edit": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.editSchedule",
  },
  "medications-stock-entry": { icon: "medication", crumbKey: "common.nav.medications" },
  "storage-locations": {
    icon: "medication",
    crumbKey: "common.nav.medications",
    subKey: "common.nav.medicationsStorage",
  },
  "staff-schedule-list": { icon: "calendar_month", crumbKey: "common.nav.scales" },
  "staff-schedule": { icon: "calendar_month", crumbKey: "common.nav.scales" },
  ...Object.fromEntries(
    Object.values(NUTRITION_ROUTES).map((name) => [
      name,
      { icon: "restaurant_menu", crumbKey: "common.nav.nutrition" },
    ]),
  ),
  ...Object.fromEntries(
    [
      "reports",
      "resident-evolution-report",
      "reports-nursing-evolutions",
      "reports-occupancy",
      "reports-medication-adherence",
      "reports-stock",
      "reports-stock-movements",
      "reports-nutrition",
    ].map((name) => [name, { icon: "assessment", crumbKey: "common.nav.reports" }]),
  ),
  settings: { icon: "settings", crumbKey: "common.nav.settings" },
  help: { icon: "help", crumbKey: "common.topbar.help" },
  "emergency-sos": { icon: "emergency", crumbKey: "common.nav.emergency" },
  "emergency-contacts": {
    icon: "contact_phone",
    crumbKey: "common.nav.emergencyContacts",
  },
  "emergency-contact-new": {
    icon: "contact_phone",
    crumbKey: "common.nav.emergencyContacts",
    subKey: "common.nav.new",
  },
  "emergency-contact-edit": {
    icon: "contact_phone",
    crumbKey: "common.nav.emergencyContacts",
    subKey: "common.actions.edit",
  },
  "on-call-list": {
    icon: "contact_phone",
    crumbKey: "common.nav.emergencyContacts",
    subKey: "common.nav.onCallList",
  },
};

const breadcrumb = computed(() => {
  const entry = breadcrumbMap[route.name as string];
  if (!entry) {
    return { icon: "", crumb: brand.value, sub: "" };
  }
  return {
    icon: entry.icon,
    crumb: entry.crumbKey ? t(entry.crumbKey) : brand.value,
    sub: entry.subKey ? t(entry.subKey) : "",
  };
});
</script>

<template>
  <header
    class="app-topbar bg-surface-bright/80 backdrop-blur-md flex justify-between items-center h-16 px-3 sm:px-4 md:px-8 border-b border-outline-variant/20 sticky top-0 md:static z-30 shrink-0"
  >
    <!-- 1. Visão Padrão (Breadcrumbs + Ações) -->
    <div
      class="flex justify-between items-center w-full"
      :class="{ 'hidden lg:flex': showMobileSearch }"
    >
      <!-- Lado Esquerdo: Logo -->
      <div class="flex items-center gap-2 overflow-hidden min-w-10 md:min-w-0 mr-2">
        <div
          data-test="topbar-brand"
          class="md:hidden p-1 flex items-center shrink-0"
          :title="brand"
        >
          <BrandMark class="w-8 h-8 text-primary" />
          <span class="sr-only">{{ brand }}</span>
        </div>

        <div
          data-test="topbar-breadcrumb"
          class="flex items-center gap-1.5 text-on-surface-variant body-sm whitespace-nowrap overflow-hidden text-ellipsis"
        >
          <span
            v-if="breadcrumb.icon"
            class="material-symbols-outlined text-[20px] flex-shrink-0"
            aria-hidden="true"
            >{{ breadcrumb.icon }}</span
          >
          <span class="font-semibold text-on-surface truncate">{{ breadcrumb.crumb }}</span>
          <span
            v-if="breadcrumb.sub"
            class="material-symbols-outlined text-outline text-[16px] hidden sm:inline-block"
            >chevron_right</span
          >
          <span v-if="breadcrumb.sub" class="text-outline hidden sm:inline-block">{{
            breadcrumb.sub
          }}</span>
        </div>
      </div>

      <!-- Alvo do Teleport (Desktop) -->
      <div id="topbar-search-target" class="flex-1 max-w-xl mx-4 hidden lg:block"></div>

      <!-- Lado Direito: Ícone de Busca Mobile + Outras Ações -->
      <div class="flex items-center gap-1 md:gap-2 shrink-0">
        <!-- Botão de Lupa (Apenas no Mobile) -->
        <button
          v-if="hasSearch"
          data-test="topbar-search"
          class="lg:hidden p-1.5 sm:p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
          type="button"
          :title="t('common.topbar.search')"
          @click="showMobileSearch = true"
        >
          <span class="material-symbols-outlined">search</span>
        </button>

        <RouterLink
          data-test="topbar-help"
          :to="{ name: 'help' }"
          class="p-1.5 sm:p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant flex focus-ring"
          :title="t('common.topbar.help')"
          :aria-label="t('common.topbar.help')"
        >
          <span class="material-symbols-outlined" aria-hidden="true">help</span>
        </RouterLink>
      </div>
    </div>

    <!-- 2. Visão de Busca Expandida (Mobile) -->
    <div class="items-center gap-2 w-full lg:hidden" :class="showMobileSearch ? 'flex' : 'hidden'">
      <!-- Container onde a barra de busca será exibida no mobile -->
      <div id="topbar-search-target-mobile" class="flex-1"></div>

      <!-- Botão com Ícone de Fechar (X) -->
      <button
        type="button"
        class="p-2 rounded-full hover:bg-surface-container text-on-surface-variant transition-colors flex-shrink-0"
        :title="t('common.topbar.closeSearch')"
        @click="showMobileSearch = false"
      >
        <span class="material-symbols-outlined">close</span>
      </button>
    </div>
  </header>
</template>
