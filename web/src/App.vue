<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import AppSidebar from "@/components/AppSidebar.vue";
import AppTopbar from "@/components/AppTopbar.vue";
import AppToastContainer from "@/shared/components/AppToastContainer.vue";

const route = useRoute();
const authStore = useAuthStore();

// Restaura dados do usuário (incluindo roles) ao recarregar a página.
// O token fica em localStorage, mas state.user precisa ser buscado via /me.
onMounted(async () => {
  if (authStore.isAuthenticated && !authStore.user) {
    await authStore.fetchMe();
  }
});

// A homepage pública (landing) e rotas de usuários não autenticados
// (ex.: login) não usam o shell do app — apenas o conteúdo da rota.
const showShell = computed(
  () => route.name !== "landing" && authStore.isAuthenticated,
);
</script>

<template>
  <template v-if="!showShell">
    <router-view />
  </template>
  <template v-else>
    <div class="app-shell flex min-h-screen bg-background">
      <AppSidebar />
      <div class="app-main flex-1 flex flex-col min-h-0">
        <AppTopbar />
        <main class="flex-1">
          <router-view />
        </main>
      </div>
    </div>
    <AppToastContainer />
  </template>
</template>
