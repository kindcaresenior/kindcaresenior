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
    case "leave":
      return "Ausente / Licença";
    case "hospitalized":
      return "Hospitalizado";
    case "pre_admission":
      return "Pré-admissão";
    case "discharged":
      return "Alta / Demitido";
    case "transferred":
      return "Transferido";
    case "deceased":
      return "Óbito";
    default:
      return "—";
  }
}

export function statusClass(status: string | null | undefined): string {
  switch (status) {
    case "active":
      return "badge badge-success";
    case "hospitalized":
    case "transferred":
      return "badge badge-warning";
    case "deceased":
      return "badge badge-danger";
    default:
      return "badge badge-muted";
  }
}
