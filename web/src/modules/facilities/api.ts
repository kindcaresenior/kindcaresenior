import api from "@/shared/http";

export interface Facility {
  id: number;
  name: string;
  cnpj: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
  status: "active" | "inactive";
}

export type FacilityPayload = Omit<Facility, "id">;

export async function fetchFacilities(): Promise<Facility[]> {
  const { data } = await api.get<{ data: Facility[] }>("/facilities");
  return data.data;
}

export async function fetchFacility(id: number): Promise<Facility> {
  const { data } = await api.get<{ data: Facility }>(`/facilities/${id}`);
  return data.data;
}

export async function createFacility(payload: Partial<FacilityPayload>): Promise<Facility> {
  const { data } = await api.post<{ data: Facility }>("/facilities", payload);
  return data.data;
}

export async function updateFacility(
  id: number,
  payload: Partial<FacilityPayload>
): Promise<Facility> {
  const { data } = await api.put<{ data: Facility }>(`/facilities/${id}`, payload);
  return data.data;
}

export async function deleteFacility(id: number): Promise<void> {
  await api.delete(`/facilities/${id}`);
}
