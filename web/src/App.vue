<script setup lang="ts">
import { computed } from "vue";
import { useAuthStore } from "./shared/stores/auth";
import { usePermission } from "./shared/composables/usePermission";
import { useRouter } from "./router";

const authStore = useAuthStore();
const isAuthenticated = computed(() => authStore.isLoggedIn);
const { user, logout } = useAuthStore();
const { hasRole } = usePermission();
const router = useRouter();
const showAdminMenu = computed(() => isAuthenticated.value && hasRole("admin"));
</script>

<template>
  <nav v-if="showAdminMenu" class="main-nav">
    <a href="#" @click.prevent="handleLogout" data-test="logout-btn">
      Sair
    </a>
    <RouterLink to="/instituicoes" data-test="nav-instituicoes">Instituições</RouterLink>
    <RouterLink to="/usuarios" data-test="nav-usuarios">Usuários</RouterLink>
  </nav>

  <HelloWorld />

  <p v-if="isAuthenticated && !showAdminMenu" class="user-info">
    Logado como {{ user?.name }}
  </p>
</template>

<script>
export default {
  methods: {
    async handleLogout() {
      await logout();
      router.push("/login");
    },
  },
};
</script>