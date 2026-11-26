import api from "@/shared/http";
import type { VitalSignsValues } from "@/modules/vital-signs/domain/fields";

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
  /** Aferição estruturada ativa (TASK-720); `null` quando não há ou foi removida. */
  vital_signs?: (VitalSignsValues & { measured_at: string }) | null;
  /** `none`: a nota nunca teve aferição estruturada (o bloco legado pode valer). */
  vital_signs_status?: "recorded" | "removed" | "none";
  created_at: string;
  updated_at: string;
}

export type NursingNotePayload = {
  note: string;
  shift: string;
  recorded_at: string;
  /** Criação: omitir sem sinais. Edição: objeto completo, ou `null` para remover. */
  vital_signs?: VitalSignsValues | null;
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

export interface DailyOverviewResident {
  id: number;
  name: string;
  birth_date: string | null;
  room: string | null;
  wing: { id: number; name: string } | null;
  care_status: "stable" | "under_observation" | "special_care" | string;
  photo_url: string | null;
}

export interface DailyOverviewItem {
  resident: DailyOverviewResident;
  status: "pending" | "completed";
  notes_today: number;
  last_recorded_at: string | null;
  last_author: NursingNoteAuthor | null;
}

export interface DailyOverview {
  data: DailyOverviewItem[];
  meta: {
    date: string;
    next_day_at?: string;
    facility_name?: string | null;
    total: number;
    completed: number;
    pending: number;
  };
}

/** Painel do dia: todos os residentes ativos da unidade em uma única chamada. */
export async function getDailyOverview(): Promise<DailyOverview> {
  const { data } = await api.get<DailyOverview>("/nursing-notes/daily-overview");
  return data;
}
