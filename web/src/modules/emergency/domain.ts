// Regras puras do módulo. As datas de plantão são o horário local da ILPI:
// nada aqui passa por UTC do navegador, `toISOString()` ou `new Date(string)`.
import { employeeInitials } from "@/modules/funcionarios/domain";
import type { FactoryOpts } from "imask";
import {
  DEFAULT_ON_CALL_TIMEZONE,
  MAX_SHIFT_DAYS,
  ON_CALL_TIMEZONE,
  SOS_PRIORITIES,
  UPCOMING_SHIFTS_LIMIT,
} from "./constants";
import type {
  ContactErrorCode,
  ContactFormField,
  ContactScopeFilter,
  ContactTypeFilter,
  EmergencyContact,
  EmergencyContactForm,
  EmergencyContactPayload,
  EmergencyContactType,
  OnCallShift,
  OnCallShiftInput,
  Period,
  ShiftDraft,
  ShiftFieldErrors,
} from "./types";

const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::\d{2})?$/;
const CRM_FORMAT = /^\d{1,3}(\.?\d{3})*\/[A-Z]{2}$/;
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINUTES_PER_DAY = 24 * 60;

function dateTimeParts(value: string) {
  const match = DATE_TIME.exec(value.trim());
  if (!match) return null;

  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const isRealDate =
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day &&
    utc.getUTCHours() === hour &&
    utc.getUTCMinutes() === minute;

  return isRealDate ? { year, month, day, hour, minute } : null;
}

/** Só para exibir com `d()`: preserva os números digitados no fuso do navegador. */
export function parseLocalDateTime(value: string): Date | null {
  const parts = dateTimeParts(value);
  if (!parts) return null;
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

export const toInputDateTime = (value: string) => value.trim().replace(" ", "T").slice(0, 16);
export const fromInputDateTime = (value: string) => value.trim().replace("T", " ").slice(0, 16);

/** Minutos de relógio: imune ao horário de verão do navegador. */
export function wallClockMinutes(value: string): number | null {
  const parts = dateTimeParts(value);
  if (!parts) return null;
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) / 60_000
  );
}

export function durationMinutes(period: Period): number | null {
  const start = wallClockMinutes(period.starts_at);
  const end = wallClockMinutes(period.ends_at);
  return start === null || end === null ? null : end - start;
}

export function durationParts(minutes: number) {
  return {
    days: Math.floor(minutes / MINUTES_PER_DAY),
    hours: Math.floor((minutes % MINUTES_PER_DAY) / 60),
    minutes: minutes % 60,
  };
}

/** Períodos encostados (um termina quando o outro começa) não coincidem. */
export function periodsOverlap(a: Period, b: Period): boolean {
  const [aStart, aEnd, bStart, bEnd] = [a.starts_at, a.ends_at, b.starts_at, b.ends_at].map(
    wallClockMinutes,
  );
  if (aStart === null || aEnd === null || bStart === null || bEnd === null) return false;
  return aStart < bEnd && bStart < aEnd;
}

export function validateShiftFields(shift: {
  emergency_contact_id: number | null;
  starts_at: string;
  ends_at: string;
}): ShiftFieldErrors {
  const errors: ShiftFieldErrors = {};

  if (!shift.emergency_contact_id) errors.emergency_contact_id = "doctorRequired";
  if (wallClockMinutes(shift.starts_at) === null) errors.starts_at = "startRequired";
  if (wallClockMinutes(shift.ends_at) === null) errors.ends_at = "endRequired";

  const duration = durationMinutes(shift);
  if (duration !== null) {
    if (duration <= 0) errors.ends_at = "endAfterStart";
    else if (duration > MAX_SHIFT_DAYS * MINUTES_PER_DAY) errors.ends_at = "tooLong";
  }

  return errors;
}

const isCompletePeriod = (errors: ShiftFieldErrors) => !errors.starts_at && !errors.ends_at;

/** Erros de cada rascunho, inclusive sobreposição entre eles e com o que já foi carregado. */
export function validateShiftDrafts(
  drafts: ShiftDraft[],
  existing: Period[],
): Record<number, ShiftFieldErrors> {
  const result: Record<number, ShiftFieldErrors> = {};
  for (const draft of drafts) result[draft.key] = validateShiftFields(draft);

  drafts.forEach((draft, index) => {
    if (!isCompletePeriod(result[draft.key])) return;

    if (existing.some((period) => periodsOverlap(draft, period))) {
      result[draft.key].starts_at = "overlap";
    }

    for (const other of drafts.slice(index + 1)) {
      if (isCompletePeriod(result[other.key]) && periodsOverlap(draft, other)) {
        result[draft.key].starts_at = "overlap";
        result[other.key].starts_at = "overlap";
      }
    }
  });

  return result;
}

