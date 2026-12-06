import api from "@/shared/http";

export type ResidentStatus =
  | "active"
  | "leave"
  | "hospitalized"
  | "pre_admission"
  | "discharged"
  | "transferred"
  | "deceased";

export type ResidentCareStatus = "stable" | "under_observation" | "special_care";

/** Optional wing of the resident (TASK-711). */
export interface ResidentWing {
  id: number;
  name: string;
  type: "wing" | "care_station";
  floor: string | null;
}

export interface Resident {
  id: number;
  name: string;
  birth_date: string;
  cpf: string | null;
  admission_date: string;
  discharge_date: string | null;
  /** Exit moment in the system time zone (ISO 8601 with offset), TASK-770. */
  discharged_at?: string | null;
  room: string | null;
  status: ResidentStatus;
  care_status: ResidentCareStatus;
  photo_url: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  wing?: ResidentWing | null;
}

// The discharge date is derived by the API from `discharged_at`, which is
// wall-clock time ("YYYY-MM-DDTHH:mm") of the system time zone (TASK-770).
export type ResidentPayload = Omit<Resident, "id" | "photo_url" | "care_status" | "wing" | "discharge_date" | "discharged_at"> & {
  discharged_at?: string;
  care_status?: ResidentCareStatus;
  wing_id?: number | null;
  photo_url?: string | null;
};

interface ResidentListResponse {
  data: Resident[];
  // A resposta paginada do Laravel traz o total em `meta.total`, mas os
  // testes (e versões anteriores) podem expor `total` no nível raiz.
  total?: number;
  per_page?: number;
  last_page?: number;
  current_page?: number;
  meta?: {
    total?: number;
    per_page?: number;
    last_page?: number;
    current_page?: number;
  };
}

export async function listResidents(
  page: number = 1,
  options?: {
    status?: string;
    care_status?: string;
    search?: string;
    birthday?: string;
    birthday_period?: "today" | "week" | "month";
  },
): Promise<{
  data: Resident[];
  total: number;
  per_page: number;
  last_page: number;
  current_page: number;
}> {
  const params = new URLSearchParams({ page: String(page) });
  if (options?.status) {
    params.append("status", options.status);
  }
  if (options?.care_status) {
    params.append("care_status", options.care_status);
  }
  if (options?.search) {
    params.append("search", options.search);
  }
  if (options?.birthday) {
    params.append("birthday", options.birthday);
  }

  if (options?.birthday_period) {
    params.append("birthday_period", options.birthday_period);
  }

  const { data } = await api.get<ResidentListResponse>(
    `/residents?${params.toString()}`,
  );

  return {
    data: data.data,
    total: data.total ?? data.meta?.total ?? 0,
    per_page: data.per_page ?? data.meta?.per_page ?? 20,
    last_page: data.last_page ?? data.meta?.last_page ?? 1,
    current_page: data.current_page ?? data.meta?.current_page ?? page,
  };
}

export async function createResident(payload: ResidentPayload): Promise<Resident> {
  const { data } = await api.post<{ data: Resident }>("/residents", payload);
  return data.data;
}

export async function updateResident(
  id: number,
  payload: Partial<ResidentPayload>
): Promise<Resident> {
  const { data } = await api.put<{ data: Resident }>(`/residents/${id}`, payload);
  return data.data;
}

export async function getResident(id: number): Promise<Resident> {
  const { data } = await api.get<{ data: Resident }>(`/residents/${id}`);
  return data.data;
}

export async function deleteResident(id: number): Promise<void> {
  await api.delete(`/residents/${id}`);
}

export async function updateResidentPhoto(id: number, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("photo", file);
  const { data } = await api.post<{ photo_url: string }>(
    `/residents/${id}/photo`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return data.photo_url;
}

export async function deleteResidentPhoto(id: number): Promise<void> {
  await api.delete(`/residents/${id}/photo`);
}
