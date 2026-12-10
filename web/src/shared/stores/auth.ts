// Auth state management
// Integrado com a API real (Laravel + Sanctum). O token é persistido em
// localStorage e enviado pelo interceptor de requisição em shared/http.ts.
//
// Hidratação: o store expõe hydrate() que retorna uma Promise<boolean>.
// O router guard DEVE aguardar essa Promise antes de avaliar qualquer
// estado de autenticação. Isso elimina race conditions entre hidratação,
// router guard e renderização de componentes.

import { defineStore } from "pinia";
import { computed, nextTick, ref } from "vue";
import type { AuthUser, LoginCredentials, LoginResponse } from "@/modules/auth/api";
import { translateApiMessage, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import {
  cancelLoginCode as apiCancelLoginCode,
  login as apiLogin,
  loginWithCode as apiLoginWithCode,
  resendLoginCode as apiResendLoginCode,
  logout as apiLogout,
  fetchMe as apiFetchMe,
} from "@/modules/auth/api";

interface AuthError {
  response?: {
    status?: number;
    headers?: Record<string, unknown>;
    data?: { code?: string; message?: string; challenge_ended?: boolean; resend_in?: number; resends_remaining?: number };
  };
}

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AuthUser | null>(null);
  const isAuthenticated = ref(false);
  const hydrating = ref(true);
  // A API recusou o token: a tela de login avisa e o App leva até ela.
  const sessionExpired = ref(false);
  const expiredTemporaryPassword = ref(false);
  const needsPasswordChange = computed(() => user.value?.pending_actions?.includes("password_change") ?? false);
  const needsTermsAcceptance = computed(() => user.value?.pending_actions?.includes("terms_acceptance") ?? false);
  // Pendências que mantêm a conta no primeiro acesso (TASK-781a/781b).
  const pendingAccountActions = computed(() => needsPasswordChange.value || needsTermsAcceptance.value);

  // Promise cache da hidratação — escopo do setup (uma por instância do
  // store, que o Pinia mantém como singleton por aplicação). Não é reativa,
  // apenas referência interna compartilhada entre hydrate() e resetAuthState().
  let hydrationPromise: Promise<boolean> | null = null;
  let sessionToken = localStorage.getItem("token");

  function getSessionToken() {
    return sessionToken;
  }

  async function syncSession() {
    const stored = localStorage.getItem("token");
    if (stored === sessionToken) return hydrate();
    if (!stored) {
      expireSession();
      return false;
    }

    clearAuthState();
    hydrating.value = true;
    // Unmount views from the previous session before adopting the new token.
    await nextTick();
    if (localStorage.getItem("token") !== stored) return syncSession();
    sessionToken = stored;
    return hydrate();
  }

  async function login(credentials: LoginCredentials) {
    try {
      if (await syncSession()) return { success: true as const, existingSession: true };
      const response = await apiLogin(credentials);
      if (!("challenge" in response)) return await startSession(response);
      if (await syncSession()) {
        // Another tab signed in meanwhile: do not leave this login open.
        await cancelLoginCode(response.challenge);
        return { success: true as const, existingSession: true };
      }
      return { success: false as const, message: "", user: null, challenge: response };
    } catch (err) {
      const response = (err as AuthError)?.response;
      const message = response?.status === 422 && response.data?.code !== "temporary_password_expired"
        ? translator.t("errors.api.invalidCredentials")
        : loginErrorMessage(err);
      return { success: false as const, message, user: null };
    }
  }

  async function loginWithCode(challenge: string, code: string) {
    try {
      if (await syncSession()) {
        await cancelLoginCode(challenge);
        return { success: true as const, existingSession: true };
      }
      return await startSession(await apiLoginWithCode(challenge, code));
    } catch (err) {
      const data = (err as AuthError)?.response?.data;
      return {
        success: false as const,
        challengeEnded: data?.challenge_ended === true,
        temporaryPasswordExpired: data?.code === "temporary_password_expired",
        message: loginErrorMessage(err),
      };
    }
  }

  /** false: the login may still be open and refuse the password until it expires. */
  async function cancelLoginCode(challenge: string) {
    try {
      await apiCancelLoginCode(challenge);
      return true;
    } catch {
      return false;
    }
  }

  async function resendLoginCode(challenge: string) {
    try {
      return { success: true as const, resend: await apiResendLoginCode(challenge) };
    } catch (err) {
      const response = (err as AuthError)?.response;
      return {
        success: false as const,
        challengeEnded: response?.data?.challenge_ended === true,
        message: loginErrorMessage(err),
        retryIn: response?.data?.resend_in ?? Number(response?.headers?.["retry-after"]),
        remaining: response?.data?.resends_remaining,
      };
    }
  }

  function loginErrorMessage(err: unknown) {
    return translateApiMessage(translator, (err as AuthError)?.response?.data?.message) ||
      translator.t("auth.messages.loginFailed");
  }

  async function startSession({ token, user: loggedUser, message }: LoginResponse) {
    if (await syncSession()) {
      // Another tab finished signing in while this request was in flight.
      return { success: true as const, existingSession: true };
    }
    sessionToken = token;
    localStorage.setItem("token", token);
    user.value = loggedUser;
    isAuthenticated.value = true;
    sessionExpired.value = false;
    expiredTemporaryPassword.value = false;
    hydrating.value = false;
    // Login confirma autenticação — hidratação futura deve resolver
    // imediatamente sem chamar /me novamente.
    hydrationPromise = Promise.resolve(true);
    return { success: true as const, existingSession: false, message, user: loggedUser };
  }

  async function logout() {
    const sentToken = sessionToken;
    try {
      await apiLogout();
    } catch {
      // ignora falhas de rede no logout
    }
    if (sessionToken === sentToken) resetAuthState();
  }

  async function fetchMe() {
    const sentToken = sessionToken;
    try {
      const fetched = await apiFetchMe();
      if (sentToken !== sessionToken || sentToken !== localStorage.getItem("token")) return null;
      user.value = fetched;
      isAuthenticated.value = true;
      return fetched;
    } catch {
      if (expiredTemporaryPassword.value) return null;
      // Token inválido ou expirado — limpa estado, sem apagar o token de um
      // login feito em outra aba enquanto a resposta não chegava.
      if (sentToken !== sessionToken) return null;
      if (localStorage.getItem("token") === sentToken) {
        localStorage.removeItem("token");
        sessionToken = null;
      }
      user.value = null;
      isAuthenticated.value = false;
      return null;
    } finally {
      if (sentToken === sessionToken || !sessionToken) hydrating.value = false;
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

    if (!sessionToken) {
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
    sessionToken = localStorage.getItem("token");
    user.value = newUser;
    isAuthenticated.value = !!newUser;
    hydrating.value = false;
  }

  // Limpa todo o estado de autenticação (inclusive o cache da
  // hidratação) para que a próxima chamada de hydrate() recomece
  // do zero. Compartilhado entre o logout() e o helper logout
  // exportado e o expireSession() (usado pelo interceptor 401).
  function resetAuthState() {
    if (localStorage.getItem("token") === sessionToken) localStorage.removeItem("token");
    sessionToken = null;
    clearAuthState();
  }

  function clearAuthState() {
    user.value = null;
    isAuthenticated.value = false;
    hydrating.value = false;
    hydrationPromise = null;
    sessionExpired.value = false;
    expiredTemporaryPassword.value = false;
  }

  function requirePasswordChange() {
    if (user.value && !needsPasswordChange.value) {
      user.value = { ...user.value, pending_actions: [...(user.value.pending_actions ?? []), "password_change"] };
    }
  }

  /** The API refused a call with `terms_acceptance_required`: mark it pending. */
  function requireTermsAcceptance() {
    if (user.value && !needsTermsAcceptance.value) {
      user.value = { ...user.value, pending_actions: [...(user.value.pending_actions ?? []), "terms_acceptance"] };
    }
  }

  function expireSession(temporaryPassword = false) {
    resetAuthState();
    sessionExpired.value = true;
    expiredTemporaryPassword.value = temporaryPassword;
  }

  hydrate();

  return {
    user,
    isAuthenticated,
    hydrating,
    sessionExpired,
    expiredTemporaryPassword,
    needsPasswordChange,
    needsTermsAcceptance,
    pendingAccountActions,
    requirePasswordChange,
    requireTermsAcceptance,
    getSessionToken,
    syncSession,
    login,
    loginWithCode,
    cancelLoginCode,
    resendLoginCode,
    logout,
    fetchMe,
    hydrate,
    setUser,
    resetAuthState,
    expireSession,
  };
});

// Helpers utilizados pelos testes — definem estado diretamente,
// sem chamar /me. Requerem um Pinia ativo (setActivePinia).
export const setUser = (user: AuthUser | null) => {
  useAuthStore().setUser(user);
};

// Helper dos testes — não faz chamada de rede. Reseta o estado incluindo o
// cache de hidratação para que a próxima hydrate() recomece do zero.
export const logout = () => {
  useAuthStore().resetAuthState();
};
