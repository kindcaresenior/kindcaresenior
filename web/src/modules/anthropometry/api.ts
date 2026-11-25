import api from "@/shared/http";

export interface MeasurementInput {
  measured_at: string;
  weight_kg: number;
  height_cm: number;
  is_estimated: boolean;
  notes: string | null;
}

export interface Measurement extends MeasurementInput {
  id: number;
  bmi: number;
  recorded_by: { id: number; name: string };
  status: "valid" | "entered_in_error";
  created_at: string;
}

export interface LatestMeasurement {
  current: Measurement;
  previous: Measurement | null;
  change: { weight_kg: number; percent: number } | null;
}

type MeasurementLink = Pick<Measurement, "id" | "measured_at" | "weight_kg">;

export interface HistoryMeasurement extends Measurement {
  invalidated_at: string | null;
  invalidated_by: Measurement["recorded_by"] | null;
  invalidation_reason: string | null;
  replaces: MeasurementLink | null;
  replaced_by: MeasurementLink | null;
}

export interface MeasurementHistoryPage {
  data: HistoryMeasurement[];
  meta: { timezone: string; current_page: number; last_page: number };
}

const measurementPath = (residentId: number) =>
  `/residents/${residentId}/anthropometric-measurements`;

export async function getLatestMeasurement(residentId: number) {
  const { data } = await api.get<{ data: LatestMeasurement | null; meta: { timezone: string } }>(
    `${measurementPath(residentId)}/latest`,
  );
  return data;
}

export async function createMeasurement(residentId: number, input: MeasurementInput) {
  await api.post(measurementPath(residentId), input);
}

export async function listMeasurements(residentId: number, page: number) {
  const { data } = await api.get<MeasurementHistoryPage>(measurementPath(residentId), {
    params: { include_invalid: true, page },
  });
  return data;
}

export async function invalidateMeasurement(
  residentId: number,
  id: number,
  reason: string,
  replacement?: MeasurementInput,
) {
  await api.post(`${measurementPath(residentId)}/${id}/invalidate`, {
    reason,
    ...(replacement ? { replacement } : {}),
  });
}
