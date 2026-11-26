// Auth state management
// Integrado com a API real (Laravel + Sanctum). O token é persistido em
// localStorage e enviado pelo interceptor de requisição em shared/http.ts.
//
// Hidratação: o store expõe hydrate() que retorna uma Promise<boolean>.
// O router guard DEVE aguardar essa Promise antes de avaliar qualquer
// estado de autenticação. Isso elimina race conditions entre hidratação,
// router guard e renderização de componentes.

import { defineStore } from "pinia";
import { ref } from "vue";
import type { AuthUser, LoginCredentials } from "@/modules/auth/api";
import { translateApiMessage, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import {
  login as apiLogin,
  logout as apiLogout,
  fetchMe as apiFetchMe,
} from "@/modules/auth/api";

interface AuthError {
  response?: { data?: { message?: string } };
}

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AuthUser | null>(null);
  const isAuthenticated = ref(false);
  const hydrating = ref(true);

  // Promise cache da hidratação — escopo do setup (uma por instância do
  // store, que o Pinia mantém como singleton por aplicação). Não é reativa,
  // apenas referência interna compartilhada entre hydrate() e resetAuthState().
  let hydrationPromise: Promise<boolean> | null = null;

  async function login(credentials: LoginCredentials) {
    try {
      const { token, user: loggedUser, message } = await apiLogin(credentials);
      localStorage.setItem("token", token);
      user.value = loggedUser;
      isAuthenticated.value = true;
      hydrating.value = false;
      // Login confirma autenticação — hidratação futura deve resolver
      // imediatamente sem chamar /me novamente.
      hydrationPromise = Promise.resolve(true);
      return { success: true as const, message, user: loggedUser };
    } catch (err) {
      const message =
        translateApiMessage(translator, (err as AuthError)?.response?.data?.message) ||
        translator.t("auth.messages.loginFailed");
      return { success: false as const, message, user: null };
    }
  }

  async function logout() {
    try {
      await apiLogout();
    } catch {
      // ignora falhas de rede no logout
    }
    resetAuthState();
  }

  async function fetchMe() {
    try {
      const fetched = await apiFetchMe();
      user.value = fetched;
      isAuthenticated.value = true;
      return fetched;
    } catch {
      // Token inválido ou expirado — limpa estado
      localStorage.removeItem("token");
      user.value = null;
      isAuthenticated.value = false;
      return null;
    } finally {
      hydrating.value = false;
    }
  }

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
  function hydrate(): Promise<boolean> {
    if (hydrationPromise) {
      return hydrationPromise;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      // Sem token: hidratação instantânea.
      // Não altera isAuthenticated nem user — podem ter sido
      // definidos por setUser() nos testes.
      hydrating.value = false;
      hydrationPromise = Promise.resolve(false);
      return hydrationPromise;
    }

    // Com token: valida via /me. fetchMe() define isAuthenticated
    // e user no sucesso, ou limpa no erro.
    hydrationPromise = fetchMe().then((u) => !!u);
    return hydrationPromise;
  }

  function setUser(newUser: AuthUser | null) {
    user.value = newUser;
    isAuthenticated.value = !!newUser;
    hydrating.value = false;
  }

  // Limpa todo o estado de autenticação (inclusive o cache da
  // hidratação) para que a próxima chamada de hydrate() recomece
  // do zero. Compartilhado entre o logout() e o helper logout
  // exportado (usado pelo interceptor 401).
  function resetAuthState() {
    localStorage.removeItem("token");
    user.value = null;
    isAuthenticated.value = false;
    hydrating.value = false;
    hydrationPromise = null;
  }

  // Hidratação imediata na criação do store.
  // O router guard vai aguardar a mesma Promise (idempotente).
  hydrate();

  return {
    user,
    isAuthenticated,
    hydrating,
    login,
    logout,
    fetchMe,
    hydrate,
    setUser,
    resetAuthState,
  };
});

// Helpers utilizados pelos testes — definem estado diretamente,
// sem chamar /me. Requerem um Pinia ativo (setActivePinia).
export const setUser = (user: AuthUser | null) => {
  useAuthStore().setUser(user);
};

// Helper utilizado pelo interceptor 401 — não faz chamada de rede (a sessão
// já está inválida). Reseta o estado incluindo o cache de hidratação para
// que a próxima hydrate() recomece do zero.
export const logout = () => {
  useAuthStore().resetAuthState();
};