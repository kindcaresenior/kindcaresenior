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
  allergy_id?: number;
  category?: string | null;
  severity: string;
  notes?: string | null;
  identified_at?: string | null;
};

export type AllergyCatalogItem = Pick<Allergy, "id" | "name" | "category">;

export async function listAllergyCatalog(): Promise<AllergyCatalogItem[]> {
  const { data } = await api.get<{ data: AllergyCatalogItem[] }>("/allergy-catalog");
  return data.data;
}

// Only the name, for the caregiver card (TASK-727b): severity, notes and
// dates stay on the resident's allergy record.
export interface AllergyName {
  id: number;
  name: string;
}

// Batch lookup (`GET /api/allergies`, up to 100 residents). The answer is
// keyed by resident id; a resident the API could not read (missing, deleted,
// another facility) is left out of it, never answered with an empty list.
export async function listAllergyNames(
  residentIds: number[],
): Promise<Record<string, AllergyName[]>> {
  const { data } = await api.get<{ data: Record<string, AllergyName[]> }>(
    "/allergies",
    { params: { resident_ids: residentIds } },
  );
  return data.data;
}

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
