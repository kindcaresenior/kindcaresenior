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

// ---------------------------------------------------------------------------
// Prescrições dietéticas (TASK-307 — Visão Clínica).
//
// Os valores das unions são EXATAMENTE os dos enums do backend
// (`api/app/Enums/{DietType,AdministrationRoute,ThickeningLevel,MealType}.php`):
// atenção a `level_3_honey`/`level_4_pudding` (não são `level_3`/`level_4`)
// e aos dois lanches + ceia no cronograma de refeições.
// ---------------------------------------------------------------------------

export type DietType =
  | "general"
  | "soft"
  | "pureed"
  | "liquid"
  | "enteral";

export type AdministrationRoute =
  | "oral"
  | "enteral_tube"
  | "nasogastric_tube";

export type ThickeningLevel =
  | "none"
  | "level_1"
  | "level_2"
  | "level_3_honey"
  | "level_4_pudding";

export type MealType =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "supper";

export interface PrescribedMealItem {
  id?: number;
  item_description: string;
  preparation_notes: string | null;
  is_substitution: boolean;
}

export interface PrescribedMeal {
  id?: number;
  meal_type: MealType;
  // Leitura volta "HH:MM:00" no MySQL; a escrita é estritamente "HH:MM"
  // (`date_format:H:i` no FormRequest).
  scheduled_time: string;
  caregiver_instructions: string | null;
  items?: PrescribedMealItem[];
}

export interface NutritionalPrescriptionResident {
  id: number;
  name: string;
  room: string | null;
}

export interface NutritionalPrescription {
  id: number;
  facility_id: number;
  resident_id: number;
  dietitian_id: number;
  diet_type: DietType;
  route: AdministrationRoute;
  thickening_level: ThickeningLevel;
  caloric_target_kcal: number | null;
  hydration_target_ml: number | null;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  resident?: NutritionalPrescriptionResident;
  meals?: PrescribedMeal[];
}

// Payload de POST /api/nutritional-prescriptions. NUNCA enviar
// `facility_id`/`dietitian_id` (regras `prohibited` → 422) e sempre manter
// `is_active` fora do payload (o service assume `true` por padrão; enviá-lo
// como `false` criaria a nova inativa SEM ativar nenhuma).
export interface NutritionalPrescriptionPayload {
  resident_id: number;
  diet_type: DietType;
  route: AdministrationRoute;
  thickening_level: ThickeningLevel;
  caloric_target_kcal: number | null;
  hydration_target_ml: number | null;
  valid_from: string;
  meals: Array<{
    meal_type: MealType;
    scheduled_time: string;
    caregiver_instructions: string | null;
    items: Array<{
      item_description: string;
      preparation_notes: string | null;
      is_substitution: boolean;
    }>;
  }>;
}

interface PaginatedResponse<T> {
  data: T[];
  links?: Record<string, string | null>;
  meta?: {
    current_page?: number;
    per_page?: number;
    last_page?: number;
    total?: number;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  currentPage: number;
  perPage: number;
  lastPage: number;
  total: number;
}

export async function listNutritionalPrescriptions(
  params?: {
    resident_id?: number;
    is_active?: boolean;
    page?: number;
    // Sem validação no backend (`per_page` é livre): limitar no cliente.
    per_page?: number;
  },
): Promise<PaginatedResult<NutritionalPrescription>> {
  const { data } = await api.get<PaginatedResponse<NutritionalPrescription>>(
    "/nutritional-prescriptions",
    {
      params: {
        ...(params?.resident_id !== undefined
          ? { resident_id: params.resident_id }
          : {}),
        ...(params?.is_active !== undefined
          ? { is_active: params.is_active }
          : {}),
        ...(params?.page !== undefined ? { page: params.page } : {}),
        per_page: params?.per_page ?? 15,
      },
    },
  );

  return {
    items: data.data,
    currentPage: data.meta?.current_page ?? params?.page ?? 1,
    perPage: data.meta?.per_page ?? params?.per_page ?? 15,
    lastPage: data.meta?.last_page ?? 1,
    total: data.meta?.total ?? data.data.length,
  };
}

export async function createNutritionalPrescription(
  payload: NutritionalPrescriptionPayload,
): Promise<NutritionalPrescription> {
  const { data } = await api.post<{ data: NutritionalPrescription }>(
    "/nutritional-prescriptions",
    payload,
  );
  return data.data;
}

export async function getNutritionalPrescription(
  id: number,
): Promise<NutritionalPrescription> {
  const { data } = await api.get<{ data: NutritionalPrescription }>(
    `/nutritional-prescriptions/${id}`,
  );
  return data.data;
}
