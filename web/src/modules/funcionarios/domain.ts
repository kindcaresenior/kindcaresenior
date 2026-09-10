import { formatDate } from "@/shared/utils";

export function employeeRoleBadgeClass(role: string): string {
  switch (role) {
    case "nurse":
      return "badge badge-success";
    case "caregiver":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}

export function employeeStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Ativo";
    case "inactive":
      return "Inativo";
    case "on_leave":
      return "Afastado";
    default:
      return status;
  }
}

export function employeeStatusDotClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-primary";
    case "on_leave":
      return "bg-tertiary";
    default:
      return "bg-outline";
  }
}

export function employeeStatusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "badge badge-success";
    case "on_leave":
      return "badge badge-warning";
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

export function employeeDateLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return `${d}/${m}/${y}`;
  }
  return formatDate(value);
}