import api from "@/shared/http";
import type { Employee, EmployeePayload } from "./types";

interface EmployeeListResponse {
  data: Employee[];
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
    data: data.data,
    total: data.total ?? data.meta?.total ?? 0,
    per_page: data.per_page ?? data.meta?.per_page ?? 20,
    last_page: data.last_page ?? data.meta?.last_page ?? 1,
    current_page: data.current_page ?? data.meta?.current_page ?? page,
  };
}

export async function createEmployee(payload: EmployeePayload): Promise<Employee> {
  const { data } = await api.post<{ data: Employee }>("/users", payload);
  return data.data;
}

export async function fetchEmployee(id: number): Promise<Employee> {
  const { data } = await api.get<{ data: Employee }>(`/users/${id}`);
  return data.data;
}

export async function updateEmployee(
  id: number,
  payload: EmployeePayload
): Promise<Employee> {
  const { data } = await api.put<{ data: Employee }>(`/users/${id}`, payload);
  return data.data;
}

export async function deleteEmployee(id: number): Promise<void> {
  await api.delete(`/users/${id}`);
}