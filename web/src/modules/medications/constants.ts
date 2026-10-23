import type { StockLevel, Shift } from "./domain/stock";

/**
 * Opções de <select>: `value` é o que vai para a API e `labelKey` é a chave do
 * catálogo (`modules/medications/messages.ts`). O componente traduz com `t()` —
 * `constants.ts` não pode chamar `t()`, então guarda a chave, nunca o texto
 * (mesmo padrão de `ResidentStatus.labelKey`, TASK-603).
 */
export interface EnumOption {
  value: string;
  labelKey: string;
}

function keyByValue(keys: Record<string, string>) {
  return (value?: string | null): string =>
    value ? keys[value] ?? value : "";
}

/**
 * Rótulos de apresentação do formulário de medicamento. Repare que cinco opções
 * gravam o MESMO `value` (`oral`): o `medication_form` da API só distingue
 * oral/injetável/tópico/outro, então "Comprimido" e "Cápsula" viram `oral`.
 * Cada opção precisa de `labelKey` própria mesmo com `value` repetido.
 */
export const MEDICATION_FORM_OPTIONS: EnumOption[] = [
  { value: "oral", labelKey: "medications.medicationShape.tablet" },
  { value: "oral", labelKey: "medications.medicationShape.capsule" },
  { value: "oral", labelKey: "medications.medicationShape.oral_drops" },
  { value: "injectable", labelKey: "medications.medicationShape.injectable" },
  { value: "topical", labelKey: "medications.medicationShape.topical" },
  { value: "oral", labelKey: "medications.medicationShape.syrup" },
  { value: "oral", labelKey: "medications.medicationShape.inhaler" },
  { value: "other", labelKey: "medications.medicationShape.other" },
];

/** `MedicationForm::values()` — chave é o valor em inglês da API. */
const MEDICATION_FORM_LABEL_KEYS: Record<string, string> = {
  oral: "medications.medicationForm.oral",
  injectable: "medications.medicationForm.injectable",
  topical: "medications.medicationForm.topical",
  other: "medications.medicationForm.other",
};

export const getFormLabelKey = keyByValue(MEDICATION_FORM_LABEL_KEYS);

export const STORAGE_CONDITION_OPTIONS: EnumOption[] = [
  { value: "ambient", labelKey: "medications.storage.ambient" },
  { value: "refrigerated", labelKey: "medications.storage.refrigerated" },
  { value: "protect_light", labelKey: "medications.storage.protect_light" },
  { value: "controlled", labelKey: "medications.storage.controlled" },
];

export const getStorageConditionsLabelKey = keyByValue({
  ambient: "medications.storage.ambientShort",
  refrigerated: "medications.storage.refrigeratedShort",
  protect_light: "medications.storage.protect_lightShort",
  controlled: "medications.storage.controlledShort",
});

export const PRESCRIPTION_TYPE_OPTIONS: EnumOption[] = [
  { value: "", labelKey: "medications.prescriptionType.not_informed" },
  { value: "standard", labelKey: "medications.prescriptionType.standard" },
  {
    value: "special_control",
    labelKey: "medications.prescriptionType.special_control",
  },
  { value: "psychotropic", labelKey: "medications.prescriptionType.psychotropic" },
  { value: "narcotic", labelKey: "medications.prescriptionType.narcotic" },
  { value: "otc", labelKey: "medications.prescriptionType.otc" },
];

export const getPrescriptionTypeLabelKey = keyByValue({
  standard: "medications.prescriptionType.standardShort",
  special_control: "medications.prescriptionType.special_controlShort",
  psychotropic: "medications.prescriptionType.psychotropicShort",
  narcotic: "medications.prescriptionType.narcoticShort",
  otc: "medications.prescriptionType.otcShort",
});

