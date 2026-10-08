import api from "@/shared/http";

// Tipos do payload de `GET /api/nutrition/dashboard` (TASK-305):
// `{ data: { kpis, alerts } }`. Todos os valores são numbers no JSON —
// `average_acceptance_percentage` pode vir sem parte decimal (ex.: `0`).

export interface NutritionKpis {
  total_active_residents: number;
  prescriptions_active_count: number;
  meals_served_today: number;
  average_acceptance_percentage: number;
}

export interface NutritionLowIntakeAlert {
  resident_id: number;
  resident_name: string | null;
  room: string | null;
  qualifying_records: number;
}

export interface NutritionHydrationAlert {
  resident_id: number;
  resident_name: string | null;
  room: string | null;
  percentage: number;
}

export interface NutritionIncident {
  meal_ingestion_log_id: number;
  resident_id: number;
  resident_name: string | null;
  room: string | null;
  incident_type: string | null;
  notes: string | null;
  recorded_at: string;
}

export interface NutritionDashboardAlerts {
  low_intake: NutritionLowIntakeAlert[];
  hydration_risk: NutritionHydrationAlert[];
  incidents: NutritionIncident[];
}

export interface NutritionDashboard {
  kpis: NutritionKpis;
  alerts: NutritionDashboardAlerts;
}

export async function getNutritionDashboard(): Promise<NutritionDashboard> {
  const { data } = await api.get<{ data: NutritionDashboard }>(
    "/nutrition/dashboard",
  );
  return data.data;
}
