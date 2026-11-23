import api from "@/shared/http";
import { listResidents } from "@/modules/residentes/api";
import { listMedicationSchedules } from "@/modules/prescriptions/api";
import { listStockAlerts } from "@/modules/medications/api";

export interface DashboardActivity {
  id: number;
  action: string;
  model_type: string;
  user: { id: number | null; name: string | null; role?: string | null } | null;
  resident: { id: number | null; name: string | null } | null;
  created_at: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    current_page?: number;
    total?: number;
    per_page?: number;
    last_page?: number;
  };
}

export function toLocalDate(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function toMonthDay(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}

export async function fetchBirthdayCount(birthday: string): Promise<number> {
  const result = await listResidents(1, { status: "active", birthday });
  return result.total;
}

export async function fetchLateMedicationDoses(date: string): Promise<number> {
  const schedules = await listMedicationSchedules(date, undefined, "late");
  return schedules.length;
}

export async function fetchActiveStockAlerts(): Promise<number> {
  const alerts = await listStockAlerts();
  return alerts.filter((alert) => alert.status === "active").length;
}

export async function fetchDashboardActivity(): Promise<DashboardActivity[]> {
  const { data } = await api.get<{ data: DashboardActivity[] }>(
    "/dashboard/activity",
  );
  return data.data;
}

export interface HistoryFilters {
  action?: string;
  modelType?: string[];
}

export async function fetchDashboardHistory(
  page: number = 1,
  perPage: number = 10,
  filters: HistoryFilters = {},
): Promise<PaginatedResponse<DashboardActivity>> {
  const { data } = await api.get<{
    data: DashboardActivity[];
    meta?: {
      current_page: number;
      total: number;
      per_page: number;
      last_page: number;
    };
  }>("/dashboard/history", {
    params: {
      page,
      per_page: perPage,
      action: filters.action ?? undefined,
      model_type: filters.modelType ?? undefined,
    },
  });
  return data;
}

export interface DashboardSummary {
  date: string;
  pending_doses: number;
  late_doses: number;
  administered_doses: number;
  low_stock_medications: number;
  birthdays_today: number;
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const { data } = await api.get<{ data: DashboardSummary }>("/dashboard/summary");
  return data.data;
}
