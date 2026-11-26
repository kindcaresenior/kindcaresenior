import type { EmergencyContactType, SosPriority } from "./types";

export const CONTACT_TYPES: EmergencyContactType[] = [
  "on_call_doctor",
  "ambulance",
  "hospital",
  "family",
];

export const SOS_PRIORITIES: SosPriority[] = [1, 2, 3];

export const CONTACT_TYPE_ICONS: Record<EmergencyContactType, string> = {
  on_call_doctor: "medical_services",
  ambulance: "ambulance",
  hospital: "local_hospital",
  family: "family_restroom",
};

/** Mesmos papéis de `EmergencyAccessPolicy`, que continua sendo a autoridade. */
export const EMERGENCY_MANAGER_ROLES = ["admin", "head_nurse"];
export const EMERGENCY_VIEWER_ROLES = [...EMERGENCY_MANAGER_ROLES, "nurse", "caregiver", "doctor"];

/** Deve ser igual a `ON_CALL_TIMEZONE` da API: os plantões são horário local da ILPI. */
export const DEFAULT_ON_CALL_TIMEZONE = "America/Sao_Paulo";
export const ON_CALL_TIMEZONE: string =
  import.meta.env.VITE_ON_CALL_TIMEZONE || DEFAULT_ON_CALL_TIMEZONE;

export const MAX_SHIFT_DAYS = 7;
export const MAX_BULK_SHIFTS = 31;
export const UPCOMING_SHIFTS_LIMIT = 3;
/** Tamanho de cada página lida até encontrar os próximos plantões. */
export const UPCOMING_SHIFTS_PAGE_SIZE = 10;
export const SHIFTS_PER_PAGE = 20;

export const PUBLIC_EMERGENCY_NUMBERS = [
  { key: "samu", number: "192", icon: "ambulance" },
  { key: "firefighters", number: "193", icon: "local_fire_department" },
  { key: "civilDefense", number: "199", icon: "shield" },
] as const;
