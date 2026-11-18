import { useLocale } from "@/i18n";
import { durationMinutes, durationParts, parseLocalDateTime } from "./domain";
import type { Period } from "./types";

/** Formatação no idioma ativo, sem mudar os números do horário local da ILPI. */
export function useEmergencyFormat() {
  const { t, d } = useLocale();

  function dateTime(value: string): string {
    const date = parseLocalDateTime(value);
    if (!date) return value;
    return d(date, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  function dayLabel(value: string): string {
    const date = parseLocalDateTime(value);
    if (!date) return value;
    return d(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  const period = (value: Period) =>
    t("emergency.period", { start: dateTime(value.starts_at), end: dateTime(value.ends_at) });

  function duration(value: Period): string {
    const minutes = durationMinutes(value);
    if (minutes === null || minutes <= 0) return "—";

    const parts = durationParts(minutes);
    return [
      parts.days ? t("emergency.duration.days", { count: parts.days }, parts.days) : "",
      parts.hours ? t("emergency.duration.hours", { count: parts.hours }) : "",
      parts.minutes ? t("emergency.duration.minutes", { count: parts.minutes }) : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  return { dateTime, dayLabel, period, duration };
}