export const STOCK_UNIT_OPTIONS: EnumOption[] = [
  { value: "tablet", labelKey: "medications.stockUnit.tablet" },
  { value: "capsule", labelKey: "medications.stockUnit.capsule" },
  { value: "drops", labelKey: "medications.stockUnit.drops" },
  { value: "ml", labelKey: "medications.stockUnit.ml" },
  { value: "ampoule", labelKey: "medications.stockUnit.ampoule" },
  { value: "sachet", labelKey: "medications.stockUnit.sachet" },
  { value: "tube", labelKey: "medications.stockUnit.tube" },
  { value: "bottle", labelKey: "medications.stockUnit.bottle" },
  { value: "puff", labelKey: "medications.stockUnit.puff" },
  { value: "patch", labelKey: "medications.stockUnit.patch" },
  { value: "suppository", labelKey: "medications.stockUnit.suppository" },
  { value: "iu", labelKey: "medications.stockUnit.iu" },
  { value: "ftu", labelKey: "medications.stockUnit.ftu" },
  { value: "box", labelKey: "medications.stockUnit.box" },
];

export const getStockUnitLabelKey = keyByValue({
  tablet: "medications.stockUnit.tabletLabel",
  capsule: "medications.stockUnit.capsuleLabel",
  drops: "medications.stockUnit.dropsLabel",
  ml: "medications.stockUnit.mlLabel",
  ampoule: "medications.stockUnit.ampouleLabel",
  sachet: "medications.stockUnit.sachetLabel",
  tube: "medications.stockUnit.tubeLabel",
  bottle: "medications.stockUnit.bottleLabel",
  puff: "medications.stockUnit.puffLabel",
  patch: "medications.stockUnit.patchLabel",
  suppository: "medications.stockUnit.suppositoryLabel",
  iu: "medications.stockUnit.iuLabel",
  ftu: "medications.stockUnit.ftuLabel",
  box: "medications.stockUnit.boxLabel",
});

export const FREQUENCIES: EnumOption[] = [
  { value: "daily", labelKey: "medications.frequency.daily" },
  { value: "every_8h", labelKey: "medications.frequency.every_8h" },
  { value: "every_12h", labelKey: "medications.frequency.every_12h" },
  { value: "alternate_days", labelKey: "medications.frequency.alternate_days" },
  { value: "single_dose", labelKey: "medications.frequency.single_dose" },
];

export const getFrequencyLabelKey = keyByValue(
  Object.fromEntries(FREQUENCIES.map((f) => [f.value, f.labelKey])),
);

/** `PrescriptionRoute::values()` — chave é o valor em inglês da API. */
export const ADMINISTRATION_ROUTE_LABEL_KEYS: Record<string, string> = {
  oral: "medications.route.oral",
  ophthalmic: "medications.route.ophthalmic",
  topical: "medications.route.topical",
  inhalation: "medications.route.inhalation",
  nasal: "medications.route.nasal",
  intravenous: "medications.route.intravenous",
  intramuscular: "medications.route.intramuscular",
  subcutaneous: "medications.route.subcutaneous",
  intradermal: "medications.route.intradermal",
  sublingual: "medications.route.sublingual",
  buccal: "medications.route.buccal",
  otic: "medications.route.otic",
  rectal: "medications.route.rectal",
  vaginal: "medications.route.vaginal",
  transdermal: "medications.route.transdermal",
  other: "medications.route.other",
};

export const getAdministrationRouteLabelKey = keyByValue(
  ADMINISTRATION_ROUTE_LABEL_KEYS,
);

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

/** Filtro de nível de estoque: chave é o valor de `StockLevel`. */
export const STOCK_LEVEL_LABEL_KEYS: Record<StockLevel, string> = {
  regular: "medications.pharmacy.levelRegular",
  low: "medications.pharmacy.levelLow",
  out: "medications.pharmacy.levelOut",
};

/** Turno -> chave de rótulo, para os cards de turno e o pico do turno. */
export const SHIFT_LABEL_KEYS: Record<Shift, string> = {
  manha: "medications.shift.manha",
  tarde: "medications.shift.tarde",
  noite: "medications.shift.noite",
};

export const SHIFT_PEAK_LABEL_KEYS: Record<Shift, string> = {
  manha: "medications.shift.peakmanha",
  tarde: "medications.shift.peakTarde",
  noite: "medications.shift.peakNoite",
};