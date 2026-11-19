import api from "@/shared/http";
import type { Wing } from "@/modules/wings/types";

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
  unit_type?: FacilityUnitType | null;
  legal_name?: string | null;
  health_license?: string | null;
  tax_registration?: string | null;
  address_complement?: string | null;
  neighborhood?: string | null;
  whatsapp?: string | null;
  technical_manager?: string | null;
  bed_capacity?: number | null;
  status: "active" | "inactive";
}

export type FacilityUnitType = "headquarters" | "branch";

export type FacilityPayload = Omit<Facility, "id">;

export type FacilityWingOption = Pick<Wing, "id" | "name" | "type" | "floor"> & {
  linked: boolean;
  in_use: boolean;
};

export interface FacilityWingChanges {
  attach_wing_ids: number[];
  detach_wing_ids: number[];
}

export async function fetchFacilityWingOptions(facilityId: number | null): Promise<FacilityWingOption[]> {
  const { data } = await api.get<{ data: FacilityWingOption[] }>("/facilities/wing-options", {
    params: facilityId === null ? undefined : { facility_id: facilityId },
  });
  return data.data;
}

export async function fetchFacilities(): Promise<Facility[]> {
  const { data } = await api.get<{ data: Facility[] }>("/facilities");
  return data.data;
}

export async function fetchFacility(id: number): Promise<Facility> {
  const { data } = await api.get<{ data: Facility }>(`/facilities/${id}`);
  return data.data;
}

export async function createFacility(payload: Partial<FacilityPayload & FacilityWingChanges>): Promise<Facility> {
  const { data } = await api.post<{ data: Facility }>("/facilities", payload);
  return data.data;
}

export async function updateFacility(
  id: number,
  payload: Partial<FacilityPayload & FacilityWingChanges>
): Promise<Facility> {
  const { data } = await api.put<{ data: Facility }>(`/facilities/${id}`, payload);
  return data.data;
}

export async function deleteFacility(id: number): Promise<void> {
  await api.delete(`/facilities/${id}`);
}
