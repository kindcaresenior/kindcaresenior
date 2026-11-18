export type EmergencyContactType = "on_call_doctor" | "ambulance" | "hospital" | "family";
export type SosPriority = 1 | 2 | 3;

export interface ResidentEmergencyContact {
  id: number;
  name: string;
  room: string | null;
  age: number | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
}

export interface EmergencyContact {
  id: number;
  facility_id: number;
  type: EmergencyContactType;
  name: string;
  crm: string | null;
  medical_specialty: string | null;
  phone: string;
  whatsapp: string | null;
  same_as_phone: boolean;
  resident_id: number | null;
  sos_priority: SosPriority;
  email: string | null;
  response_time_notes: string | null;
  contract_notes: string | null;
  operational_notes: string | null;
}

export interface EmergencyContactPayload {
  type: EmergencyContactType;
  name: string;
  crm: string | null;
  medical_specialty: string | null;
  phone: string;
  whatsapp: string | null;
  same_as_phone: boolean;
  resident_id: number | null;
  sos_priority: SosPriority;
  email: string | null;
  response_time_notes: string | null;
  contract_notes: string | null;
  operational_notes: string | null;
}

/** Estado do formulário: tudo como o usuário digitou. */
export interface EmergencyContactForm {
  type: EmergencyContactType;
  name: string;
  crm: string;
  medical_specialty: string;
  phone: string;
  whatsapp: string;
  same_as_phone: boolean;
  resident_id: number | null;
  sos_priority: SosPriority;
  email: string;
  response_time_notes: string;
  contract_notes: string;
  operational_notes: string;
}

export type ContactFormField = keyof EmergencyContactForm;
export type ContactErrorCode =
  | "nameRequired"
  | "crmRequired"
  | "crmFormat"
  | "phoneRequired"
  | "phoneDigits"
  | "whatsappDigits"
  | "residentRequired"
  | "emailInvalid";

export type ContactTypeFilter = "all" | EmergencyContactType;
export type ContactScopeFilter = "all" | "general" | "linked";

export interface OnCallShift {
  id: number;
  facility_id: number;
  emergency_contact_id: number;
  user_id: number | null;
  contact_name: string | null;
  crm: string | null;
  specialty: string | null;
  phone: string | null;
  whatsapp: string | null;
  /** Horário local da ILPI: `YYYY-MM-DD HH:mm`. */
  starts_at: string;
  ends_at: string;
}

export interface OnCallShiftInput {
  emergency_contact_id: number;
  starts_at: string;
  ends_at: string;
}

export interface OnCallShiftPage {
  data: OnCallShift[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface OnCallShiftQuery {
  from?: string;
  to?: string;
  page?: number;
  per_page?: number;
}

export interface Period {
  starts_at: string;
  ends_at: string;
}

/** Linha de "Montar lista". As datas ficam no formato do `datetime-local`. */
export interface ShiftDraft extends Period {
  key: number;
  emergency_contact_id: number | null;
}

export type ShiftField = "emergency_contact_id" | "starts_at" | "ends_at";
export type ShiftErrorCode =
  | "doctorRequired"
  | "startRequired"
  | "endRequired"
  | "endAfterStart"
  | "tooLong"
  | "overlap";
export type ShiftFieldErrors = Partial<Record<ShiftField, ShiftErrorCode>>;
