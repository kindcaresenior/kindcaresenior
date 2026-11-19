export interface EmployeePosition {
  id: number;
  name: string;
  description?: string | null;
  status?: EmployeeStatus;
}

export interface Wing {
  id: number;
  name: string;
  description?: string | null;
  floor?: string | null;
  type: WingType;
  status: EmployeeStatus;
}

export interface EmployeeAccess {
  id: number;
  email: string;
  role: string;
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

export type EmployeeRole = "nurse" | "caregiver";

export type EmployeeStatus = "active" | "inactive";

export type WingType = "wing" | "care_station";

export interface EmployeePayload {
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

export interface WingPayload {
  name: string;
  description?: string | null;
  floor?: string | null;
  type?: WingType;
}

export interface EmployeePositionPayload {
  name: string;
  description?: string | null;
  status?: EmployeeStatus;
}