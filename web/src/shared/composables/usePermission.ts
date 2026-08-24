// Auth state - lido a partir da variável global em src/shared/stores/auth.ts
// No app real, usePermission lê do useAuthStore(); nos testes, lê da variável global storedUser.

import { storedUser } from "../stores/auth";

// No app real, usePermission lê do useAuthStore(); nos testes, lê de storedUser.

export function hasRole(role: string | string[]): boolean {
  const userRoles = storedUser?.roles ?? [];

  if (typeof role === "string") {
    return userRoles.includes(role);
  }

  return role.some((r: string) => userRoles.includes(r));
}

export function roleLabel(role: string): string | undefined {
  const labels: Record<string, string> = {
    admin: "Administrador",
    nurse: "Enfermeiro",
    caregiver: "Cuidador",
    familiar: "Familiar",
  };
  return labels[role];
}

export const AVAILABLE_ROLES = ["admin", "nurse", "caregiver", "familiar"];