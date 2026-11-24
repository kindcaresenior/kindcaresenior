import api from "@/shared/http";
import type { VitalSignsValues } from "./domain/fields";

export type { VitalSignsValues } from "./domain/fields";

export interface VitalSignsRecorder {
  id: number;
  name: string;
}

/** Aferição estruturada como a API devolve em `/vital-signs/latest`. */
export interface VitalSigns extends VitalSignsValues {
  id?: number;
  nursing_note_id: number;
  measured_at: string;
  recorded_by?: VitalSignsRecorder | null;
}

/** `null` quando o residente não tem nenhuma aferição estruturada ativa. */
export async function getLatestVitalSigns(residentId: number): Promise<VitalSigns | null> {
  const { data } = await api.get<{ data: VitalSigns | null }>(
    `/residents/${residentId}/vital-signs/latest`,
  );
  return data.data ?? null;
}
