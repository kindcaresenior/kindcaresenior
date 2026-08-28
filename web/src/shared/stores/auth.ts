// Auth state management
// Integrado com a API real (Laravel + Sanctum). O token é persistido em
// localStorage e enviado pelo interceptor de requisição em shared/http.ts.
//
// Hidratação: o store expõe hydrate() que retorna uma Promise<boolean>.
// O router guard DEVE aguardar essa Promise antes de avaliar qualquer
// estado de autenticação. Isso elimina race conditions entre hidratação,
// router guard e renderização de componentes.

import { reactive } from "vue";
import type { AuthUser, LoginCredentials } from "@/modules/auth/api";
import { localizeApiMessage } from "@/shared/errors";
import {
  login as apiLogin,
  logout as apiLogout,
  fetchMe as apiFetchMe,
} from "@/modules/auth/api";

interface AuthError {
  response?: { data?: { message?: string } };
}

let state: ReturnType<typeof createAuthState>;

// Promise cache da hidratação — escopo de módulo (instância única do store).
// Não é reativa, apenas referência interna compartilhada entre o estado
// reativo e o helper `logout` exportado.
let _hydrationPromise: Promise<boolean> | null = null;

function createAuthState() {
  const s = reactive({
    user: null as AuthUser | null,
    isAuthenticated: false,
    hydrating: true,

    async login(credentials: LoginCredentials) {
      try {
        const { token, user, message } = await apiLogin(credentials);
        localStorage.setItem("token", token);
        s.user = user;
        s.isAuthenticated = true;
        s.hydrating = false;
        // Login confirma autenticação — hidratação futura deve resolver
        // imediatamente sem chamar /me novamente.
        _hydrationPromise = Promise.resolve(true);
        return { success: true as const, message, user };
      } catch (err) {
        const message =
          localizeApiMessage((err as AuthError)?.response?.data?.message) ||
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
      resetAuthState();
    },

    async fetchMe() {
      try {
        const user = await apiFetchMe();
        s.user = user;
        s.isAuthenticated = true;
        return user;
      } catch {
        // Token inválido ou expirado — limpa estado
        localStorage.removeItem("token");
        s.user = null;
        s.isAuthenticated = false;
        return null;
      } finally {
        s.hydrating = false;
      }
    },

    /**
     * Valida o token (se existente) via /me e retorna Promise<boolean>.
     * - true  = sessão confirmada
     * - false = sem token ou token inválido
     *
     * Idempotente: sempre retorna a mesma Promise para um ciclo de
     * hidratação. Múltiplas chamadas não disparam chamadas duplicadas.
     *
     * O router guard DEVE chamar `await authStore.hydrate()` antes
     * de avaliar requiresAuth ou roles.
     */
    hydrate(): Promise<boolean> {
      if (_hydrationPromise) {
        return _hydrationPromise;
      }

      const token = localStorage.getItem("token");
      if (!token) {
        // Sem token: hidratação instantânea.
        // Não altera isAuthenticated nem user — podem ter sido
        // definidos por setUser() nos testes.
        s.hydrating = false;
        _hydrationPromise = Promise.resolve(false);
        return _hydrationPromise;
      }

      // Com token: valida via /me. fetchMe() define isAuthenticated
      // e user no sucesso, ou limpa no erro.
      _hydrationPromise = s.fetchMe().then((user) => !!user);
      return _hydrationPromise;
    },

    setUser(user: AuthUser | null) {
      s.user = user;
    },
  });

  // Limpa todo o estado de autenticação (inclusive o cache da
  // hidratação) para que a próxima chamada de hydrate() recomece
  // do zero. Compartilhado entre o método reativo logout() e o
  // helper logout exportado (usado pelo interceptor 401).
  function resetAuthState() {
    localStorage.removeItem("token");
    s.user = null;
    s.isAuthenticated = false;
    s.hydrating = false;
    _hydrationPromise = null;
  }

  // Hidratação imediata na criação do store.
  // O router guard vai aguardar a mesma Promise (idempotente).
  s.hydrate();

  return s;
}

state = createAuthState();

export const isAuthenticated = () => state.isAuthenticated;

// Helpers utilizados pelos testes — definem estado diretamente,
// sem chamar /me. O hydrating é finalizado para que o router
// guard não bloqueie a navegação.
export const setUser = (user: AuthUser | null) => {
  state.user = user;
  state.isAuthenticated = !!user;
  state.hydrating = false;
};

export const logout = () => {
  // Usado pelo interceptor 401 — não faz chamada de rede (a sessão
  // já está inválida). Reseta estado incluindo o cache de hidratação
  // para que a próxima hydrate() recomece do zero.
  localStorage.removeItem("token");
  state.user = null;
  state.isAuthenticated = false;
  state.hydrating = false;
  _hydrationPromise = null;
};

export const useAuthStore = () => state;
