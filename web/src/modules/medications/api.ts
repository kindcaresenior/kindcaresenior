import api from "@/shared/http";

export interface Medication {
  id: number;
  facility_id: number;
  name: string;
  active_ingredient: string | null;
  form: string | null;
  dosage: string | null;
  stock_quantity: number;
  stock_unit: string;
  minimum_stock_threshold: number;
  storage_conditions: string | null;
  storage_location_id: number | null;
  storage_location?: StorageLocation | null;
  lot_number: string | null;
  expiration_date: string | null;
  prescription_type: string | null;
  instructions: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface StorageLocation {
  id: number;
  facility_id: number;
  name: string;
  code: string;
  description: string | null;
  icon: string;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface StorageLocationWithCount extends StorageLocation {
  linked_medications_count: number;
}

export interface MedicationStockAlert {
  id: number;
  medication_id: number;
  facility_id: number;
  triggered_at: string | null;
  resolved_at: string | null;
  status: string | null;
  stock_at_trigger: number;
  created_at: string | null;
  updated_at: string | null;
  medication?: Medication | null;
}

export interface MedicationResident {
  id: number;
  name: string;
  room: string | null;
  bed?: string | null;
}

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
  administrable_at?: string;
  status: MedicationScheduleStatus;
  administered_at: string | null;
  administered_by: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  resident?: MedicationResident | null;
  medication?: Medication | null;
  prescription?: unknown | null;
}

export interface MedicationPayload {
  name: string;
  active_ingredient?: string | null;
  form?: string | null;
  dosage?: string | null;
  stock_quantity?: number;
  expected_stock_quantity?: number;
  expected_stock_unit?: string;
  stock_unit?: string;
  minimum_stock_threshold?: number;
  storage_conditions?: string | null;
  storage_location_id?: number | null;
  lot_number?: string | null;
  expiration_date?: string | null;
  prescription_type?: string | null;
  instructions?: string | null;
  status?: string | null;
}

interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    total?: number;
    per_page?: number;
    last_page?: number;
  };
}

export interface ListSchedulesParams {
  date?: string;
  status?: string;
  resident_id?: number;
}

export async function listSchedules(
  params?: ListSchedulesParams,
): Promise<MedicationSchedule[]> {
  const { data } = await api.get<PaginatedResponse<ScheduleDto>>(
    "/medication-schedules",
    { params },
  );
  return data.data.map(mapSchedule);
}

export async function confirmSchedule(
  scheduleId: number,
): Promise<MedicationSchedule> {
  const { data } = await api.patch<{ data: ScheduleDto }>(
    `/medication-schedules/${scheduleId}`,
    { status: "administered" },
  );
  return mapSchedule(data.data);
}

export async function cancelSchedule(
  scheduleId: number,
  notes: string,
): Promise<MedicationSchedule> {
  const { data } = await api.patch<{ data: ScheduleDto }>(
    `/medication-schedules/${scheduleId}`,
    { status: "cancelled", notes },
  );
  return mapSchedule(data.data);
}

export type PrescriptionFrequencyType = "fixed" | "sos";

export type PrescriptionRouteValue =
  | "oral"
  | "ophthalmic"
  | "topical"
  | "inhalation"
  | "nasal"
  | "intravenous"
  | "intramuscular"
  | "subcutaneous"
  | "intradermal"
  | "sublingual"
  | "buccal"
  | "otic"
  | "rectal"
  | "vaginal"
  | "transdermal"
  | "other";

export interface PrescriptionPayload {
  medication_id: number;
  dosage: string;
  dose_quantity?: number | null;
  expected_stock_unit?: string;
  route: PrescriptionRouteValue;
  frequency_type: PrescriptionFrequencyType;
  interval_hours?: number | null;
  first_dose_time?: string | null;
  start_date: string;
  end_date?: string | null;
  instructions?: string | null;
}

export interface Prescription {
  id: number;
  resident_id: number;
  medication_id: number;
  author_id: number;
  prescribing_doctor: string | null;
  dosage: string;
  dose_quantity: number | null;
  route: PrescriptionRouteValue;
  frequency_type: PrescriptionFrequencyType;
  interval_hours: number | null;
  first_dose_time: string | null;
  frequency_times: string[] | null;
  start_date: string | null;
  end_date: string | null;
  instructions: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
  medication?: { id: number; name: string; form: string | null; dosage: string | null } | null;
  resident?: MedicationResident | null;
}

type PrescriptionDto = Omit<Prescription, "dose_quantity"> & { dose_quantity: string | null };
type ScheduleDto = Omit<MedicationSchedule, "dose_quantity"> & { dose_quantity: string | null };
const mapPrescription = (item: PrescriptionDto): Prescription => ({
  ...item, dose_quantity: item.dose_quantity == null ? null : Number(item.dose_quantity),
});
const mapSchedule = (item: ScheduleDto): MedicationSchedule => ({
  ...item, dose_quantity: item.dose_quantity == null ? null : Number(item.dose_quantity),
});

