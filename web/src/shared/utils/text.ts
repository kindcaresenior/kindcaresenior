/** Texto para comparação em buscas: sem acentos, sem diferenciar maiúsculas e sem espaços nas pontas. */
export function normalizeSearch(value: string | null | undefined): string {
  return (value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}
