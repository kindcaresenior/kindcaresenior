import api from "@/shared/http";

export interface Allergy {
  id: number;
  name: string;
  category: string | null;
  severity: string | null;
  notes: string | null;
  identified_at: string | null;
}

export type AllergyPayload = {
  name?: string;
  category?: string | null;
  severity: string;
  notes?: string | null;
  identified_at?: string | null;
};

export async function listAllergies(residentId: number): Promise<Allergy[]> {
  const { data } = await api.get<{ data: Allergy[] }>(
    `/residents/${residentId}/allergies`,
  );
  return data.data;
}

export async function addAllergy(
  residentId: number,
  payload: AllergyPayload,
): Promise<Allergy> {
  const { data } = await api.post<{ data: Allergy }>(
    `/residents/${residentId}/allergies`,
    payload,
  );
  return data.data;
}

export async function removeAllergy(
  residentId: number,
  allergyId: number,
): Promise<void> {
  await api.delete(`/residents/${residentId}/allergies/${allergyId}`);
}