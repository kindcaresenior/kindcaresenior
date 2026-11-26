/** Validate a quantity expressed in the medication's stock unit. */
export function isValidDoseQuantity(value: string | number): boolean {
  if (value === "") return true;
  const text = String(value);
  const quantity = Number(value);
  return /^\d+(?:\.\d{1,2})?$/.test(text) && quantity >= 0.01 && quantity <= 99999999.99;
}
