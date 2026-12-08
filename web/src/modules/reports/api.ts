import api from "@/shared/http";
import type { NoteVitalsSource } from "@/modules/nursing-notes/domain/vitals";

/**
 * Camada de acesso da API do módulo de Relatórios (TASK-312).
 *
 * Os quatro relatórios são somente leitura. Nenhum deles aceita `facility_id`
 * do cliente: a instituição vem sempre do usuário autenticado no backend.
 *
 * A exportação exige `Authorization: Bearer`, então nunca pode ser um link
 * direto nem `window.location` — o download passa por axios com
 * `responseType: "blob"` e `URL.createObjectURL`.
 */

// ─── Período e filtros ───────────────────────────────────────────────

/** `from`/`to` em ISO 8601 (aceita também só a data, `YYYY-MM-DD`). */
export interface ReportPeriod {
  from: string;
  to: string;
}

export interface OccupancyFilters extends Partial<ReportPeriod> {}

export interface AdherenceFilters extends Partial<ReportPeriod> {
  resident_id?: number;
  status?: string[];
}

export interface StockFilters extends Partial<ReportPeriod> {
  below_minimum?: boolean;
  expiring_in_days?: number;
  controlled?: boolean;
  search?: string;
}

export interface NutritionFilters extends Partial<ReportPeriod> {
  diet_type?: string;
  meal_type?: string;
}

// ─── Contratos de resposta ───────────────────────────────────────────

export interface NamedCount {
  status?: string;
  care_status?: string;
  range?: string;
  meal_type?: string;
  diet_type?: string;
  count: number;
  average_acceptance_percentage?: number | null;
}

export interface OccupancyRow {
  resident_id: number;
  name: string;
  room: string | null;
  status: string | null;
  care_status: string | null;
  birth_date: string | null;
  age: number | null;
  admission_date: string | null;
  discharge_date: string | null;
}

export interface OccupancyReport {
  period: ReportPeriod;
  summary: {
    active_now: number;
    admitted: number;
    discharged: number;
    by_status: NamedCount[];
  };
  by_care_status: NamedCount[];
  by_age_range: NamedCount[];
  rows: OccupancyRow[];
}

export interface AdherenceByResident {
  resident_id: number;
  name: string;
  room: string | null;
  scheduled: number;
  administered: number;
  late: number;
  pending: number;
  cancelled: number;
  adherence_rate: number | null;
}

export interface AdherenceByCaregiver {
  user_id: number;
  name: string;
  administered: number;
  late: number;
}

export interface MedicationAdherenceReport {
  period: ReportPeriod;
  filters: {
    resident_id: number | null;
    status: string[];
  };
  summary: {
    scheduled: number;
    administered: number;
    late: number;
    pending: number;
    cancelled: number;
    adherence_rate: number | null;
  };
  by_resident: AdherenceByResident[];
  by_caregiver: AdherenceByCaregiver[];
}

export type StockLevel = "out" | "low" | "regular";

export interface StockRow {
  medication_id: number;
  name: string;
  active_ingredient: string | null;
  form: string | null;
  stock_quantity: number;
  stock_unit: string;
  minimum_stock_threshold: number;
  stock_level: StockLevel;
  lot_number: string | null;
  expiration_date: string | null;
  days_to_expire: number | null;
  prescription_type: string | null;
  controlled: boolean;
  storage_conditions: string | null;
  status: string | null;
}

export interface StockReport {
  generated_at: string;
  summary: {
    total_items: number;
    active_items: number;
    below_minimum: number;
    out_of_stock: number;
    expiring_in_90_days: number;
    expired: number;
    controlled: number;
  };
  rows: StockRow[];
}

export interface NutritionByResident {
  resident_id: number;
  name: string | null;
  room: string | null;
  meals_logged: number;
  average_acceptance_percentage: number | null;
  refusals: number;
  incidents: number;
  hydration_ml_total: number;
  hydration_days: number;
  hydration_target_ml: number | null;
  hydration_percentage: number | null;
}

export interface NutritionReport {
  period: ReportPeriod;
  summary: {
    meals_logged: number;
    residents_with_intake: number;
    average_acceptance_percentage: number | null;
    refusals: number;
    incidents: number;
    hydration_ml_total: number;
    residents_below_hydration_target: number;
  };
  by_meal_type: NamedCount[];
  by_diet_type: NamedCount[];
  by_resident: NutritionByResident[];
}

// ─── Serialização de filtros ─────────────────────────────────────────

export type FilterValue = string | number | boolean | string[] | undefined;