/** Intervalos entre períodos consecutivos. É um aviso: não impede salvar. */
export function findCoverageGaps(periods: Period[]): Period[] {
  const ordered = periods
    .map((period) => ({
      period,
      start: wallClockMinutes(period.starts_at),
      end: wallClockMinutes(period.ends_at),
    }))
    .filter(
      (item): item is { period: Period; start: number; end: number } =>
        item.start !== null && item.end !== null && item.end > item.start,
    )
    .sort((a, b) => a.start - b.start);

  const gaps: Period[] = [];
  let latest = ordered[0];

  for (const item of ordered.slice(1)) {
    if (item.start > latest.end) {
      gaps.push({
        starts_at: fromInputDateTime(latest.period.ends_at),
        ends_at: fromInputDateTime(item.period.starts_at),
      });
    }
    if (item.end > latest.end) latest = item;
  }

  return gaps;
}

export function toShiftInput(draft: ShiftDraft): OnCallShiftInput {
  return {
    emergency_contact_id: draft.emergency_contact_id as number,
    starts_at: fromInputDateTime(draft.starts_at),
    ends_at: fromInputDateTime(draft.ends_at),
  };
}

function wallClockFormatter(timeZone: string): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };

  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: DEFAULT_ON_CALL_TIMEZONE });
  }
}

