import api from "@/shared/http";
import type { Wing, WingPayload } from "./types";

interface WingDto {
  id: number;
  facility_id: number | null;
  name: string;
  description: string | null;
  floor: string | null;
  type: string;
  status: string;
}

export const WING_TYPES = ["wing", "care_station"] as const;
export const WING_STATUSES = ["active", "inactive"] as const;

function toWing(raw: WingDto): Wing {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? null,
    floor: raw.floor ?? null,
    type: raw.type === "care_station" ? "care_station" : "wing",
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

/** Wings of the user's facility; an admin may ask for another facility. */
export async function listWings(facilityId?: number | null): Promise<Wing[]> {
  const { data } = facilityId
    ? await api.get<{ data: WingDto[] }>("/wings", { params: { facility_id: facilityId } })
    : await api.get<{ data: WingDto[] }>("/wings");
  return (data.data ?? []).map(toWing);
}

export async function fetchWing(id: number): Promise<Wing> {
  const { data } = await api.get<{ data: WingDto }>(`/wings/${id}`);
  return toWing(data.data);
}

export async function createWing(payload: WingPayload): Promise<Wing> {
  const { data } = await api.post<{ data: WingDto }>("/wings", payload);
  return toWing(data.data);
}

export async function updateWing(id: number, payload: WingPayload): Promise<Wing> {
  const { data } = await api.put<{ data: WingDto }>(`/wings/${id}`, payload);
  return toWing(data.data);
}

/** The API keeps the record and only marks it inactive. */
export async function deactivateWing(id: number): Promise<void> {
  await api.delete(`/wings/${id}`);
}
