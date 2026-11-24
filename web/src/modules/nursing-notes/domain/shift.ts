export type NoteShift = "morning" | "afternoon" | "night";

/**
 * Turno sugerido pela hora local: manhã 06:00-11:59, tarde 12:00-17:59,
 * noite 18:00-05:59.
 */
export function suggestShift(date: Date = new Date()): NoteShift {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "night";
}
