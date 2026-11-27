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

export async function getNutritionDashboard(
  options: { signal?: AbortSignal } = {},
): Promise<NutritionDashboard> {
  const { data } = await api.get<{ data: NutritionDashboard }>(
    "/nutrition/dashboard",
    { signal: options.signal },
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
  dietitian?: { id: number; name: string; email: string } | null;
  meals?: PrescribedMeal[];
}

// Payload de POST /api/nutritional-prescriptions. NUNCA enviar
// `facility_id`/`dietitian_id` (regras `prohibited` → 422) e sempre manter
// `is_active` e `valid_until` fora do payload (a API os recusa com 422: toda
// prescrição nova nasce ativa e sem fim). `valid_from` é `YYYY-MM-DD`, nunca
// posterior ao dia de hoje no fuso do sistema.
export interface NutritionalPrescriptionPayload {
  resident_id: number;
  diet_type: DietType;
  route: AdministrationRoute;
  thickening_level: ThickeningLevel;
  caloric_target_kcal: number | null;
  hydration_target_ml: number | null;
  valid_from: string;
  notes: string | null;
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

// Current day in the system time zone (`GET /api/system/today`): the only
// reference for "today" in the prescription wizard (the browser clock and
// time zone may differ from the API's).
export async function getSystemDay(): Promise<{ date: string; timezone: string }> {
  const { data } = await api.get<{ data: { date: string; timezone: string } }>(
    "/system/today",
  );
  return data.data;
}

export async function getSystemToday(): Promise<string> {
  return (await getSystemDay()).date;
}

export async function getNutritionalPrescription(
  id: number,
): Promise<NutritionalPrescription> {
  const { data } = await api.get<{ data: NutritionalPrescription }>(
    `/nutritional-prescriptions/${id}`,
  );
  return data.data;
}

export async function closeNutritionalPrescription(id: number): Promise<NutritionalPrescription> {
  const { data } = await api.put<{ data: NutritionalPrescription }>(
    `/nutritional-prescriptions/${id}`,
    { is_active: false },
  );
  return data.data;
}

// ---------------------------------------------------------------------------
// Produção da Cozinha (TASK-308 — KDS / Mapa de Copa).
//
// Shapes de `GET /api/kitchen/*` (ver `KitchenProductionService` no backend):
// todas as rotas são read-only, escopadas pela facility do usuário e aceitam o
// filtro opcional `meal_type`. Atenção: as respostas NÃO trazem dado clínico
// sensível (sem peso/altura/IMC/diagnóstico) — apenas dieta, consistência, via,
// substituições e alergias. A tela também nunca deve acrescentar esse dado.
// ---------------------------------------------------------------------------

export interface KitchenProductionGroup {
  diet_type: DietType;
  thickening_level: ThickeningLevel;
  route: AdministrationRoute;
  meals_count: number;
}

export interface KitchenProductionSummary {
  meal_type: MealType | null;
  total_meals: number;
  // Dicionários `valor_do_enum -> contagem` (só as chaves com contagem > 0).
  by_diet_type: Partial<Record<DietType, number>>;
  by_thickening_level: Partial<Record<ThickeningLevel, number>>;
  by_route: Partial<Record<AdministrationRoute, number>>;
  groups: KitchenProductionGroup[];
}

export interface KitchenExceptionEntry {
  meal_type: MealType;
  item_description: string | null;
  is_substitution: boolean;
  preparation_notes: string | null;
  caregiver_instructions: string | null;
}

export interface KitchenException {
  resident_id: number;
  resident_name: string;
  room: string | null;
  diet_type: DietType;
  thickening_level: ThickeningLevel;
  route: AdministrationRoute;
  exceptions: KitchenExceptionEntry[];
}

export interface KitchenTrayLabel {
  room: string | null;
  resident_name: string;
  meal_type: MealType;
  diet_type: DietType;
  thickening_level: ThickeningLevel;
  route: AdministrationRoute;
  substitutions: string[];
  allergies: string[];
}

function mealTypeParams(
  mealType?: MealType | null,
): Record<string, string> {
  return mealType ? { meal_type: mealType } : {};
}

export async function getKitchenProductionSummary(
  mealType?: MealType | null,
): Promise<KitchenProductionSummary> {
  const { data } = await api.get<{ data: KitchenProductionSummary }>(
    "/kitchen/production-summary",
    { params: mealTypeParams(mealType) },
  );
  return data.data;
}

export async function getKitchenExceptions(
  mealType?: MealType | null,
): Promise<KitchenException[]> {
  const { data } = await api.get<{ data: KitchenException[] }>(
    "/kitchen/exceptions",
    { params: mealTypeParams(mealType) },
  );
  return data.data;
}

export async function getKitchenTrayLabels(
  mealType?: MealType | null,
): Promise<KitchenTrayLabel[]> {
  const { data } = await api.get<{ data: KitchenTrayLabel[] }>(
    "/kitchen/labels",
    { params: mealTypeParams(mealType) },
  );
  return data.data;
}

// ---------------------------------------------------------------------------
// Registro do Cuidador (TASK-309 — visão mobile/tablet à beira do leito).
//
// `IngestionStatus` espelha `api/app/Enums/IngestionStatus.php` (atenção aos
// nomes: `full_100`, `partial_75`, `half_50`, `minimal_25`, `refused`). As
// quatro rotas aceitam os papéis admin/nurse/caregiver/nutritionist (polícias
// `MealIngestionLogPolicy`/`HydrationLogPolicy`) e escopam tudo pela facility
// do usuário — `facility_id`/`logged_by_user_id` são `prohibited` no payload.
// `incident_type` é string livre (max 50) no backend; o frontend envia tokens
// estáveis (`coughing`/`choking`/`drowsiness`, ver `INCIDENT_TYPES`).
// ---------------------------------------------------------------------------

export type IngestionStatus =
  | "full_100"
  | "partial_75"
  | "half_50"
  | "minimal_25"
  | "refused";

export interface MealIngestionLog {
  id: number;
  resident_id: number;
  prescribed_meal_id: number | null;
  logged_by_user_id: number;
  ingestion_status: IngestionStatus;
  notes: string | null;
  has_incident: boolean;
  incident_type: string | null;
  recorded_at: string | null;
}

export interface MealIngestionLogPayload {
  resident_id: number;
  // Null when there is no prescribed meal to link.
  prescribed_meal_id?: number | null;
  ingestion_status: IngestionStatus;
  notes?: string | null;
  has_incident?: boolean;
  incident_type?: string | null;
}

export interface HydrationLog {
  id: number;
  resident_id: number;
  logged_by_user_id: number;
  amount_ml: number;
  recorded_at: string | null;
}

export interface HydrationLogPayload {
  resident_id: number;
  // `integer` + `gt:0` no FormRequest — sem decimais, sem zero/negativo.
  amount_ml: number;
}

export interface HydrationDailyTotal {
  resident_id: number;
  date: string;
  total_ml: number;
}

export async function createMealIngestion(
  payload: MealIngestionLogPayload,
): Promise<MealIngestionLog> {
  const { data } = await api.post<{ data: MealIngestionLog }>(
    "/caregiver/meal-ingestions",
    payload,
  );
  return data.data;
}

export async function listMealIngestionLogs(
  residentId: number,
  limit = 20,
): Promise<MealIngestionLog[]> {
  const { data } = await api.get<{ data: MealIngestionLog[] }>(
    `/caregiver/meal-ingestions/resident/${residentId}`,
    { params: { limit } },
  );
  return data.data;
}

export async function createHydration(
  payload: HydrationLogPayload,
): Promise<HydrationLog> {
  const { data } = await api.post<{ data: HydrationLog }>(
    "/caregiver/hydrations",
    payload,
  );
  return data.data;
}

export async function getHydrationDailyTotal(
  residentId: number,
  date?: string,
): Promise<HydrationDailyTotal> {
  const { data } = await api.get<{ data: HydrationDailyTotal }>(
    `/caregiver/hydrations/resident/${residentId}/daily-total`,
    { params: date ? { date } : {} },
  );
  return data.data;
}