/**
 * Converte filtros em query string, omitindo valores vazios/`undefined`.
 * `status[]` vira `status[]=pending&status[]=late` (formato Laravel).
 */
export function serializeFilters(filters: Record<string, FilterValue>): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;

    if (Array.isArray(value)) {
      for (const item of value) params.append(`${key}[]`, String(item));
      continue;
    }

    if (typeof value === "boolean") {
      params.set(key, value ? "true" : "false");
      continue;
    }

    params.set(key, String(value));
  }

  return params.toString();
}

// ─── Endpoints ───────────────────────────────────────────────────────

export async function fetchOccupancyReport(
  filters: OccupancyFilters = {},
): Promise<OccupancyReport> {
  const qs = serializeFilters(filters as Record<string, FilterValue>);
  const { data } = await api.get<{ data: OccupancyReport }>(
    `/reports/occupancy${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

export async function fetchAdherenceReport(
  filters: AdherenceFilters = {},
): Promise<MedicationAdherenceReport> {
  const qs = serializeFilters(filters as Record<string, FilterValue>);
  const { data } = await api.get<{ data: MedicationAdherenceReport }>(
    `/reports/medication-adherence${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

export async function fetchStockReport(
  filters: StockFilters = {},
): Promise<StockReport> {
  const qs = serializeFilters(filters as Record<string, FilterValue>);
  const { data } = await api.get<{ data: StockReport }>(
    `/reports/stock${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

export async function fetchNutritionReport(
  filters: NutritionFilters = {},
): Promise<NutritionReport> {
  const qs = serializeFilters(filters as Record<string, FilterValue>);
  const { data } = await api.get<{ data: NutritionReport }>(
    `/reports/nutrition${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

export interface NursingEvolutionRow extends NoteVitalsSource {
  id: number;
  recorded_at: string;
  shift: string;
  resident: { id: number; name: string };
  author: { id: number; name: string } | null;
}

export interface NursingEvolutionFilters extends Partial<ReportPeriod> {
  /** Selected facility (TASK-768b). Without it the API uses the user's own. */
  facility_id?: number;
  resident_id?: number;
  shift?: string;
  page?: number;
}

/** A facility the user may select in the report (TASK-768a). */
export interface NursingEvolutionFacilityOption {
  id: number;
  name: string;
  closed: boolean;
  closed_at: string | null;
  is_own: boolean;
}

export interface NursingEvolutionReport {
  facility: { id: number; name: string; closed: boolean };
  period: ReportPeriod & { timezone: string };
  summary: { total_notes: number; residents_with_notes: number };
  rows: NursingEvolutionRow[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
}

export async function fetchNursingEvolutions(
  filters: NursingEvolutionFilters,
): Promise<NursingEvolutionReport> {
  const { data } = await api.get<{ data: NursingEvolutionReport }>(
    "/reports/nursing-evolutions",
    { params: filters },
  );
  return data.data;
}

export async function fetchNursingEvolutionFacilities(): Promise<NursingEvolutionFacilityOption[]> {
  const { data } = await api.get<{ data: NursingEvolutionFacilityOption[] }>(
    "/reports/nursing-evolutions/facilities",
  );
  return data.data;
}

/** Up to 20 residents of the selected facility, by name. */
export async function fetchNursingEvolutionResidents(
  facilityId: number,
  search: string,
): Promise<Array<{ id: number; name: string }>> {
  const { data } = await api.get<{ data: Array<{ id: number; name: string }> }>(
    "/reports/nursing-evolutions/residents",
    { params: { facility_id: facilityId, ...(search.trim() ? { search: search.trim() } : {}) } },
  );
  return data.data;
}

// ─── Movimentações de estoque (TASK-733b) ────────────────────────────

/** Valores do enum `StockMovementType` da API. */
export const STOCK_MOVEMENT_TYPES = [
  "opening_balance",
  "entry",
  "initial_entry",
  "adjustment",
  "dose_deduction",
  "unit_change",
] as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export interface StockMovementFilters extends Partial<ReportPeriod> {
  medication_id?: number;
  type?: StockMovementType[];
  page?: number;
}

/**
 * Uma movimentação como a API grava. Nomes (medicamento, armário, residente,
 * autor) são os do momento do movimento, nunca os do cadastro atual.
 * Quantidades são strings decimais com ponto e duas casas (`"-2.00"`).
 */
export interface StockMovementRow {
  id: number;
  created_at: string;
  type: StockMovementType;
  medication: { id: number; name: string; dosage: string | null };
  quantity_before: string;
  quantity_change: string;
  quantity_after: string;
  requested_quantity: string | null;
  stock_unit: string;
  previous_stock_unit: string | null;
  lot_number: string | null;
  expiration_date: string | null;
  storage_location: { id: number; name: string | null } | null;
  medication_schedule_id: number | null;
  resident_name: string | null;
  user: { id: number; name: string | null } | null;
}

interface StockMovementGroup {
  medication_id: number;
  medication_name: string;
  medication_dosage: string | null;
  stock_unit: string;
  movements: number;
}

export interface StockMovementEntryTotal extends StockMovementGroup {
  total_quantity: string;
}

export interface StockMovementDeductionTotal extends StockMovementGroup {
  deducted_quantity: string;
  uncovered_quantity: string;
}

export interface StockMovementReport {
  period: ReportPeriod & { timezone: string };
  /** Primeiro movimento da instituição, sem depender dos filtros. */
  history_started_at: string | null;
  summary: {
    entries: StockMovementEntryTotal[];
    deductions: StockMovementDeductionTotal[];
  };
  rows: StockMovementRow[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface StockMovementMedicationOption {
  id: number;
  name: string;
  dosage: string | null;
}

export async function fetchStockMovements(
  filters: StockMovementFilters,
): Promise<StockMovementReport> {
  const qs = serializeFilters(filters as Record<string, FilterValue>);
  const { data } = await api.get<{ data: StockMovementReport }>(
    `/reports/stock-movements${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

/**
 * Opções do filtro de medicamento, tiradas do próprio histórico: encontra
 * também medicamentos que já saíram do catálogo. `ids` resolve o rótulo de um
 * `medication_id` vindo da URL (a busca devolve no máximo 50 opções).
 */
export async function fetchStockMovementMedications(
  query: { search: string } | { ids: number[] },
): Promise<StockMovementMedicationOption[]> {
  const qs = serializeFilters(
    "ids" in query ? { ids: query.ids.map(String) } : { search: query.search },
  );
  const { data } = await api.get<{ data: StockMovementMedicationOption[] }>(
    `/reports/stock-movements/medications${qs ? `?${qs}` : ""}`,
  );
  return data.data;
}

// ─── Evolução do residente (TASK-724) ────────────────────────────────

/** Período do relatório; `from`/`to` são dias no fuso `timezone`. */
export interface ResidentEvolutionPeriod {
  from: string;
  to: string;
  timezone: string;
  days: number;
}

export interface ResidentEvolutionFilters {
  resident_id: number;
  from?: string;
  to?: string;
}

export interface ResidentEvolutionResident {
  id: number;
  name: string;
  birth_date: string | null;
  age: number | null;
  room: string | null;
  wing: { id: number; name: string } | null;
  care_status: string | null;
  photo_url: string | null;
  emergency_contact: { name: string | null; phone: string | null } | null;
  diagnoses: { id: number; condition: string; status: string }[];
  allergies: { id: number; name: string; severity: string | null }[];
}

export interface ResidentEvolutionSummary {
  notes: { total: number; per_day: number };
  blood_pressure: {
    avg_systolic: number | null;
    avg_diastolic: number | null;
    peak: { systolic: number; diastolic: number | null; measured_at: string } | null;
  } | null;
  blood_glucose: { avg: number; min: number; max: number } | null;
  oxygen_saturation: { avg: number; min: number } | null;
  weight: {
    current: { weight_kg: number; bmi: number; measured_at: string; is_estimated: boolean } | null;
    change: { weight_kg: number; percent: number; days: number } | null;
  };
}

export interface ResidentEvolutionOverview {
  period: ResidentEvolutionPeriod;
  resident: ResidentEvolutionResident;
  summary: ResidentEvolutionSummary;
}

export async function fetchResidentEvolutionOverview(
  filters: ResidentEvolutionFilters,
): Promise<ResidentEvolutionOverview> {
  const { data } = await api.get<{ data: ResidentEvolutionOverview }>(
    "/reports/resident-evolution/overview",
    { params: filters },
  );
  return data.data;
}

export interface ResidentEvolutionMedication {
  period: ResidentEvolutionPeriod;
  scheduled: {
    administered: number;
    cancelled: number;
    not_administered: number;
    cancellations: { scheduled_at: string; medication: string; reason: string | null }[];
  };
  as_needed: { medication: string; times: number }[];
}

export async function fetchResidentEvolutionMedication(
  filters: ResidentEvolutionFilters,
): Promise<ResidentEvolutionMedication> {
  const { data } = await api.get<{ data: ResidentEvolutionMedication }>(
    "/reports/resident-evolution/medication",
    { params: filters },
  );
  return data.data;
}

// ─── Gráficos da evolução (TASK-724e) ────────────────────────────────

/** Uma aferição: qualquer campo pode ser nulo na fonte. */
export interface VitalSignPoint {
  measured_at: string;
  systolic: number | null;
  diastolic: number | null;
  heart_rate: number | null;
}

export interface WeightPoint {
  measured_at: string;
  weight_kg: number;
  is_estimated: boolean;
}

/** Um dia do período. `total_ml` só é nulo quando `logs` é 0. */
export interface HydrationDay {
  date: string;
  total_ml: number | null;
  logs: number;
}

export interface HydrationSeries {
  target_ml: number | null;
  days_met: number | null;
  days: HydrationDay[];
}

/** Um dia do período. `acceptance_percent` só é nulo quando `logs` é 0. */
export interface MealsDay {
  date: string;
  acceptance_percent: number | null;
  logs: number;
  refusals: number;
}

export interface MealsSeries {
  refusals: number;
  refusal_meal_types: string[];
  days: MealsDay[];
}

export interface ResidentEvolutionCharts {
  period: ResidentEvolutionPeriod;
  vital_signs: VitalSignPoint[];
  weight: WeightPoint[];
  hydration: HydrationSeries;
  meals: MealsSeries;
}

export async function fetchResidentEvolutionCharts(
  filters: ResidentEvolutionFilters,
): Promise<ResidentEvolutionCharts> {
  const { data } = await api.get<{ data: ResidentEvolutionCharts }>(
    "/reports/resident-evolution/charts",
    { params: filters },
  );
  return data.data;
}

// ─── Exportação CSV (blob) ───────────────────────────────────────────

/** Slugs canônicos: batem com o `modelId` do evento `RecordAccessed`. */
export type ReportSlug =
  | "nursing-evolutions"
  | "resident-evolution"
  | "occupancy"
  | "medication-adherence"
  | "stock"
  | "stock-movements"
  | "nutrition";

const EXPORT_PATHS: Record<ReportSlug, string> = {
  "stock-movements": "/reports/stock-movements/export",
  "nursing-evolutions": "/reports/nursing-evolutions/export",
  "resident-evolution": "/reports/resident-evolution/export",
  occupancy: "/reports/occupancy/export",
  "medication-adherence": "/reports/medication-adherence/export",
  stock: "/reports/stock/export",
  nutrition: "/reports/nutrition/export",
};

/**
 * Com `responseType: "blob"` o corpo de erro também vem como Blob, então
 * `response.data.message`/`errors` ficariam escondidos e o store só conseguiria
 * mostrar a mensagem genérica. Decodifica o JSON antes de relançar.
 */
async function decodeBlobError(error: unknown): Promise<unknown> {
  const response = (error as { response?: { data?: unknown } } | undefined)?.response;
  const body = response?.data;

  if (typeof Blob === "undefined" || !(body instanceof Blob)) return error;

  try {
    (response as { data?: unknown }).data = JSON.parse(await body.text());
  } catch {
    // Corpo não era JSON (página do proxy, corpo vazio...): mantém o original.
  }

  return error;
}

/**
 * Baixa o CSV do relatório e dispara o download no navegador.
 *
 * Usa `responseType: "blob"` porque o endpoint exige Bearer token — um link
 * direto falharia na autenticação. O nome do arquivo vem do
 * `Content-Disposition` enviado pelo backend.
 */
export async function downloadReportCsv(
  slug: ReportSlug,
  filters: Record<string, FilterValue> = {},
): Promise<void> {
  const qs = serializeFilters(filters);
  const response = await api
    .get(`${EXPORT_PATHS[slug]}${qs ? `?${qs}` : ""}`, { responseType: "blob" })
    .catch(async (error: unknown) => {
      throw await decodeBlobError(error);
    });

  const url = URL.createObjectURL(response.data as Blob);

  try {
    triggerBrowserDownload(url, filenameFor(response, slug));
  } finally {
    // Revoga depois do download disparar; um revoke imediato quebraria o
    // navegador antes de consumir o blob.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/** Nome sugerido pelo backend (`<slug>-<to>.csv`) com queda para o slug. */
export function filenameFor(
  response: { headers?: unknown },
  slug: ReportSlug,
): string {
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  const disposition = String(headers["content-disposition"] ?? "");
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  return match?.[1] ?? `${slug}.csv`;
}

/** Cria e clica num `<a>` temporário — isolado para facilitar o mock em teste. */
export function triggerBrowserDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
