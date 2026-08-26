<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { usePermission } from "@/shared/composables/usePermission";
import { useRouter as router } from "@/router";
import "./style.css";

const route = useRoute();
const authStore = useAuthStore();
const isAuthenticated = computed(() => authStore. isAuthenticated);
const { user, logout } = useAuthStore();
const { hasRole } = usePermission();
const showAdminMenu = computed(() => isAuthenticated.value && hasRole("admin"));
const showResidentMenu = computed(() =>
  isAuthenticated.value && hasRole(["admin", "enfermeiro", "cuidador"])
);

// A homepage pública (landing) renderiza sozinha, com sua própria navegação.
const isLanding = computed(() => route.name === "landing");

const handleLogout = async () => {
  await logout();
  router.push("/login");
};
</script>

<template>
  <template v-if="!isLanding">
    <nav v-if="showAdminMenu" class="main-nav">
      <a href="#" @click.prevent="handleLogout" class="nav-link" data-test="logout-btn">
        Sair
      </a>
      <RouterLink to="/instituicoes" class="nav-link" data-test="nav-instituicoes">Instituições</RouterLink>
      <RouterLink to="/usuarios" class="nav-link" data-test="nav-usuarios">Usuários</RouterLink>
      <RouterLink to="/residentes" class="nav-link" data-test="nav-residentes">Residentes</RouterLink>
    </nav>

    <nav v-else-if="showResidentMenu" class="main-nav">
      <a href="#" @click.prevent="handleLogout" class="nav-link" data-test="logout-btn">
        Sair
      </a>
      <RouterLink to="/instituicoes" class="nav-link" data-test="nav-instituicoes">Instituições</RouterLink>
      <RouterLink to="/usuarios" class="nav-link" data-test="nav-usuarios">Usuários</RouterLink>
      <RouterLink to="/residentes" class="nav-link" data-test="nav-residentes">Residentes</RouterLink>
    </nav>

    <nav v-else class="main-nav">
      <a href="#" @click.prevent="handleLogout" class="nav-link" data-test="logout-btn">
        Sair
      </a>
      <RouterLink to="/instituicoes" class="nav-link" data-test="nav-instituicoes">Instituições</RouterLink>
      <RouterLink to="/usuarios" class="nav-link" data-test="nav-usuarios">Usuários</RouterLink>
    </nav>

    <p v-if="isAuthenticated && !showAdminMenu" class="user-info body-md text-on-surface-variant">
      Logado como {{ user?.name }}
    </p>
  </template>

  <router-view />
</template>

<style scoped>
.main-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--color-surface-container-highest);
  border-bottom: 1px solid var(--color-outline-variant);
  padding: 0.75rem 1.5rem;
  flex-wrap: wrap;
}

.nav-link {
  color: var(--color-on-surface-variant);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.875rem;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-md);
  transition: color 0.2s ease, background-color 0.2s ease;
}

.nav-link:hover {
  color: var(--color-primary);
  background: var(--color-surface-container-low);
}

.nav-link.router-link-exact-active {
  color: var(--color-primary);
}

.user-info {
  padding: 1rem 1.5rem;
}
</style>