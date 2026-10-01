// Auth state - lido do useAuthStore do Pinia na aplicação real.
// Nos testes, os valores são definidos nos testes themselves.

import { computed } from "vue";
import { useAuthStore } from "../stores/auth";

// Named exports - Oxc/Vite compatible
export const AVAILABLE_ROLES = ["admin", "nurse", "caregiver", "familiar"];

// Chave de catálogo do rótulo de um role. A chave é o valor do enum
// UserRole (inglês, vindo da API) — ver AGENTS.md. Role desconhecido
// devolve o próprio valor da API: em um `t()` ele cai no texto como está,
// em vez de exibir um caminho de chave na tela.
export function roleLabelKey(role: string): string {
  return AVAILABLE_ROLES.includes(role) ? `common.roles.${role}` : role;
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