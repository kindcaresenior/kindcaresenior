import axios from "axios";
import { useAuthStore } from "@/shared/stores/auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
  headers: { "Content-Type": "application/json" },
});

// ─── Request interceptor ────────────────────────────────────────────
// Anexa Bearer token em toda requisição. O Axios sempre fornece
// config.headers como instância de AxiosHeaders, então .set() é seguro.
// Se outra aba trocou o token, esta tela ainda é da sessão anterior: a
// requisição é cancelada para não agir em nome de outra pessoa.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    if (token !== useAuthStore().getSessionToken()) {
      throw new axios.CanceledError();
    }
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// ─── Response interceptor ───────────────────────────────────────────
// Em 401 (Unauthorized): sessão inválida/expirada.
// Limpa o estado local; o App.vue leva à tela de login com o aviso.
// O que conta é o token ENVIADO, não o que está guardado quando a resposta
// chega: um 401 atrasado não pode derrubar um login mais novo, e uma aba
// cujo token outra aba já removeu também precisa sair da tela.
// Em /logout a pessoa já está saindo: não há o que avisar.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.url !== "/logout") {
      const sent = error.config?.headers?.get?.("Authorization");
      const authStore = useAuthStore();
      const token = localStorage.getItem("token");
      if (token ? sent === `Bearer ${token}` : authStore.isAuthenticated) {
        authStore.expireSession();
      }
    }
    return Promise.reject(error);
  },
);

export default api;
