<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";

const route = useRoute();
const { isOpen, open } = useMobileMenu();

const isDark = ref(false);
const showMobileSearch = ref(false);

function openMobileMenu() {
  showMobileSearch.value = false;
  open();
}

function toggleTheme() {
  isDark.value = !isDark.value;
  document.documentElement.classList.toggle("dark", isDark.value);
}

// Migalhas de pão por rota. Fallback genérico para rotas não mapeadas.
const breadcrumbMap: Record<string, { icon: string; crumb: string; sub?: string }> = {
  dashboard: { icon: "dashboard", crumb: "Dashboard" },
  "resident-list": { icon: "groups", crumb: "Residentes", sub: "Listagem" },
  "resident-new": { icon: "groups", crumb: "Residentes", sub: "Novo" },
  "resident-edit": { icon: "groups", crumb: "Residentes", sub: "Editar" },
  "resident-detail": { icon: "groups", crumb: "Residentes", sub: "Detalhes" },
  facilities: { icon: "business", crumb: "Instituições" },
  "facilities-new": { icon: "business", crumb: "Instituições", sub: "Nova" },
  "facilities-edit": { icon: "business", crumb: "Instituições", sub: "Editar" },
  users: { icon: "manage_accounts", crumb: "Usuários" },
  "funcionarios-list": { icon: "person", crumb: "Funcionários" },
  "funcionarios-new": { icon: "person", crumb: "Funcionários", sub: "Novo" },
  "funcionarios-edit": { icon: "person", crumb: "Funcionários", sub: "Editar" },
  "funcionarios-detail": { icon: "person", crumb: "Funcionários", sub: "Detalhes" },
  "medications-hub": { icon: "medication", crumb: "Medicamentos" },
  "medications-schedule": {
    icon: "medication",
    crumb: "Medicamentos",
    sub: "Agenda",
  },
  "medications-pharmacy": {
    icon: "medication",
    crumb: "Medicamentos",
    sub: "Farmácia",
  },
  "medication-new": { icon: "medication", crumb: "Medicamentos", sub: "Novo" },
  "medication-edit": { icon: "medication", crumb: "Medicamentos", sub: "Editar" },
  "medication-schedule-new": {
    icon: "medication",
    crumb: "Medicamentos",
    sub: "Novo Agendamento",
  },
  "medication-schedule-edit": {
    icon: "medication",
    crumb: "Medicamentos",
    sub: "Editar Agendamento",
  },
};

const breadcrumb = computed(
  () =>
    breadcrumbMap[route.name as string] ?? {
      icon: "menu",
      crumb: "KindCare Senior",
      sub: undefined,
    },
);
</script>

<template>
  <header
    class="app-topbar bg-surface-bright/80 backdrop-blur-md flex justify-between items-center h-16 px-4 md:px-8 border-b border-outline-variant/20 sticky top-0 z-30"
  >
    <!-- 1. Visão Padrão (Breadcrumbs + Ações) -->
    <div
      class="flex justify-between items-center w-full"
      :class="{ 'hidden lg:flex': showMobileSearch }"
    >
      <!-- Lado Esquerdo: Hamburguer + Breadcrumbs -->
      <div class="flex items-center gap-2 overflow-hidden min-w-0 mr-2">
        <button
          class="md:hidden text-on-surface-variant hover:text-primary transition-colors p-1.5 rounded-lg flex-shrink-0"
          type="button"
          aria-label="Abrir menu"
          :aria-expanded="isOpen"
          @click="openMobileMenu"
        >
          <span class="material-symbols-outlined text-[24px]">menu</span>
        </button>

        <div
          class="flex items-center gap-1.5 text-on-surface-variant text-body-sm whitespace-nowrap overflow-hidden text-ellipsis"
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
      <div class="flex items-center gap-1 md:gap-2 flex-shrink-0">
        <!-- Botão de Lupa (Apenas no Mobile) -->
        <button
          class="lg:hidden p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
          type="button"
          title="Buscar"
          @click="showMobileSearch = true"
        >
          <span class="material-symbols-outlined">search</span>
        </button>

        <div class="flex items-center gap-1 border-l border-outline-variant/30 pl-1 md:pl-2">
          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
            type="button"
            title="Notificações"
          >
            <span class="material-symbols-outlined">notifications</span>
          </button>
          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant hidden sm:inline-flex"
            type="button"
            title="Ajuda"
          >
            <span class="material-symbols-outlined">help</span>
          </button>
          <button
            class="p-2 rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
            type="button"
            title="Modo Escuro"
            @click="toggleTheme"
          >
            <span class="material-symbols-outlined">dark_mode</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 2. Visão de Busca Expandida (Mobile) -->
    <div
      class="items-center gap-2 w-full lg:hidden"
      :class="showMobileSearch ? 'flex' : 'hidden'"
    >
      <!-- Container onde a barra de busca será exibida no mobile -->
      <div id="topbar-search-target-mobile" class="flex-1"></div>

      <!-- Botão com Ícone de Fechar (X) -->
      <button
        type="button"
        class="p-2 rounded-full hover:bg-surface-container text-on-surface-variant transition-colors flex-shrink-0"
        title="Fechar busca"
        @click="showMobileSearch = false"
      >
        <span class="material-symbols-outlined">close</span>
      </button>
    </div>
  </header>
</template>
