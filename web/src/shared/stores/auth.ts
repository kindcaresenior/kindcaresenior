// Auth state management
// Integrado com a API real (Laravel + Sanctum). O token é persistido em
// localStorage e enviado pelo interceptor de requisição em shared/http.ts.

import { reactive } from "vue";
import type { AuthUser, LoginCredentials } from "@/modules/auth/api";
import {
  login as apiLogin,
  logout as apiLogout,
  fetchMe as apiFetchMe,
} from "@/modules/auth/api";

interface AuthError {
  response?: { data?: { message?: string } };
}

let state: ReturnType<typeof createAuthState>;

function createAuthState() {
  return reactive({
    user: null as AuthUser | null,
    isAuthenticated: !!localStorage.getItem("token"),

    async login(credentials: LoginCredentials) {
      try {
        const { token, user, message } = await apiLogin(credentials);
        localStorage.setItem("token", token);
        state.user = user;
        state.isAuthenticated = true;
        return { success: true as const, message, user };
      } catch (err) {
        const message =
          (err as AuthError)?.response?.data?.message ??
          "Não foi possível entrar. Verifique seus dados.";
        return { success: false as const, message, user: null };
      }
    },

    async logout() {
      try {
        await apiLogout();
      } catch {
        // ignora falhas de rede no logout
      }
      localStorage.removeItem("token");
      state.user = null;
      state.isAuthenticated = false;
    },

    async fetchMe() {
      try {
        const user = await apiFetchMe();
        state.user = user;
        state.isAuthenticated = true;
        return user;
      } catch {
        return null;
      }
    },

    setUser(user: AuthUser | null) {
      state.user = user;
    },
  });
}

state = createAuthState();

export const isAuthenticated = () => state.isAuthenticated;

// Helpers utilizados pelos testes (não disparam chamadas de rede).
export const setUser = (user: AuthUser | null) => {
  state.user = user;
  state.isAuthenticated = !!user;
};

export const logout = () => {
  localStorage.removeItem("token");
  state.user = null;
  state.isAuthenticated = false;
};

export const useAuthStore = () => state;
