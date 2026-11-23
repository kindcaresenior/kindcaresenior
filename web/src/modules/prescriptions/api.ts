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
  dose_quantity: number | null;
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
  dose_quantity?: number | null;
  expected_stock_unit?: string;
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
  dose_quantity: number | null;
  scheduled_at: string;
  administrable_at?: string | null;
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

type PrescriptionDto = Omit<Prescription, "dose_quantity"> & { dose_quantity: string | null };
type ScheduleDto = Omit<MedicationSchedule, "dose_quantity"> & { dose_quantity: string | null };
const mapPrescription = (item: PrescriptionDto): Prescription => ({
  ...item, dose_quantity: item.dose_quantity == null ? null : Number(item.dose_quantity),
});
const mapSchedule = (item: ScheduleDto): MedicationSchedule => ({
  ...item, dose_quantity: item.dose_quantity == null ? null : Number(item.dose_quantity),
});

export async function listPrescriptions(
  residentId: number,
): Promise<Prescription[]> {
  const { data } = await api.get<PaginatedResponse<PrescriptionDto>>(
    `/residents/${residentId}/prescriptions`,
  );
  return data.data.map(mapPrescription);
}

export async function createPrescription(
  residentId: number,
  payload: PrescriptionPayload,
): Promise<Prescription> {
  const { data } = await api.post<{ data: PrescriptionDto }>(
    `/residents/${residentId}/prescriptions`,
    payload,
  );
  return mapPrescription(data.data);
}

export async function updatePrescription(
  residentId: number,
  prescriptionId: number,
  payload: Partial<PrescriptionPayload>,
): Promise<Prescription> {
  const { data } = await api.patch<{ data: PrescriptionDto }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}`,
    payload,
  );
  return mapPrescription(data.data);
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
  const { data } = await api.post<{ data: ScheduleDto }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}/administer-prn`,
    notes ? { notes } : {},
  );
  return mapSchedule(data.data);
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
  const { data } = await api.get<PaginatedResponse<ScheduleDto>>(
    "/medication-schedules",
    { params },
  );
  return data.data.map(mapSchedule);
}

export async function updateMedicationSchedule(
  scheduleId: number,
  payload: { status: MedicationScheduleStatus; notes?: string },
): Promise<MedicationSchedule> {
  const { data } = await api.patch<{ data: ScheduleDto }>(
    `/medication-schedules/${scheduleId}`,
    payload,
  );
  return mapSchedule(data.data);
}
