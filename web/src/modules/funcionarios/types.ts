export interface Employee {
  id: number;
  name: string;
  email: string;
  role: EmployeeRole;
  status: EmployeeStatus;
  phone: string | null;
  birth_date: string;
  facility_id: number;
  photo_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export type EmployeeRole = "nurse" | "caregiver";

export type EmployeeStatus = "active" | "inactive" | "on_leave";

export interface EmployeePayload {
  name?: string;
  email?: string;
  role?: EmployeeRole;
  status?: EmployeeStatus;
  phone?: string | null;
  birth_date?: string;
}