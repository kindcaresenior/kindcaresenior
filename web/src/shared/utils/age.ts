/**
 * Idade em anos completos a partir de `birth_date` da API (`1939-03-02T00:00:00+00:00`
 * ou `1939-03-02`). Usa só a parte `YYYY-MM-DD` e compara ano, mês e dia com a data
 * local: `new Date(birth_date)` em UTC-3 vira o dia anterior às 21h e erra a idade
 * no dia do aniversário. Quem nasceu em 29/02 completa anos em 01/03 nos anos não bissextos.
 */
export function ageFromBirthDate(birthDate: string | null | undefined, today: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate ?? "");
  if (!match) return null;

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return Math.max(0, age);
}