/** Horário atual da ILPI (`YYYY-MM-DD HH:mm`), em qualquer fuso do navegador. */
export function facilityDateTime(now: Date = new Date(), timeZone = ON_CALL_TIMEZONE): string {
  const parts = Object.fromEntries(
    wallClockFormatter(timeZone)
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export const facilityDate = (now: Date = new Date(), timeZone = ON_CALL_TIMEZONE) =>
  facilityDateTime(now, timeZone).slice(0, 10);

/** Depois do plantão vigente ou, sem ele, depois do horário atual da ILPI. */
export function upcomingShifts(
  shifts: OnCallShift[],
  current: OnCallShift | null,
  now: string = facilityDateTime(),
): OnCallShift[] {
  const reference = wallClockMinutes(current?.ends_at ?? now) ?? 0;

  return shifts
    .filter((shift) => {
      const start = wallClockMinutes(shift.starts_at);
      return shift.id !== current?.id && start !== null && start >= reference;
    })
    .slice(0, UPCOMING_SHIFTS_LIMIT);
}

// ---- Telefones --------------------------------------------------------------

export const digitsOnly = (value: string | null | undefined) => (value ?? "").replace(/\D+/g, "");

export const telHref = (phone: string) => `tel:${digitsOnly(phone)}`;

export function whatsappHref(whatsapp: string | null | undefined): string | null {
  const digits = digitsOnly(whatsapp);
  if (digits.length === 10 || digits.length === 11) return `https://wa.me/55${digits}`;
  if (digits.length === 12 || digits.length === 13) return `https://wa.me/${digits}`;
  return null;
}

// Números 0800, 0300, 0500 e 0900 não têm DDD.
const NON_GEOGRAPHIC_PHONE = /^0[3589]00/;
// Números únicos nacionais, como 3003-0000 e 4004-0000.
const NATIONAL_SINGLE_PHONE = /^[34]00/;
const AREA_CODE = "(?:1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])";
const MOBILE_PHONE = new RegExp(`^${AREA_CODE}9\\d{8}$`);
const LANDLINE_PHONE = new RegExp(`^${AREA_CODE}[2-5]\\d{7}$`);
// O WhatsApp ainda registra celulares antigos, sem o nono dígito.
const WHATSAPP_TEN_DIGITS = new RegExp(`^${AREA_CODE}[2-9]\\d{7}$`);
const COUNTRY_CODE = "55";

const PHONE_PATTERNS = {
  digits: "0000000000000",
  nonGeographic: "0000 000 0000",
  nationalSingle: "0000-0000",
  landline: "(00) 0000-0000",
  mobile: "(00) 00000-0000",
};

const hasCountryCode = (digits: string) => digits.length > 11 && digits.startsWith(COUNTRY_CODE);
const withoutCountryCode = (digits: string) =>
  hasCountryCode(digits) ? digits.slice(COUNTRY_CODE.length) : digits;

// O formato depende da quantidade de dígitos: 192 e o início de um DDD 19 são
// iguais até o quinto dígito. Só o código 55 permite passar de 11 dígitos.
function phonePattern(digits: string): string {
  if (digits.length <= 4) return PHONE_PATTERNS.digits;
  if (NON_GEOGRAPHIC_PHONE.test(digits)) return PHONE_PATTERNS.nonGeographic;
  if (NATIONAL_SINGLE_PHONE.test(digits)) return PHONE_PATTERNS.nationalSingle;
  if (hasCountryCode(digits)) return PHONE_PATTERNS.digits;
  return digits.length > 10 ? PHONE_PATTERNS.mobile : PHONE_PATTERNS.landline;
}

// O v-model recebe o texto antes da máscara, com o dígito que ela recusou. Aqui
// o valor volta a ser o que aparece no campo.
export function phoneDigits(value: string | null | undefined): string {
  const digits = digitsOnly(value);
  if (NATIONAL_SINGLE_PHONE.test(digits)) return digits.slice(0, 8);
  return digits.slice(0, hasCountryCode(digits) ? 13 : 11);
}

export function isValidPhone(digits: string): boolean {
  const national = withoutCountryCode(digits);
  return (
    /^1\d{2,3}$/.test(digits) ||
    /^0[3589]00\d{6,7}$/.test(digits) ||
    /^[34]00\d{5}$/.test(digits) ||
    MOBILE_PHONE.test(national) ||
    LANDLINE_PHONE.test(national)
  );
}

export function isValidWhatsapp(digits: string): boolean {
  const national = withoutCountryCode(digits);
  return MOBILE_PHONE.test(national) || WHATSAPP_TEN_DIGITS.test(national);
}

export const emergencyPhoneMask: FactoryOpts = {
  mask: Object.values(PHONE_PATTERNS).map((mask) => ({ mask })),
  // `tail` traz os dígitos à direita do cursor numa edição no meio do número.
  dispatch: (appended, dynamicMasked, _flags, tail) => {
    const pattern = phonePattern(digitsOnly(`${dynamicMasked.value}${appended}${String(tail)}`));
    return dynamicMasked.compiledMasks.find(({ mask }) => mask === pattern)!;
  },
};

export function formatPhone(phone: string | null | undefined): string {
  const digits = digitsOnly(phone);

  if (NON_GEOGRAPHIC_PHONE.test(digits) && (digits.length === 10 || digits.length === 11)) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  if (NATIONAL_SINGLE_PHONE.test(digits) && digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return phone ?? "";
}

// ---- Contatos ----------------------------------------------------------------

export function contactsByPriority(contacts: EmergencyContact[]) {
  return SOS_PRIORITIES.map((priority) => ({
    priority,
    contacts: contacts.filter((contact) => contact.sos_priority === priority),
  })).filter((group) => group.contacts.length > 0);
}

export function matchesScope(contact: EmergencyContact, scope: ContactScopeFilter): boolean {
  if (scope === "general") return contact.resident_id === null;
  if (scope === "linked") return contact.resident_id !== null;
  return true;
}

export function filterContacts(
  contacts: EmergencyContact[],
  type: ContactTypeFilter,
  scope: ContactScopeFilter,
): EmergencyContact[] {
  return contacts.filter(
    (contact) => (type === "all" || contact.type === type) && matchesScope(contact, scope),
  );
}

export function countContactsByType(
  contacts: EmergencyContact[],
): Record<ContactTypeFilter, number> {
  const counts: Record<ContactTypeFilter, number> = {
    all: contacts.length,
    on_call_doctor: 0,
    ambulance: 0,
    hospital: 0,
    family: 0,
  };
  for (const contact of contacts) counts[contact.type] += 1;
  return counts;
}

export const hasContactDetails = (contact: EmergencyContact) =>
  Boolean(
    contact.email ||
      contact.response_time_notes ||
      contact.contract_notes ||
      contact.operational_notes,
  );

export function emptyContactForm(type: EmergencyContactType = "on_call_doctor"): EmergencyContactForm {
  return {
    type,
    name: "",
    crm: "",
    medical_specialty: "",
    phone: "",
    whatsapp: "",
    same_as_phone: false,
    resident_id: null,
    sos_priority: 1,
    email: "",
    response_time_notes: "",
    contract_notes: "",
    operational_notes: "",
  };
}

export function contactToForm(contact: EmergencyContact): EmergencyContactForm {
  return {
    type: contact.type,
    name: contact.name,
    crm: contact.crm ?? "",
    medical_specialty: contact.medical_specialty ?? "",
    phone: formatPhone(contact.phone),
    whatsapp: formatPhone(contact.whatsapp),
    same_as_phone: contact.same_as_phone,
    resident_id: contact.resident_id,
    sos_priority: contact.sos_priority,
    email: contact.email ?? "",
    response_time_notes: contact.response_time_notes ?? "",
    contract_notes: contact.contract_notes ?? "",
    operational_notes: contact.operational_notes ?? "",
  };
}

const normalizeCrm = (crm: string) => crm.trim().toUpperCase();
const orNull = (value: string) => value.trim() || null;

export function validateContactForm(
  form: EmergencyContactForm,
): Partial<Record<ContactFormField, ContactErrorCode>> {
  const errors: Partial<Record<ContactFormField, ContactErrorCode>> = {};
  const phone = phoneDigits(form.phone);
  const whatsapp = phoneDigits(form.same_as_phone ? form.phone : form.whatsapp);

  if (!form.name.trim()) errors.name = "nameRequired";

  if (form.type === "on_call_doctor") {
    const crm = normalizeCrm(form.crm);
    if (!crm) errors.crm = "crmRequired";
    else if (!CRM_FORMAT.test(crm)) errors.crm = "crmFormat";
  }

  if (!phone) errors.phone = "phoneRequired";
  else if (!isValidPhone(phone)) errors.phone = "phoneDigits";

  if (whatsapp && !isValidWhatsapp(whatsapp)) errors.whatsapp = "whatsappDigits";

  if (form.type === "family" && form.resident_id === null) errors.resident_id = "residentRequired";
  if (form.email.trim() && !EMAIL_FORMAT.test(form.email.trim())) errors.email = "emailInvalid";

  return errors;
}

export function toContactPayload(form: EmergencyContactForm): EmergencyContactPayload {
  const isDoctor = form.type === "on_call_doctor";
  const phone = phoneDigits(form.phone);

  return {
    type: form.type,
    name: form.name.trim(),
    crm: isDoctor ? normalizeCrm(form.crm) : null,
    medical_specialty: isDoctor ? orNull(form.medical_specialty) : null,
    phone,
    whatsapp: form.same_as_phone ? phone : phoneDigits(form.whatsapp) || null,
    same_as_phone: form.same_as_phone,
    resident_id: form.resident_id,
    sos_priority: form.sos_priority,
    email: orNull(form.email),
    response_time_notes: orNull(form.response_time_notes),
    contract_notes: orNull(form.contract_notes),
    operational_notes: orNull(form.operational_notes),
  };
}

/** General ambulance with the highest priority; ties preserve API order. */
export function primaryAmbulance(contacts: EmergencyContact[]): EmergencyContact | null {
  return contacts.filter((c) => c.type === "ambulance" && c.resident_id === null)
    .reduce<EmergencyContact | null>((best, c) => !best || c.sos_priority < best.sos_priority ? c : best, null);
}

export function otherSosContacts(contacts: EmergencyContact[], ambulanceId: number | null, doctorId: number | null): EmergencyContact[] {
  return contacts.filter((c) => c.resident_id === null && c.id !== ambulanceId && c.id !== doctorId)
    .sort((a, b) => a.sos_priority - b.sos_priority);
}

/** Iniciais do médico, sem contar o título ("Dra. Lívia" vira "L"). */
export function doctorInitials(name: string | null | undefined): string {
  return employeeInitials((name ?? "").trim().replace(/^dra?\.?\s+/i, ""));
}

/** Médicos que atendem a casa toda: os vinculados são particulares de um residente. */
export function schedulableDoctors(doctors: EmergencyContact[]): EmergencyContact[] {
  return doctors.filter((doctor) => doctor.resident_id === null);
}

export function formatZip(zip: string): string {
  const digits = digitsOnly(zip);
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : zip;
}
