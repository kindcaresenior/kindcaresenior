import { i18n, withClock } from "@/i18n";

/**
 * `dose_too_early` (422) carries the exact opening time; show it in the user's
 * locale instead of the generic message.
 */
export function doseTooEarlyMessage(e: unknown): string | null {
  const data = (e as { response?: { data?: Record<string, unknown> } }).response?.data;
  if (data?.code !== "dose_too_early" || typeof data.administrable_at !== "string") return null;
  const opensAt = new Date(data.administrable_at);
  if (Number.isNaN(opensAt.getTime())) return null;
  return i18n.global.t("errors.api.doseTooEarlyAt", {
    time: i18n.global.d(opensAt, withClock(i18n.global.locale.value, { hour: "2-digit", minute: "2-digit" })),
    minutes: Number(data.early_minutes ?? 0),
  });
}

