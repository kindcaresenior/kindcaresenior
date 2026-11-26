<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { SUPPORTED_LOCALES, useLocale, type Locale } from "@/i18n";

const route = useRoute();
const { t, locale, setLocale } = useLocale();

const isDark = ref(false);
const showMobileSearch = ref(false);

function toggleTheme() {
  isDark.value = !isDark.value;
  document.documentElement.classList.toggle("dark", isDark.value);
}

function onLocaleChange(event: Event) {
  setLocale((event.target as HTMLSelectElement).value as Locale);
}

// Migalhas de pão por rota: apenas o ícone (não traduzível) e a chave de
// tradução do texto. Fallback genérico para rotas não mapeadas.
const breadcrumbMap: Record<
  string,
  { icon: string; crumbKey?: string; subKey?: string }
> = {
  dashboard: { icon: "dashboard" },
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
    return { icon: "menu", crumb: "KindCare Senior", sub: "" };
  }
  return {
    icon: entry.icon,
    crumb: entry.crumbKey ? t(entry.crumbKey) : "KindCare Senior",
    sub: entry.subKey ? t(entry.subKey) : "",
  };
});
</script>

<template>
  <header
    class="app-topbar bg-surface-bright/80 backdrop-blur-md flex justify-between items-center h-16 px-4 md:px-8 border-b border-outline-variant/20 sticky top-0 md:static z-30 shrink-0"
  >
    <!-- 1. Visão Padrão (Breadcrumbs + Ações) -->
    <div
      class="flex justify-between items-center w-full"
      :class="{ 'hidden lg:flex': showMobileSearch }"
    >
      <!-- Lado Esquerdo: Logo -->
      <div class="flex items-center gap-2 overflow-hidden min-w-0 mr-2">
        <div class="md:hidden p-1 flex items-center gap-3">
          <span class="material-symbols-outlined text-primary text-3xl">heart_plus</span
          ><span class="headline-md font-bold text-primary tracking-tight"
            >&nbsp;</span
          >
        </div>

        <div
          class="flex items-center gap-1.5 text-on-surface-variant body-sm whitespace-nowrap overflow-hidden text-ellipsis"
        >
          <span class="material-symbols-outlined text-[20px] flex-shrink-0">{{
            breadcrumb.icon
          }}</span>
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
          class="lg:hidden p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
          type="button"
          :title="t('common.topbar.search')"
          @click="showMobileSearch = true"
        >
          <span class="material-symbols-outlined">search</span>
        </button>

        <div class="flex items-center gap-1 border-l border-outline-variant/30 pl-1 md:pl-2">
          <!-- Seletor de idioma (TASK-600) -->
          <div class="flex items-center gap-1 pr-1">
            <span
              class="material-symbols-outlined text-on-surface-variant"
              aria-hidden="true"
              >language</span
            >
            <label class="sr-only" for="locale-select">{{ t("common.topbar.language") }}</label>
            <select
              id="locale-select"
              data-test="locale-select"
              class="rounded-lg border border-outline-variant/40 bg-transparent px-1.5 py-1 text-xs font-medium text-on-surface-variant hover:bg-surface-container focus-ring"
              :value="locale"
              :aria-label="t('common.topbar.language')"
              @change="onLocaleChange"
            >
              <option v-for="option in SUPPORTED_LOCALES" :key="option.code" :value="option.code">
                {{ option.label }}
              </option>
            </select>
          </div>

          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
            type="button"
            :title="t('common.topbar.notifications')"
          >
            <span class="material-symbols-outlined">notifications</span>
          </button>
          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
            type="button"
            :title="t('common.topbar.help')"
          >
            <span class="material-symbols-outlined">help</span>
          </button>
          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
            type="button"
            :title="t('common.topbar.darkMode')"
            @click="toggleTheme"
          >
            <span class="material-symbols-outlined">dark_mode</span>
          </button>
        </div>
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
