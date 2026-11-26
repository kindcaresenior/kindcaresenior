// Locale padrão do app (`pt-BR`). Para respeitar o idioma ativo, passe
// `locale` (o `locale` do `useLocale()`) ou, melhor, formate com `d()` do
// vue-i18n direto no componente — AGENTS.md: nunca `Intl` com locale fixo.
import { DEFAULT_LOCALE } from "@/i18n";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Converte o que a API devolve em `Date` local, sem o deslocamento de um dia
 * que `new Date("2026-10-01")` causaria (data pura é lida como UTC). Componentes
 * passam o resultado para o `d()` do `useLocale()` — formatar com `Intl` e
 * locale fixo quebra a troca de idioma (AGENTS.md).
 */
export function parseDate(value: string): Date | null {
  // A API devolve dois formatos: data pura ("2026-10-01", sem fuso) e ISO
  // completo com hora. `new Date("2026-10-01")` é interpretado como UTC e
  // volta um dia no Brasil (UTC-3), então a data pura é montada no fuso local.
  const dateOnly = DATE_ONLY.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Inverso de `parseDate`: formata uma `Date` local como `YYYY-MM-DD`, o formato
 * que `<input type="date">` usa como valor e que a API aceita em `from`/`to`.
 * Monta as partes no fuso local (não usa `toISOString()`, que volta em UTC e
 * pode cair no dia vizinho).
 */
export function toIsoDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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