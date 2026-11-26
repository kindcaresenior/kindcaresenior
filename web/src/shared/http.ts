import axios from "axios";
import { logout } from "@/shared/stores/auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
  headers: { "Content-Type": "application/json" },
});

// ─── Request interceptor ────────────────────────────────────────────
// Anexa Bearer token em toda requisição. O Axios sempre fornece
// config.headers como instância de AxiosHeaders, então .set() é seguro.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// ─── Response interceptor ───────────────────────────────────────────
// Em 401 (Unauthorized): sessão inválida/expirada.
// Limpa estado local e redireciona para /login.
// Protegido contra chamadas múltiplas: só executa logout se o token
// ainda existir no localStorage, evitando loops de logout/redirect.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem("token")) {
      logout();
    }
    return Promise.reject(error);
  },
);

export default api;
