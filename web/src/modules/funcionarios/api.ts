import api from "@/shared/http";
import type {
  Employee,
  EmployeePayload,
  EmployeePosition,
  EmployeePositionPayload,
  EmployeeStatus,
  Wing,
  WingPayload,
} from "./types";

interface EmployeeListResponse {
  data: EmployeeApiDto[];
  total?: number;
  per_page?: number;
  last_page?: number;
  current_page?: number;
  meta?: {
    total?: number;
    per_page?: number;
    last_page?: number;
    current_page?: number;
  };
}

interface EmployeeApiDto {
  id: number;
  user_id: number | null;
  name: string;
  email: string;
  cpf: string | null;
  phone: string | null;
  birth_date: string | null;
  admission_date: string | null;
  position: { id: number; name: string } | null;
  status: string;
  registry: string | null;
  wing: { id: number; name: string; type: string; floor: string | null } | null;
  access: { id: number; email: string; role: string; status: string } | null;
  facility_id: number | null;
  photo_url: string | null;
  created_at?: string;
  updated_at?: string;
}

interface PositionDto {
  id: number;
  name: string;
  description: string | null;
  status: string;
}

interface WingDto {
  id: number;
  facility_id: number | null;
  name: string;
  description: string | null;
  floor: string | null;
  type: string;
  status: string;
}

const EMPLOYEE_STATUSES: EmployeeStatus[] = ["active", "inactive"];

function toStatus(value: string | undefined): EmployeeStatus {
  return EMPLOYEE_STATUSES.includes(value as EmployeeStatus)
    ? (value as EmployeeStatus)
    : "active";
}

function toEmployee(raw: EmployeeApiDto): Employee {
  return {
    id: raw.id,
    user_id: raw.user_id,
    name: raw.name,
    email: raw.email,
    cpf: raw.cpf ?? null,
    status: toStatus(raw.status),
    phone: raw.phone ?? null,
    birth_date: raw.birth_date ?? "",
    admission_date: raw.admission_date ?? null,
    position: raw.position
      ? { id: raw.position.id, name: raw.position.name }
      : null,
    registry: raw.registry ?? null,
    wing: raw.wing
      ? {
          id: raw.wing.id,
          name: raw.wing.name,
          type: raw.wing.type === "care_station" ? "care_station" : "wing",
          floor: raw.wing.floor ?? null,
          status: "active",
        }
      : null,
    access: raw.access
      ? {
          id: raw.access.id,
          email: raw.access.email,
          role: raw.access.role,
          status: EMPLOYEE_STATUSES.includes(raw.access.status as EmployeeStatus)
            ? (raw.access.status as EmployeeStatus)
            : "active",
        }
      : null,
    facility_id: raw.facility_id ?? null,
    photo_url: raw.photo_url,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export async function listEmployees(
  page: number = 1,
  facilityId: number | null = null,
): Promise<{
  data: Employee[];
  total: number;
  per_page: number;
  last_page: number;
  current_page: number;
}> {
  const params = new URLSearchParams({ page: String(page) });
  if (facilityId) params.set("facility_id", String(facilityId));

  const { data } = await api.get<EmployeeListResponse>(
    `/employees?${params.toString()}`,
  );

  return {
    data: (data.data ?? []).map(toEmployee),
    total: data.total ?? data.meta?.total ?? 0,
    per_page: data.per_page ?? data.meta?.per_page ?? 20,
    last_page: data.last_page ?? data.meta?.last_page ?? 1,
    current_page: data.current_page ?? data.meta?.current_page ?? page,
  };
}

export async function createEmployee(payload: EmployeePayload): Promise<Employee> {
  const { data } = await api.post<{ data: EmployeeApiDto }>("/employees", payload);
  return toEmployee(data.data);
}

export async function fetchEmployee(id: number): Promise<Employee> {
  const { data } = await api.get<{ data: EmployeeApiDto }>(`/employees/${id}`);
  return toEmployee(data.data);
}

export async function updateEmployee(
  id: number,
  payload: EmployeePayload,
): Promise<Employee> {
  const { data } = await api.put<{ data: EmployeeApiDto }>(`/employees/${id}`, payload);
  return toEmployee(data.data);
}

export async function deleteEmployee(id: number): Promise<void> {
  await api.delete(`/employees/${id}`);
}

export async function updateEmployeePhoto(id: number, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("photo", file);
  const { data } = await api.post<{ photo_url: string }>(
    `/employees/${id}/photo`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return data.photo_url;
}

export async function deleteEmployeePhoto(id: number): Promise<void> {
  await api.delete(`/employees/${id}/photo`);
}

/* ---------- Positions (catalog) ---------- */

export async function listEmployeePositions(
  activeOnly: boolean = true,
): Promise<EmployeePosition[]> {
  const params = activeOnly ? "?active=true" : "";
  const { data } = await api.get<{ data: PositionDto[] }>(
    `/employee-positions${params}`,
  );
  return (data.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    status: toStatus(p.status),
  }));
}

export async function createEmployeePosition(
  payload: EmployeePositionPayload,
): Promise<EmployeePosition> {
  const { data } = await api.post<{ data: PositionDto }>(
    "/employee-positions",
    payload,
  );
  return { id: data.data.id, name: data.data.name };
}

/* ---------- Wings ---------- */

export async function listWings(): Promise<Wing[]> {
  const { data } = await api.get<{ data: WingDto[] }>("/wings");
  return (data.data ?? []).map((w) => ({
    id: w.id,
    name: w.name,
    description: w.description ?? null,
    floor: w.floor ?? null,
    type: w.type === "care_station" ? "care_station" : "wing",
    status: toStatus(w.status),
  }));
}

export async function createWing(payload: WingPayload): Promise<Wing> {
  const { data } = await api.post<{ data: WingDto }>("/wings", payload);
  return {
    id: data.data.id,
    name: data.data.name,
    description: data.data.description ?? null,
    floor: data.data.floor ?? null,
    type: data.data.type === "care_station" ? "care_station" : "wing",
    status: toStatus(data.data.status),
  };
}