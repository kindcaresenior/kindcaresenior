import { parseDate } from "@/shared/utils";
import { type Resident as ApiResident, type ResidentPayload } from "../api";
import {
  type ResidentModel,
  type ResidentStatus,
  type ResidentCareStatus,
  defaultResidentStatusMap,
  defaultResidentCareStatusMap,
} from "../domain";

/**
 * Converte um objeto da API (DTO) para o modelo de domínio ResidentModel.
 * Responsável apenas pela transformação de dados, não contém lógica de negócio
 * nem formatação de data/idioma: rótulos saem como CHAVES de catálogo e datas
 * como ISO cru, para o componente formatar com `d()` do `useLocale()`.
 */
export function fromApiResident(apiResident: ApiResident): ResidentModel {
  let age = 0;
  if (apiResident.birth_date) {
    // `parseDate` e não `new Date()`: data pura lida como UTC faz o aniversário
    // cair no dia anterior no Brasil e a idade errar em um dia no limite.
    const birthDate = parseDate(apiResident.birth_date);
    if (birthDate) {
      const today = new Date();
      age = today.getFullYear() - birthDate.getFullYear();
      const month = today.getMonth() - birthDate.getMonth();
      if (month < 0 || (month === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      age = Math.max(0, age);
    }
  }

  const statusMapping: ResidentStatus =
    defaultResidentStatusMap[apiResident.status] ?? {
      value: apiResident.status as ResidentStatus["value"],
      labelKey: "residents.messages.unknownValue",
      cssClass: "badge badge-muted",
    };
  const careStatusMapping: ResidentCareStatus =
    defaultResidentCareStatusMap[apiResident.care_status] ?? {
      value: apiResident.care_status as ResidentCareStatus["value"],
      labelKey: "residents.messages.unknownValue",
      cssClass: "badge badge-muted",
    };

  return {
    id: apiResident.id,
    name: apiResident.name,
    age,
    birth_date: apiResident.birth_date,
    cpf: apiResident.cpf,
    admission_date: apiResident.admission_date,
    discharge_date: apiResident.discharge_date,
    discharged_at: apiResident.discharged_at ?? null,
    room: apiResident.room,
    status: statusMapping,
    care_status: careStatusMapping,
    photo_url: apiResident.photo_url,
    emergency_contact_name: apiResident.emergency_contact_name,
    emergency_contact_phone: apiResident.emergency_contact_phone,
    wing: apiResident.wing ?? null,

    // Métodos de domínio implementados no modelo
    getDaysSinceAdmission(): number {
      const admission = parseDate(this.admission_date);
      if (!admission) return 0;
      const today = new Date();
      const diffTime = Math.abs(today.getTime() - admission.getTime());
      return Math.floor(diffTime / (1000 * 60 * 60 * 24));
    },

    getFullStatusKey(): string {
      return this.status.labelKey;
    },

    getCareStatusKey(): string {
      return this.care_status.labelKey;
    },

    getInitials(): string {
      const parts = this.name.trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return "?";
      const first = parts[0][0] ?? "";
      const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
      return (first + last).toUpperCase();
    },

    isActive(): boolean {
      return this.status.value === "active";
    },
  };
}

/**
 * Converte um modelo de domínio ResidentModel para o payload da API (ResidentPayload).
 * Remove propriedades internas do domínio e formata para envio ao backend.
 */
export function toApiPayload(residentModel: ResidentModel): ResidentPayload {
  return {
    name: residentModel.name,
    birth_date: residentModel.birth_date,
    cpf: residentModel.cpf,
    admission_date: residentModel.admission_date,
    room: residentModel.room,
    status: residentModel.status.value,
    care_status: residentModel.care_status.value,
    emergency_contact_name: residentModel.emergency_contact_name,
    emergency_contact_phone: residentModel.emergency_contact_phone,
    wing_id: residentModel.wing?.id ?? null,
  };
}