export interface EnumOption {
  value: string;
  label: string;
}

function byValue(options: Record<string, string>) {
  return (value?: string | null): string =>
    value ? options[value] ?? value : "";
}

export const MEDICATION_FORM_OPTIONS: EnumOption[] = [
  { value: "oral", label: "Comprimido" },
  { value: "oral", label: "Cápsula" },
  { value: "oral", label: "Gotas / Solução Oral" },
  { value: "injectable", label: "Solução Injetável" },
  { value: "topical", label: "Pomada / Creme Tópico" },
  { value: "oral", label: "Xarope / Suspensão" },
  { value: "oral", label: "Inalatório / Spray" },
  { value: "other", label: "Outra apresentação" },
];

const MEDICATION_FORM_LABELS: Record<string, string> = {
  oral: "Oral",
  injectable: "Injetável",
  topical: "Tópico",
  other: "Outro",
};

export const getFormLabel = byValue(MEDICATION_FORM_LABELS);

export const STORAGE_CONDITION_OPTIONS: EnumOption[] = [
  { value: "ambient", label: "Temperatura Ambiente (15°C a 30°C)" },
  { value: "refrigerated", label: "Refrigeração / Geladeira (2°C a 8°C)" },
  { value: "protect_light", label: "Proteger da luz solar direta (fotossensível)" },
  { value: "controlled", label: "Armário Fechado / Uso Controlado" },
];

export const getStorageConditionsLabel = byValue({
  ambient: "Ambiente",
  refrigerated: "Refrigerado",
  protect_light: "Proteger da luz",
  controlled: "Uso controlado",
});

export const PRESCRIPTION_TYPE_OPTIONS: EnumOption[] = [
  { value: "", label: "Não informado" },
  { value: "standard", label: "Receita Simples / Medicamento Comum" },
  { value: "special_control", label: "Receita de Controle Especial (Branca 2 vias)" },
  { value: "psychotropic", label: "Notificação de Receita B (Azul - Psicotrópicos)" },
  { value: "narcotic", label: "Notificação de Receita A (Amarela - Entorpecentes)" },
  { value: "otc", label: "MIP - Medicamento Isento de Prescrição" },
];

export const getPrescriptionTypeLabel = byValue({
  standard: "Medicamento comum",
  special_control: "Controle especial",
  psychotropic: "Psicotrópico",
  narcotic: "Entorpecente",
  otc: "Isento de prescrição",
});

export const STOCK_UNIT_OPTIONS: EnumOption[] = [
  { value: "tablet", label: "Comprimidos (comp)" },
  { value: "drops", label: "Gotas (gts)" },
  { value: "ml", label: "Mililitros (ml)" },
  { value: "ampoule", label: "Ampolas (amp)" },
  { value: "sachet", label: "Sachês / Envelopes" },
  { value: "box", label: "Caixas completas (cx)" },
];

export const getStockUnitLabel = byValue({
  tablet: "Comprimidos",
  drops: "Gotas",
  ml: "Mililitros",
  ampoule: "Ampolas",
  sachet: "Sachês",
  box: "Caixas",
});

export const FREQUENCIES: EnumOption[] = [
  { value: "daily", label: "Uso contínuo (Diário)" },
  { value: "every_8h", label: "A cada 8 horas" },
  { value: "every_12h", label: "A cada 12 horas" },
  { value: "alternate_days", label: "Dias alternados" },
  { value: "single_dose", label: "Dose única" },
];

export const getFrequencyLabel = byValue({
  daily: "Diário",
  every_8h: "A cada 8 horas",
  every_12h: "A cada 12 horas",
  alternate_days: "Dias alternados",
  single_dose: "Dose única",
});

export const ADMINISTRATION_ROUTE_LABELS: Record<string, string> = {
  oral: "Oral",
  ophthalmic: "Oftálmica",
  topical: "Tópica",
  inhalation: "Inalatória",
  nasal: "Nasal",
  intravenous: "Intravenosa",
  intramuscular: "Intramuscular",
  subcutaneous: "Subcutânea",
  intradermal: "Intradérmica",
  sublingual: "Sublingual",
  buccal: "Bucal",
  otic: "Otológica",
  rectal: "Retal",
  vaginal: "Vaginal",
  transdermal: "Transdérmica",
};

export const getAdministrationRouteLabel = byValue(ADMINISTRATION_ROUTE_LABELS);

export const PRESCRIPTION_ROUTE_VALUES: string[] = [
  "oral",
  "ophthalmic",
  "topical",
  "inhalation",
  "nasal",
  "intravenous",
  "intramuscular",
  "subcutaneous",
  "intradermal",
  "sublingual",
  "buccal",
  "otic",
  "rectal",
  "vaginal",
  "transdermal",
  "other",
];

export const INTERVAL_HOURS_BY_OPTION: Record<string, number> = {
  daily: 24,
  every_8h: 8,
  every_12h: 12,
  alternate_days: 48,
  single_dose: 24,
};

export const SINGLE_DOSE_OPTION = "single_dose";

