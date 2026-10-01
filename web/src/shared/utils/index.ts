// Locale padrão do app (`pt-BR`). Para respeitar o idioma ativo, passe
// `locale` (o `locale` do `useLocale()`) ou, melhor, formate com `d()` do
// vue-i18n direto no componente — AGENTS.md: nunca `Intl` com locale fixo.
import { DEFAULT_LOCALE } from "@/i18n";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDate(value: string): Date | null {
  // A API devolve dois formatos: data pura ("2026-10-01", sem fuso) e ISO
  // completo com hora. `new Date("2026-10-01")` é interpretado como UTC e
  // volta um dia no Brasil (UTC-3), então a data pura é montada no fuso local.
  const dateOnly = DATE_ONLY.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  value: string | null | undefined,
  locale: string = DEFAULT_LOCALE,
): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale).format(date);
}