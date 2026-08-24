<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../../../shared/stores/auth";
import { login, fetchMe } from "../../../modules/auth/api";
import { usePermission } from "../../../shared/composables/usePermission";

const router = useRouter();
const authStore = useAuthStore();
const { hasRole } = usePermission();
const isLoading = ref(false);
const error = ref<string | null>(null);

const credentials = ref({
  email: "",
  password: "",
});

// Se já estiver logado, redireciona para home
onMounted(async () => {
  if (authStore.isAuthenticated) {
    await fetchMe();
    router.push("/");
  }
});

const handleSubmit = async (e: Event) => {
  e.preventDefault();
  isLoading.value = true;
  error.value = null;

  const { success, message, user } = await authStore.login(credentials.value);

  if (success && user) {
    authStore.user = user;
    router.push("/");
  } else {
    error.value = message || "Credenciais inválidas";
  }

  isLoading.value = false;
};
</script>

<template>
  <section class="login-view" data-test="login-view">
    <div class="login-container">
      <h1>Login</h1>

      <form @submit.prevent="handleSubmit" data-test="login-form" class="login-form">
        <div v-if="error" class="error-banner" role="alert">
          <span>{{ error }}</span>
        </div>

        <div class="form-group">
          <label for="email">E-mail</label>
          <input
            id="email"
            type="email"
            v-model="credentials.email"
            name="email"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="password">Senha</label>
          <input
            id="password"
            type="password"
            v-model="credentials.password"
            name="password"
            required
            autocomplete="current-password"
          />
        </div>

        <button type="submit" :disabled="isLoading" data-test="login-submit">
          <span v-if="isLoading">Logando...</span>
          <span v-else>Entrar</span>
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.login-view {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f4f8;
  padding: 1rem;
}

.login-container {
  width: 100%;
  max-width: 400px;
  padding: 2rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.login-view h1 {
  text-align: center;
  margin-bottom: 1.5rem;
  color: #31323f;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.login-form .error-banner {
  background: #fef2f2;
  color: #dc2626;
  padding: 0.5rem;
  margin-bottom: 1rem;
  border-radius: 4px;
  font-size: 0.875rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  color: #6b7280;
}

.form-group input {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  font-size: 1rem;
  transition: border-color 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: #3b82f6;
}

.login-form button {
  width: 100%;
  padding: 0.75rem;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.login-form button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.login-form button:hover:not(:disabled) {
  background-color: #2563eb;
}
</style>