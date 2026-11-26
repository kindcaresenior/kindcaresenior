import api from "@/shared/http";
import type {
  EmergencyContact,
  EmergencyContactPayload,
  EmergencyContactType,
  OnCallShift,
  OnCallShiftInput,
  OnCallShiftPage,
  OnCallShiftQuery,
  ResidentEmergencyContact,
} from "./types";

export async function fetchResidentEmergencyContacts(search: string): Promise<ResidentEmergencyContact[]> {
  const { data } = await api.get<{ data: ResidentEmergencyContact[] }>("/emergency-contacts/resident-contacts", {
    params: { search },
  });
  return data.data;
}

export async function fetchEmergencyContacts(
  params: { type?: EmergencyContactType } = {},
): Promise<EmergencyContact[]> {
  const { data } = await api.get<{ data: EmergencyContact[] }>("/emergency-contacts", { params });
  return data.data;
}

export async function fetchEmergencyContact(id: number): Promise<EmergencyContact> {
  const { data } = await api.get<{ data: EmergencyContact }>(`/emergency-contacts/${id}`);
  return data.data;
}

export async function createEmergencyContact(
  payload: EmergencyContactPayload,
): Promise<EmergencyContact> {
  const { data } = await api.post<{ data: EmergencyContact }>("/emergency-contacts", payload);
  return data.data;
}

export async function updateEmergencyContact(
  id: number,
  payload: EmergencyContactPayload,
): Promise<EmergencyContact> {
  const { data } = await api.put<{ data: EmergencyContact }>(`/emergency-contacts/${id}`, payload);
  return data.data;
}

export async function deleteEmergencyContact(id: number): Promise<void> {
  await api.delete(`/emergency-contacts/${id}`);
}

export async function fetchCurrentOnCallShift(): Promise<OnCallShift | null> {
  const { data } = await api.get<{ data: OnCallShift | null }>("/on-call-shifts/current");
  return data.data;
}

export async function fetchOnCallShifts(params: OnCallShiftQuery): Promise<OnCallShiftPage> {
  const { data } = await api.get<OnCallShiftPage>("/on-call-shifts", { params });
  return data;
}

/** Tudo ou nada: se um período falhar, nenhum é salvo. */
export async function createOnCallShifts(shifts: OnCallShiftInput[]): Promise<OnCallShift[]> {
  const { data } = await api.post<{ data: OnCallShift[] }>("/on-call-shifts/bulk", { shifts });
  return data.data;
}

export async function updateOnCallShift(
  id: number,
  payload: Partial<OnCallShiftInput>,
): Promise<OnCallShift> {
  const { data } = await api.put<{ data: OnCallShift }>(`/on-call-shifts/${id}`, payload);
  return data.data;
}

export async function deleteOnCallShift(id: number): Promise<void> {
  await api.delete(`/on-call-shifts/${id}`);
}
