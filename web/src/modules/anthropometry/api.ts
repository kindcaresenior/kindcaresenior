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
