export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

export function statusLabel(status: string | null | undefined): string {
  switch (status) {
    case "active":
      return "Ativo";
    case "discharged":
      return "Desligado";
    case "transferred":
      return "Transferido";
    default:
      return "—";
  }
}

export function statusClass(status: string | null | undefined): string {
  switch (status) {
    case "active":
      return "badge badge-success";
    case "discharged":
      return "badge badge-muted";
    case "transferred":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}
