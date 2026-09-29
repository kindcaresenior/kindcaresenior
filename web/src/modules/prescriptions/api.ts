import api from "@/shared/http";

export interface Medication {
  id: number;
  facility_id: number;
  name: string;
  active_ingredient: string | null;
  form: string | null;
  stock_quantity: number;
  stock_unit: string;
  minimum_stock_threshold: number;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export type PrescriptionStatus = "active" | "suspended" | "closed";
export type PrescriptionFrequencyType = "fixed" | "sos";
export type PrescriptionRoute =
  | "oral"
  | "subcutaneous"
  | "intramuscular"
  | "topical"
  | "other";

export interface Prescription {
  id: number;
  resident_id: number;
  medication_id: number;
  author_id: number;
  prescribing_doctor: string | null;
  dosage: string;
  route: PrescriptionRoute;
  frequency_type: PrescriptionFrequencyType;
  interval_hours: number | null;
  first_dose_time: string | null;
  frequency_times: string[] | null;
  start_date: string;
  end_date: string | null;
  instructions: string | null;
  status: PrescriptionStatus;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type PrescriptionPayload = {
  medication_id: number;
  dosage: string;
  route: PrescriptionRoute;
  frequency_type: PrescriptionFrequencyType;
  interval_hours?: number | null;
  first_dose_time?: string | null;
  start_date?: string;
  end_date?: string | null;
  instructions?: string | null;
  prescribing_doctor?: string | null;
  status?: PrescriptionStatus;
};

export type MedicationScheduleStatus =
  | "pending"
  | "administered"
  | "late"
  | "cancelled";

export interface MedicationSchedule {
  id: number;
  prescription_id: number;
  resident_id: number;
  medication_id: number;
  scheduled_at: string;
  status: MedicationScheduleStatus;
  administered_at: string | null;
  administered_by: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  resident?: unknown;
  medication?: Medication | null;
  prescription?: Prescription | null;
}

interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    total?: number;
    per_page?: number;
    last_page?: number;
  };
}

export async function listPrescriptions(
  residentId: number,
): Promise<Prescription[]> {
  const { data } = await api.get<PaginatedResponse<Prescription>>(
    `/residents/${residentId}/prescriptions`,
  );
  return data.data;
}

export async function createPrescription(
  residentId: number,
  payload: PrescriptionPayload,
): Promise<Prescription> {
  const { data } = await api.post<{ data: Prescription }>(
    `/residents/${residentId}/prescriptions`,
    payload,
  );
  return data.data;
}

export async function updatePrescription(
  residentId: number,
  prescriptionId: number,
  payload: Partial<PrescriptionPayload>,
): Promise<Prescription> {
  const { data } = await api.patch<{ data: Prescription }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}`,
    payload,
  );
  return data.data;
}

export async function deletePrescription(
  residentId: number,
  prescriptionId: number,
): Promise<void> {
  await api.delete(`/residents/${residentId}/prescriptions/${prescriptionId}`);
}

export async function administerPrn(
  residentId: number,
  prescriptionId: number,
  notes?: string,
): Promise<MedicationSchedule> {
  const { data } = await api.post<{ data: MedicationSchedule }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}/administer-prn`,
    notes ? { notes } : {},
  );
  return data.data;
}

export async function listMedications(): Promise<Medication[]> {
  const items: Medication[] = [];
  let page = 1;
  let lastPage = 1;
  do {
    const { data } = await api.get<PaginatedResponse<Medication>>(
      "/medications",
      { params: { page } },
    );
    items.push(...data.data);
    lastPage = data.meta?.last_page ?? page;
    page += 1;
  } while (page <= lastPage);
  return items;
}

export async function listMedicationSchedules(
  date: string,
  residentId?: number,
  status?: MedicationScheduleStatus,
): Promise<MedicationSchedule[]> {
  const params: Record<string, string> = { date };
  if (residentId !== undefined) {
    params.resident_id = String(residentId);
  }
  if (status !== undefined) {
    params.status = status;
  }
  const { data } = await api.get<PaginatedResponse<MedicationSchedule>>(
    "/medication-schedules",
    { params },
  );
  return data.data;
}

export async function updateMedicationSchedule(
  scheduleId: number,
  payload: { status: MedicationScheduleStatus; notes?: string },
): Promise<MedicationSchedule> {
  const { data } = await api.patch<{ data: MedicationSchedule }>(
    `/medication-schedules/${scheduleId}`,
    payload,
  );
  return data.data;
}
