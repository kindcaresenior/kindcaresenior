export interface ResidentStatus {
  value: "active" | "leave" | "hospitalized" | "pre_admission" | "discharged" | "transferred" | "deceased";
  label: string;
  cssClass: string;
}

export interface ResidentCareStatus {
  value: "stable" | "under_observation" | "special_care";
  label: string;
  cssClass: string;
}

export interface MedicationResident {
  id: number;
  name: string | null;
  room: string | null;
  bed?: string | null;
}

export interface ResidentModel {
  id: number;
  name: string;
  age: number;
  birth_date: string;
  cpf: string | null;
  admission_date: string;
  discharge_date: string | null;
  room: string | null;
  status: ResidentStatus;
  care_status: ResidentCareStatus;
  photo_url: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;

  // Métodos de domínio
  getFormattedAdmissionDate(): string;
  getDaysSinceAdmission(): number;
  getFullStatusLabel(): string;
  getCareStatusLabel(): string;
  getInitials(): string;
  isActive(): boolean;
}

export const defaultResidentStatusMap: Record<ResidentStatus["value"], ResidentStatus> = {
  active: { value: "active", label: "Ativo", cssClass: "badge badge-success" },
  leave: { value: "leave", label: "Ausente / Licença", cssClass: "badge badge-warning" },
  hospitalized: { value: "hospitalized", label: "Hospitalizado", cssClass: "badge badge-danger" },
  pre_admission: { value: "pre_admission", label: "Pré-admissão", cssClass: "badge badge-primary" },
  discharged: { value: "discharged", label: "Alta / Demitido", cssClass: "badge badge-secondary" },
  transferred: { value: "transferred", label: "Transferido", cssClass: "badge badge-info" },
  deceased: { value: "deceased", label: "Óbito", cssClass: "badge badge-dark" },
};

export const defaultResidentCareStatusMap: Record<ResidentCareStatus["value"], ResidentCareStatus> = {
  stable: { value: "stable", label: "Estável", cssClass: "badge badge-success" },
  under_observation: { value: "under_observation", label: "Observação", cssClass: "badge badge-warning" },
  special_care: { value: "special_care", label: "Cuidados Especiais", cssClass: "badge badge-danger" },
};