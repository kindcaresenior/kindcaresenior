// Auth state - lido do useAuthStore do Pinia na aplicação real.
// Nos testes, os valores são definidos nos testes themselves.

import { computed } from "vue";
import { useAuthStore } from "../stores/auth";
import { i18n } from "@/i18n";

// Named exports - Oxc/Vite compatible
// Papéis atribuíveis nos formulários do módulo `users`. NÃO use esta lista
// para rotular papéis — use `roleLabelKey()`. `nutritionist` fica fora daqui
// até uma task torná-lo atribuível no formulário (o backend já o suporta).
export const AVAILABLE_ROLES = ["admin", "head_nurse", "nurse", "caregiver", "doctor", "familiar"];

// Chave de catálogo do rótulo de um role. A chave é o valor do enum
// UserRole (inglês, vindo da API) — ver AGENTS.md. Decide pela existência
// da chave no catálogo (`te`), NÃO por `AVAILABLE_ROLES`: um papel pode ter
// rótulo traduzido sem ser atribuível no formulário (`nutritionist`). Role
// sem rótulo no catálogo devolve o próprio valor da API: em um `t()` ele cai
// no texto como está, em vez de exibir um caminho de chave na tela.
export function roleLabelKey(role: string): string {
  const key = `common.roles.${role}`;
  return i18n.global.te(key) ? key : role;
}

// usePermission hook - returned as function for Vue composition API
export function usePermission() {
  const authStore = useAuthStore();
  const userRoles = computed(() => authStore.user?.roles ?? []);

  function hasRole(role: string | string[]): boolean {
    const roles = userRoles.value;
    if (typeof role === "string") {
      return roles.includes(role);
    }
    return role.some((r: string) => roles.includes(r));
  }

  const isAdmin = computed(() => hasRole("admin"));

  return { hasRole, isAdmin };
}