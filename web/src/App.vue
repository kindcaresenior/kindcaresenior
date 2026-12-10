<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import AppSidebar from "@/components/AppSidebar.vue";
import AppTopbar from "@/components/AppTopbar.vue";
import AppBottomNav from "@/components/AppBottomNav.vue";
import MobileSecondaryMenu from "@/components/MobileSecondaryMenu.vue";
import AppToastContainer from "@/shared/components/AppToastContainer.vue";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

// A homepage pública (landing) e rotas de usuários não autenticados
// (ex.: login) não usam o shell do app — apenas o conteúdo da rota.
const showShell = computed(
  () => route.name !== "landing" && !route.meta.allowAuthenticated && !route.meta.hideShell && authStore.isAuthenticated,
);

// A sessão venceu com uma tela protegida aberta: sai dela e vai ao login.
const leavingExpired = computed(() => authStore.sessionExpired && route.meta.requiresAuth === true);

// Aguarda hidratação do token antes de renderizar as rotas protegidas.
const switchingSession = ref(false);
const leavingForFirstAccess = computed(() =>
  authStore.isAuthenticated && authStore.pendingAccountActions &&
  route.meta.requiresAuth === true && route.name !== "first-access",
);
const ready = computed(() => !authStore.hydrating && !switchingSession.value &&
  !leavingExpired.value && !leavingForFirstAccess.value,
);

let sessionChange = 0;
async function onStorage(event: StorageEvent) {
  if (event.key !== "token" && event.key !== null) return;
  if (event.storageArea && event.storageArea !== localStorage) return;
  const token = localStorage.getItem("token");
  if (token === authStore.getSessionToken()) return;
  const change = ++sessionChange;
  switchingSession.value = true;
  if (token && (authStore.getSessionToken() || authStore.sessionExpired || route.meta.requiresAuth)) {
    // Feature stores can outlive their views. Start with a clean app when
    // replacing a previous session so its data and pending work stay isolated.
    router.go(0);
    return;
  }
  try {
    const authenticated = await authStore.syncSession();
    if (change !== sessionChange) return;
    if (authenticated && (route.name === "login" || route.meta.requiresAuth)) {
      await router.replace({ name: "dashboard" });
    } else if (!authenticated && route.meta.requiresAuth && !authStore.sessionExpired) {
      await router.replace({ name: "login", query: { redirect: route.fullPath } });
    }
  } finally {
    if (change === sessionChange) switchingSession.value = false;
  }
}
onMounted(() => window.addEventListener("storage", onStorage));
onUnmounted(() => window.removeEventListener("storage", onStorage));

// Espera a tela ser desmontada: a confirmação de "sair sem salvar" não pode
// prender a pessoa em uma tela sem sessão.
watch(leavingExpired, async (leaving) => {
  if (!leaving) return;
  await nextTick();
  const redirect = route.name === "first-access" ? route.query.redirect : route.fullPath;
  router.replace({ name: "login", query: { redirect } });
});

watch(leavingForFirstAccess, async (leaving) => {
  if (!leaving) return;
  await nextTick();
  if (leavingForFirstAccess.value) {
    await router.replace({ name: "first-access", query: { redirect: route.fullPath } });
  }
});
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
