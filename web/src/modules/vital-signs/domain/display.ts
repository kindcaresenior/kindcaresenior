import {
  VITAL_SIGN_DISPLAY_ORDER,
  type VitalSignDisplayKey,
  type VitalSignsValues,
} from "./fields";

export interface VitalSignDisplayItem {
  key: VitalSignDisplayKey;
  value: string;
  /** Texto cru de um registro legado: já pode trazer a unidade, então ela não é acrescentada. */
  raw?: boolean;
}

/**
 * Valores estruturados -> itens de exibição, na ordem do domínio e só os
 * presentes. `format` é o `n()` do componente: o domínio não formata número.
 */
export function valuesToDisplayItems(
  values: Partial<VitalSignsValues>,
  format: (value: number) => string,
): VitalSignDisplayItem[] {
  const items: VitalSignDisplayItem[] = [];
  for (const key of VITAL_SIGN_DISPLAY_ORDER) {
    if (key === "blood_pressure") {
      const { systolic_pressure: s, diastolic_pressure: d } = values;
      if (s != null && d != null) items.push({ key, value: `${format(s)}/${format(d)}` });
      continue;
    }
    const value = values[key];
    if (value != null) items.push({ key, value: format(value) });
  }
  return items;
}
