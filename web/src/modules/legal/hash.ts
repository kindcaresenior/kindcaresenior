import type { Locale } from "@/i18n";
import { en, ptBR } from "./messages";

// SHA-256 of the Terms text, one per language. The API records the hash of
// the text the person actually read and refuses an acceptance whose text is
// not the published one (TASK-781b).
//
// Canonical form: the `legal.terms` subtree of the catalog with every object
// key sorted and arrays kept in order — stable across machines and refactors,
// so `config/legal.php` can carry the same hashes (enforced by the Vitest
// parity test).

const catalogs: Record<Locale, typeof ptBR> = { "pt-BR": ptBR, en };

function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonical).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonical(entry)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** SHA-256 (hex) of the Terms text of the given language. */
export async function termsContentHash(locale: Locale): Promise<string> {
  const text = canonical(catalogs[locale].legal.terms);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
