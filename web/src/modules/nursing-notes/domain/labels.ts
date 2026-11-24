// Chaves de catálogo dos rótulos de avaliação da evolução (`.ts` puro não tem
// `t()`): quem exibe traduz no call site. Os valores do enum vêm da API/da tag.

import type { ConsciousnessLevel, GeneralCondition, NoteCategory } from "./note-format";

export const CONSCIOUSNESS_LABEL_KEYS: Record<ConsciousnessLevel, string> = {
  lucid: "residents.nursingNotes.options.consciousnessLucid",
  drowsy: "residents.nursingNotes.options.consciousnessDrowsy",
  agitated: "residents.nursingNotes.options.consciousnessAgitated",
  attention: "residents.nursingNotes.options.consciousnessAttention",
};

export const GENERAL_CONDITION_LABEL_KEYS: Record<GeneralCondition, string> = {
  good: "nursingNotes.generalCondition.good",
  regular: "nursingNotes.generalCondition.regular",
  compromised: "nursingNotes.generalCondition.compromised",
};

export const CATEGORY_OPTION_LABEL_KEYS: Record<NoteCategory, string> = {
  routine: "residents.nursingNotes.options.categoryRoutine",
  clinical_incident: "residents.nursingNotes.options.categoryClinicalIncident",
  complaint: "residents.nursingNotes.options.categoryComplaint",
  post_medication: "residents.nursingNotes.options.categoryPostMedication",
  other: "residents.nursingNotes.options.categoryOther",
};

export const SHIFT_OPTION_LABEL_KEYS: Record<string, string> = {
  morning: "residents.nursingNotes.options.shiftMorning",
  afternoon: "residents.nursingNotes.options.shiftAfternoon",
  night: "residents.nursingNotes.options.shiftNight",
};
