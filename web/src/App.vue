<script setup lang="ts">
import { computed } from "vue";
import { useAuthStore } from "@/shared/stores/auth";
import { usePermission } from "@/shared/composables/usePermission";
import { useRouter as router } from "@/router";
import HelloWorld from "@/components/HelloWorld.vue";
import "./style.css";

const authStore = useAuthStore();
const isAuthenticated = computed(() => authStore. isAuthenticated);
const { user, logout } = useAuthStore();
const { hasRole } = usePermission();
const showAdminMenu = computed(() => isAuthenticated.value && hasRole("admin"));
const showResidentMenu = computed(() =>
  isAuthenticated.value && hasRole(["admin", "enfermeiro", "cuidador"])
);

const handleLogout = async () => {
  await logout();
  router.push("/login");
};
</script>

<template>
  <nav v-if="showAdminMenu" class="main-nav">
    <a href="#" @click.prevent="handleLogout" data-test="logout-btn">
      Sair
    </a>
    <RouterLink to="/instituicoes" data-test="nav-instituicoes">Instituições</RouterLink>
    <RouterLink to="/usuarios" data-test="nav-usuarios">Usuários</RouterLink>
    <RouterLink to="/residentes" data-test="nav-residentes">Residentes</RouterLink>
  </nav>

  <nav v-else-if="showResidentMenu" class="main-nav">
    <a href="#" @click.prevent="handleLogout" data-test="logout-btn">
      Sair
    </a>
    <RouterLink to="/instituicoes" data-test="nav-instituicoes">Instituições</RouterLink>
    <RouterLink to="/usuarios" data-test="nav-usuarios">Usuários</RouterLink>
    <RouterLink to="/residentes" data-test="nav-residentes">Residentes</RouterLink>
  </nav>

  <nav v-else class="main-nav">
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