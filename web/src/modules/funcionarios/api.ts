import api from "@/shared/http";
import type { Employee, EmployeePayload, EmployeeRole, EmployeeStatus } from "./types";

interface EmployeeListResponse {
  data: UserApiDto[];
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

interface UserApiDto {
  id: number;
  name: string;
  email: string;
  facility_id: number | null;
  status: string;
  photo_url: string | null;
  roles?: string[];
  created_at?: string;
  updated_at?: string;
}

const EMPLOYEE_STATUSES: EmployeeStatus[] = ["active", "inactive", "on_leave"];

function toRole(value: string | undefined): EmployeeRole {
  return (value && value.length > 0 ? value : "nurse") as EmployeeRole;
}

function toStatus(value: string | undefined): EmployeeStatus {
  return EMPLOYEE_STATUSES.includes(value as EmployeeStatus)
    ? (value as EmployeeStatus)
    : "active";
}

function toEmployee(raw: UserApiDto): Employee {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: toRole((raw.roles ?? [])[0]),
    status: toStatus(raw.status),
    phone: null,
    birth_date: "",
    facility_id: raw.facility_id ?? 0,
    photo_url: raw.photo_url,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export async function listEmployees(
  page: number = 1,
): Promise<{
  data: Employee[];
  total: number;
  per_page: number;
  last_page: number;
  current_page: number;
}> {
  const params = new URLSearchParams({ page: String(page) });

  const { data } = await api.get<EmployeeListResponse>(
    `/users?${params.toString()}`,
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
  const { data } = await api.post<{ data: UserApiDto }>("/users", payload);
  return toEmployee(data.data);
}

export async function fetchEmployee(id: number): Promise<Employee> {
  const { data } = await api.get<{ data: UserApiDto }>(`/users/${id}`);
  return toEmployee(data.data);
}

export async function updateEmployee(
  id: number,
  payload: EmployeePayload
): Promise<Employee> {
  const { data } = await api.put<{ data: UserApiDto }>(`/users/${id}`, payload);
  return toEmployee(data.data);
}

export async function deleteEmployee(id: number): Promise<void> {
  await api.delete(`/users/${id}`);
}