export async function createPrescription(
  residentId: number,
  payload: PrescriptionPayload,
): Promise<{ id: number }> {
  const { data } = await api.post<{ data: { id: number } }>(
    `/residents/${residentId}/prescriptions`,
    payload,
  );
  return data.data;
}

export async function getPrescription(
  residentId: number,
  prescriptionId: number,
): Promise<Prescription> {
  const { data } = await api.get<{ data: PrescriptionDto }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}`,
  );
  return mapPrescription(data.data);
}

export async function updatePrescription(
  residentId: number,
  prescriptionId: number,
  payload: Partial<PrescriptionPayload>,
): Promise<Prescription> {
  const { data } = await api.put<{ data: PrescriptionDto }>(
    `/residents/${residentId}/prescriptions/${prescriptionId}`,
    payload,
  );
  return mapPrescription(data.data);
}

// The API returns decimal columns as strings ("485.00"); convert once, here.
type MedicationDto = Omit<Medication, "stock_quantity" | "minimum_stock_threshold"> & {
  stock_quantity: string | number;
  minimum_stock_threshold: string | number;
};
const mapMedication = (item: MedicationDto): Medication => ({
  ...item,
  stock_quantity: Number(item.stock_quantity),
  minimum_stock_threshold: Number(item.minimum_stock_threshold),
});

export async function listMedications(params?: {
  page?: number;
  search?: string;
}): Promise<Medication[]> {
  const data = await fetchMedicationPage(params);
  return data.data.map(mapMedication);
}

async function fetchMedicationPage(params?: { page?: number; search?: string }) {
  const { data } = await api.get<PaginatedResponse<MedicationDto>>(
    "/medications",
    { params },
  );
  return data;
}

export interface StockEntryPayload {
  quantity: number;
  expected_stock_unit: string;
  lot_number?: string;
  expiration_date?: string;
  storage_location_id?: number;
}

export async function createStockEntry(
  medicationId: number,
  payload: StockEntryPayload,
): Promise<Medication> {
  const { data } = await api.post<{ data: MedicationDto }>(
    `/medications/${medicationId}/stock-entries`,
    payload,
  );
  return mapMedication(data.data);
}

export async function listStockAlerts(): Promise<MedicationStockAlert[]> {
  const { data } = await api.get<PaginatedResponse<MedicationStockAlert>>(
    "/medications/stock-alerts",
  );
  return data.data;
}

export async function getMedication(id: number): Promise<Medication> {
  const { data } = await api.get<{ data: MedicationDto }>(`/medications/${id}`);
  return mapMedication(data.data);
}

export async function createMedication(
  payload: MedicationPayload,
): Promise<Medication> {
  const { data } = await api.post<{ data: MedicationDto }>("/medications", payload);
  return mapMedication(data.data);
}

export async function updateMedication(
  id: number,
  payload: Partial<MedicationPayload>,
): Promise<Medication> {
  const { data } = await api.put<{ data: MedicationDto }>(
    `/medications/${id}`,
    payload,
  );
  return mapMedication(data.data);
}

// --- Storage Location CRUD ---

export async function listStorageLocations(): Promise<StorageLocationWithCount[]> {
  const { data } = await api.get<{ data: StorageLocationWithCount[] }>(
    "/storage-locations",
  );
  return data.data;
}

export async function getStorageLocation(id: number): Promise<StorageLocation> {
  const { data } = await api.get<{ data: StorageLocation }>(
    `/storage-locations/${id}`,
  );
  return data.data;
}

export interface StorageLocationPayload {
  name: string;
  code: string;
  description?: string | null;
  icon?: string;
  is_active?: boolean;
}

export async function createStorageLocation(
  payload: StorageLocationPayload,
): Promise<StorageLocation> {
  const { data } = await api.post<{ data: StorageLocation }>(
    "/storage-locations",
    payload,
  );
  return data.data;
}

export async function updateStorageLocation(
  id: number,
  payload: Partial<StorageLocationPayload>,
): Promise<StorageLocation> {
  const { data } = await api.put<{ data: StorageLocation }>(
    `/storage-locations/${id}`,
    payload,
  );
  return data.data;
}

export async function deleteStorageLocation(id: number): Promise<void> {
  await api.delete(`/storage-locations/${id}`);
}

export async function listLinkedMedications(locationId: number): Promise<Medication[]> {
  const linked = new Map<number, Medication>();
  let page = 1;
  let lastPage: number;
  do {
    const response = await fetchMedicationPage({ page });
    for (const item of response.data) {
      if (item.storage_location_id === locationId) linked.set(item.id, mapMedication(item));
    }
    lastPage = response.meta?.last_page ?? page;
    page += 1;
  } while (page <= lastPage);
  return [...linked.values()];
}

export async function reassignStorageLocation(
  id: number,
  payload: { target_storage_location_id: number; medication_ids: number[] },
) {
  const { data } = await api.post<{ moved_count: number; linked_medications_count: number }>(
    `/storage-locations/${id}/reassign`,
    payload,
  );
  return data;
}
