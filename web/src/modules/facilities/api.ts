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
  /** Present only on list responses (withCount). */
  occupied_beds?: number;
  active_employees?: number;
}

export type FacilityUnitType = "headquarters" | "branch";

export type FacilityPayload = Omit<Facility, "id">;

export interface FacilityListParams {
  search?: string;
  state?: string;
  status?: string;
  page?: number;
  per_page?: number;
}

export interface FacilityListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface FacilityPage {
  items: Facility[];
  meta: FacilityListMeta;
}

export interface FacilitySummary {
  total: number;
  active: number;
  headquarters: number;
  branches: number;
  bed_capacity: number;
  occupied_beds: number;
  occupancy_rate: number | null;
  active_employees: number;
}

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

export async function fetchFacilityPage(params: FacilityListParams = {}): Promise<FacilityPage> {
  // Empty strings are not filters: sending them would 422 on `state`/`status`.
  const query: Record<string, string | number> = {};
  if (params.search?.trim()) query.search = params.search.trim();
  if (params.state) query.state = params.state;
  if (params.status) query.status = params.status;
  if (params.page) query.page = params.page;
  if (params.per_page) query.per_page = params.per_page;

  const { data } = await api.get<{ data: Facility[]; meta?: FacilityListMeta }>("/facilities", {
    params: query,
  });

  // Non-admin roles get a plain collection (no pagination envelope): treat it
  // as a single page holding everything that came back.
  const meta: FacilityListMeta = data.meta ?? {
    current_page: 1,
    last_page: 1,
    per_page: data.data.length,
    total: data.data.length,
  };

  return {
    items: data.data,
    meta: {
      current_page: meta.current_page,
      last_page: meta.last_page,
      per_page: meta.per_page,
      total: meta.total,
    },
  };
}

/**
 * Every facility of the network, page by page. The list endpoint is
 * paginated (15 per page by default), and selects such as `FacilitySelect`
 * need the whole set — reading only the first page silently dropped the
 * facilities from the 16th on.
 */
export async function fetchFacilities(): Promise<Facility[]> {
  const items: Facility[] = [];
  let page = 1;

  for (;;) {
    const result = await fetchFacilityPage({ page, per_page: 100 });
    items.push(...result.items);
    if (page >= result.meta.last_page) return items;
    page += 1;
  }
}

export async function fetchFacilitySummary(): Promise<FacilitySummary> {
  const { data } = await api.get<{ data: FacilitySummary }>("/facilities/summary");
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
