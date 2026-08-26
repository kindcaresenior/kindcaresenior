<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { fetchMe } from "@/modules/auth/api";

const router = useRouter();
const authStore = useAuthStore();
const isLoading = ref(false);
const error = ref<string | null>(null);

const credentials = ref({
  email: "",
  password: "",
});

// Se já estiver logado, redireciona para o dashboard
onMounted(async () => {
  if (authStore.isAuthenticated) {
    await fetchMe();
    router.push("/dashboard");
  }
});

const handleSubmit = async (e: Event) => {
  e.preventDefault();
  isLoading.value = true;
  error.value = null;

  const { success, message, user } = await authStore.login(credentials.value);

  if (success && user) {
    authStore.user = user;
    router.push("/dashboard");
  } else {
    error.value = message || "Credenciais inválidas";
  }

  isLoading.value = false;
};
</script>

<template>
  <section class="login-view" data-test="login-view">
    <div class="login-container card">
      <h1 class="headline-md text-on-surface">Login</h1>

      <form @submit.prevent="handleSubmit" data-test="login-form" class="login-form">
        <div v-if="error" class="error-banner" role="alert">
          <span>{{ error }}</span>
        </div>

        <div class="form-group">
          <label for="email" class="field-label">E-mail</label>
          <input
            id="email"
            type="email"
            v-model="credentials.email"
            name="email"
            class="field"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="password" class="field-label">Senha</label>
          <input
            id="password"
            type="password"
            v-model="credentials.password"
            name="password"
            class="field"
            required
            autocomplete="current-password"
          />
        </div>

        <button type="submit" :disabled="isLoading" class="btn-primary w-full" data-test="login-submit">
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
  background: var(--color-background);
  padding: 1rem;
}

.login-container {
  width: 100%;
  max-width: 400px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.5rem;
}

.login-form .error-banner {
  background: var(--color-error-container);
  color: var(--color-on-error-container);
  padding: 0.625rem 0.875rem;
  margin-bottom: 0.5rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.form-group {
  margin-bottom: 0.25rem;
}
</style>