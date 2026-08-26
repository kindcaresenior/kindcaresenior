// Auth state - lido do useAuthStore do Pinia na aplicação real.
// Nos testes, os valores são definidos nos testes themselves.

import { computed } from "vue";
import { useAuthStore } from "../stores/auth";

// Named exports - Oxc/Vite compatible
export const AVAILABLE_ROLES = ["admin", "nurse", "caregiver", "familiar"];

export function roleLabel(role: string): string | undefined {
  const labels: Record<string, string> = {
    admin: "Administrador",
    nurse: "Enfermeiro",
    caregiver: "Cuidador",
    familiar: "Familiar",
  };
  return labels[role];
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