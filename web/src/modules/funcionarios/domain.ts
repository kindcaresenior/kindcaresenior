import type { EmployeePositionCode } from "./types";

// Badge color by position code, never by the free-text name (TASK-750).
// Codes without a color of their own, and unclassified positions, are muted.
const POSITION_BADGE_CLASS: Partial<Record<EmployeePositionCode, string>> = {
  nurse: "badge badge-success",
  caregiver: "badge badge-warning",
};

export function employeePositionBadgeClass(code?: EmployeePositionCode | null): string {
  return (code && POSITION_BADGE_CLASS[code]) || "badge badge-muted";
}

/**
 * Chave de catálogo do status operacional. A view traduz (`t(te(key) ? key :
 * status)`), então status novo da API não vira caminho de chave quebrado.
 */
export function employeeStatusLabelKey(status: string): string {
  return `employees.status.${status}`;
}

/**
 * Chave de catálogo do tipo de ala. Mesma regra do status: só a chave sai daqui.
 */
export function wingTypeLabelKey(type: string): string {
  return `employees.wingType.${type}`;
}

export function employeeStatusDotClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-primary";
    default:
      return "bg-outline";
  }
}

export function employeeStatusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "badge badge-success";
    default:
      return "badge badge-muted";
  }
}

export function employeeInitials(name: string | undefined): string {
  const safe = (name ?? "").trim();
  return (
    safe
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("") || "?"
  );
}

export function employeeCpfLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 11) return value;
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}