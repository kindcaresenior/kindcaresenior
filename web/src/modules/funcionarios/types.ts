import type { Wing } from "@/modules/wings/types";

// Stable area of a position (TASK-750). `null` means unclassified.
export type EmployeePositionCode =
  | "nurse"
  | "caregiver"
  | "doctor"
  | "physiotherapist"
  | "nutritionist"
  | "psychologist";

export const EMPLOYEE_POSITION_CODES: EmployeePositionCode[] = [
  "nurse",
  "caregiver",
  "doctor",
  "physiotherapist",
  "nutritionist",
  "psychologist",
];

export interface EmployeePosition {
  id: number;
  name: string;
  code?: EmployeePositionCode | null;
  description?: string | null;
  status?: EmployeeStatus;
}

export interface EmployeeAccess {
  id: number;
  email: string;
  role: string | null;
  status: EmployeeStatus;
}

export interface Employee {
  id: number;
  user_id: number | null;
  name: string;
  email: string;
  cpf: string | null;
  status: EmployeeStatus;
  phone: string | null;
  birth_date: string;
  admission_date: string | null;
  position: EmployeePosition | null;
  registry: string | null;
  wing: Wing | null;
  access: EmployeeAccess | null;
  facility_id: number | null;
  photo_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export type EmployeeRole = "nurse" | "head_nurse" | "caregiver" | "nutritionist" | "kitchen" | "doctor";

export const EMPLOYEE_ROLES: EmployeeRole[] = ["nurse", "head_nurse", "caregiver", "nutritionist", "kitchen", "doctor"];

export type EmployeeStatus = "active" | "inactive";

export interface EmployeePayload {
  send_invitation?: boolean;
  name?: string;
  email?: string;
  cpf?: string;
  status?: EmployeeStatus;
  phone?: string | null;
  birth_date?: string;
  admission_date?: string | null;
  position_id?: number;
  registry?: string | null;
  wing_id?: number | null;
  facility_id?: number;
  access_enabled?: boolean;
  role?: EmployeeRole;
  password?: string;
}

export interface EmployeePositionPayload {
  name: string;
  code?: EmployeePositionCode | null;
  description?: string | null;
  status?: EmployeeStatus;
}
