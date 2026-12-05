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
  /**
   * Present only on list responses: has active residents, employees or users.
   * "Ativa"/"Em uso" are derived from it; closed facilities are never listed.
   */
  in_use?: boolean;
  occupied_beds?: number;
  active_employees?: number;
}

export type FacilityUnitType = "headquarters" | "branch";

export type FacilityPayload = Omit<Facility, "id" | "in_use">;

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
  in_use: number;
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

/** Active links block the closing; warnings stay with the closed facility. */
export interface FacilityClosingReview {
  active_links: Record<"residents" | "employees" | "users", number>;
  warnings: Record<string, number>;
}

export async function fetchFacilityClosingReview(id: number): Promise<FacilityClosingReview> {
  const { data } = await api.get<{ data: FacilityClosingReview }>(`/facilities/${id}/closing-review`);
  return data.data;
}

/** Permanent: the facility leaves the list and is never reopened. */
export async function closeFacility(id: number): Promise<void> {
  await api.post(`/facilities/${id}/close`);
}
