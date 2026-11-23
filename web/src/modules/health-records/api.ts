import api from "@/shared/http";

export type HealthRecordCategory =
  | "diagnosis"
  | "surgery_hospitalization"
  | "exam"
  | "other";

export interface HealthRecord {
  id: number;
  resident_id: number;
  author_id: number;
  category: HealthRecordCategory;
  condition: string;
  description: string | null;
  diagnosed_at: string | null;
  status: string | null;
  created_at: string;
  updated_at: string;
}

export type HealthRecordPayload = {
  category?: HealthRecordCategory;
  condition: string;
  description?: string | null;
  diagnosed_at?: string | null;
  status?: string | null;
};

export async function listHealthRecords(
  residentId: number,
): Promise<HealthRecord[]> {
  const { data } = await api.get<{ data: HealthRecord[] }>(
    `/residents/${residentId}/health-records`,
  );
  return data.data;
}

export async function createHealthRecord(
  residentId: number,
  payload: HealthRecordPayload,
): Promise<HealthRecord> {
  const { data } = await api.post<{ data: HealthRecord }>(
    `/residents/${residentId}/health-records`,
    payload,
  );
  return data.data;
}

export async function updateHealthRecord(
  residentId: number,
  recordId: number,
  payload: HealthRecordPayload,
): Promise<HealthRecord> {
  const { data } = await api.put<{ data: HealthRecord }>(
    `/residents/${residentId}/health-records/${recordId}`,
    payload,
  );
  return data.data;
}

export async function deleteHealthRecord(
  residentId: number,
  recordId: number,
): Promise<void> {
  await api.delete(`/residents/${residentId}/health-records/${recordId}`);
}