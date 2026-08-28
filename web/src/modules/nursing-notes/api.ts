import api from "@/shared/http";

export interface NursingNote {
  id: number;
  resident_id: number;
  author_id: number;
  note: string;
  shift: string;
  recorded_at: string;
  created_at: string;
  updated_at: string;
}

export type NursingNotePayload = {
  note: string;
  shift: string;
  recorded_at: string;
};

interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    total?: number;
    per_page?: number;
    last_page?: number;
  };
}

export async function listNursingNotes(
  residentId: number,
): Promise<NursingNote[]> {
  const { data } = await api.get<PaginatedResponse<NursingNote>>(
    `/residents/${residentId}/nursing-notes`,
  );
  return data.data;
}

export async function createNursingNote(
  residentId: number,
  payload: NursingNotePayload,
): Promise<NursingNote> {
  const { data } = await api.post<{ data: NursingNote }>(
    `/residents/${residentId}/nursing-notes`,
    payload,
  );
  return data.data;
}

export async function updateNursingNote(
  residentId: number,
  noteId: number,
  payload: NursingNotePayload,
): Promise<NursingNote> {
  const { data } = await api.put<{ data: NursingNote }>(
    `/residents/${residentId}/nursing-notes/${noteId}`,
    payload,
  );
  return data.data;
}

export async function deleteNursingNote(
  residentId: number,
  noteId: number,
): Promise<void> {
  await api.delete(`/residents/${residentId}/nursing-notes/${noteId}`);
}