import api from "@/shared/http";

export interface NursingNoteAuthor {
  id: number;
  name: string;
}

export interface NursingNote {
  id: number;
  resident_id: number;
  author_id: number;
  author?: NursingNoteAuthor | null;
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
    current_page?: number;
    per_page?: number;
    total?: number;
    last_page?: number;
  };
}

export interface NursingNotesPage {
  items: NursingNote[];
  meta: {
    currentPage: number;
    lastPage: number;
    total: number;
  };
}

export async function listNursingNotes(
  residentId: number,
  page = 1,
  date?: string,
): Promise<NursingNotesPage> {
  const { data } = await api.get<PaginatedResponse<NursingNote>>(
    `/residents/${residentId}/nursing-notes`,
    { params: date ? { page, date } : { page } },
  );
  return {
    items: data.data,
    meta: {
      currentPage: data.meta?.current_page ?? page,
      lastPage: data.meta?.last_page ?? 1,
      total: data.meta?.total ?? data.data.length,
    },
  };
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
