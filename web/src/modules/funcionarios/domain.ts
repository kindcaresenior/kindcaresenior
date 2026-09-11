import { formatDate } from "@/shared/utils";

export function employeePositionBadgeClass(positionName?: string): string {
  switch (positionName?.toLowerCase()) {
    case "enfermeiro":
    case "enfermeiro chefe":
      return "badge badge-success";
    case "cuidador":
    case "cuidador sênior":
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
    default:
      return status;
  }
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

export function employeeDateLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return `${d}/${m}/${y}`;
  }
  return formatDate(value);
}

export function employeeCpfLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 11) return value;
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}