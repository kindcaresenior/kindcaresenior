<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import AppSidebar from "@/components/AppSidebar.vue";
import AppTopbar from "@/components/AppTopbar.vue";
import AppBottomNav from "@/components/AppBottomNav.vue";
import MobileSecondaryMenu from "@/components/MobileSecondaryMenu.vue";
import AppToastContainer from "@/shared/components/AppToastContainer.vue";

const route = useRoute();
const authStore = useAuthStore();

// A homepage pública (landing) e rotas de usuários não autenticados
// (ex.: login) não usam o shell do app — apenas o conteúdo da rota.
const showShell = computed(
  () => route.name !== "landing" && !route.meta.allowAuthenticated && authStore.isAuthenticated,
);

// Aguarda hidratação do token antes de renderizar as rotas protegidas.
const ready = computed(() => !authStore.hydrating);
</script>

<template>
  <!-- Loading: aguarda validação do token no startup -->
  <div v-if="!ready" class="flex items-center justify-center min-h-screen bg-background">
    <span class="material-symbols-outlined text-primary text-4xl animate-spin">progress_activity</span>
  </div>

  <template v-else-if="!showShell">
    <router-view />
  </template>
  <template v-else>
    <!-- Desktop (md+): shell preso à viewport — a rolagem acontece só no
         `main`, com topbar e sidebar fixos. Mobile: o documento inteiro rola
         (a BottomNav é fixed) e o `pb-20` do `main` reserva o espaço dela. -->
    <div class="app-shell flex min-h-screen md:min-h-0 md:h-screen md:overflow-hidden bg-background">
      <AppSidebar />
      <div class="app-main flex-1 flex flex-col min-h-0 min-w-0">
        <AppTopbar />
        <!-- md:relative: só o <main> rola no desktop; sem ancestral posicionado,
             elementos absolute do conteúdo (ex.: campos sr-only) escapam da rolagem
             dele e esticam a página, criando uma segunda barra (TASK-747). -->
        <main class="flex-1 min-w-0 min-h-0 md:relative md:overflow-y-auto md:scrollbar-thin pb-20 md:pb-0">
          <router-view />
        </main>
      </div>
    </div>
    <AppBottomNav />
    <MobileSecondaryMenu />
    <AppToastContainer />
  </template>
</template>
