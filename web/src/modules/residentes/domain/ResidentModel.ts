import type { ResidentWing } from "../api";

// Rótulos são CHAVES DE CATÁLOGO, nunca texto: o `.ts` puro não tem `t()`.
// A chave é `residents.status.<valor da API>` e quem exibe traduz no call
// site (`t(resident.status.labelKey)`), o que mantém o badge igual em qualquer
// idioma sem duplicar mapa de conversão (ver `messages.ts`).
export interface ResidentStatus {
  value: "active" | "leave" | "hospitalized" | "pre_admission" | "discharged" | "transferred" | "deceased";
  labelKey: string;
  cssClass: string;
}

export interface ResidentCareStatus {
  value: "stable" | "under_observation" | "special_care";
  labelKey: string;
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
  discharged_at: string | null;
  room: string | null;
  status: ResidentStatus;
  care_status: ResidentCareStatus;
  photo_url: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  wing: ResidentWing | null;

  // Métodos de domínio. NÃO há método de data formatada aqui: formatar data é
  // responsabilidade do componente (`d()` do `useLocale()`), porque o mapper
  // precisa continuar puro e respeitar o idioma ativo.
  getDaysSinceAdmission(): number;
  getFullStatusKey(): string;
  getCareStatusKey(): string;
  getInitials(): string;
  isActive(): boolean;
}

export const defaultResidentStatusMap: Record<ResidentStatus["value"], ResidentStatus> = {
  active: { value: "active", labelKey: "residents.status.active", cssClass: "badge badge-success" },
  leave: { value: "leave", labelKey: "residents.status.leave", cssClass: "badge badge-warning" },
  hospitalized: { value: "hospitalized", labelKey: "residents.status.hospitalized", cssClass: "badge badge-danger" },
  pre_admission: { value: "pre_admission", labelKey: "residents.status.pre_admission", cssClass: "badge badge-muted" },
  discharged: { value: "discharged", labelKey: "residents.status.discharged", cssClass: "badge badge-muted" },
  transferred: { value: "transferred", labelKey: "residents.status.transferred", cssClass: "badge badge-warning" },
  deceased: { value: "deceased", labelKey: "residents.status.deceased", cssClass: "badge badge-danger" },
};

export const defaultResidentCareStatusMap: Record<ResidentCareStatus["value"], ResidentCareStatus> = {
  stable: { value: "stable", labelKey: "residents.careStatus.stable", cssClass: "badge badge-success" },
  under_observation: { value: "under_observation", labelKey: "residents.careStatus.under_observation", cssClass: "badge badge-warning" },
  special_care: { value: "special_care", labelKey: "residents.careStatus.special_care", cssClass: "badge badge-danger" },
};
/**
 * Statuses of a resident who left for good (discharge, external transfer or
 * death), same as the API's `ResidentStatus::exits()` (TASK-770).
 */
export const EXIT_STATUSES: ReadonlyArray<ResidentStatus["value"]> = ["discharged", "transferred", "deceased"];

export function isExitStatus(status: string | null | undefined): boolean {
  return EXIT_STATUSES.includes(status as ResidentStatus["value"]);
}
