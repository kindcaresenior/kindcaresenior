import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "@/i18n";
import { TERMS_REVISION } from "../constants";
import { termsContentHash } from "../hash";

// The revision and the SHA-256 hashes recorded by the API
// (config/legal.php) and the text the frontend displays must be the same, or
// a person would accept a revision different from the one they read — and the
// accept endpoint would refuse every acceptance (TASK-781b).
const repoRoot = resolve(__dirname, "../../../../..");
const configPath = "api/config/legal.php";

function apiTermsConfig(): { revision: string; hashes: Record<string, string> } {
  return parseTermsConfig(readFileSync(resolve(repoRoot, configPath), "utf-8"));
}

function parseTermsConfig(file: string): { revision: string; hashes: Record<string, string> } {
  const revision = file.match(/'revision'\s*=>\s*'([\d-]+)'/);
  if (!revision) throw new Error("Missing Terms revision in api/config/legal.php");
  const hashes: Record<string, string> = {};
  for (const [, locale, hash] of file.matchAll(/'([A-Za-z]{2,3}(?:-[A-Za-z0-9]+)?)'\s*=>\s*'([a-f0-9]{64})'/g)) {
    hashes[locale] = hash;
  }
  return { revision: revision[1], hashes };
}

describe("Terms parity between the API config and the frontend", () => {
  it("shows the same Terms revision the API records acceptances for", () => {
    expect(TERMS_REVISION).toBe(apiTermsConfig().revision);
  });

  const baseConfig = process.env.TERMS_BASE_CONFIG;
  if (baseConfig) it("requires a new revision when the Terms text changes", () => {
    const previous = parseTermsConfig(readFileSync(baseConfig, "utf-8"));
    const current = apiTermsConfig();
    const textChanged = SUPPORTED_LOCALES.some(({ code }) => previous.hashes[code] !== current.hashes[code]);
    if (textChanged) expect(current.revision > previous.revision).toBe(true);
  });

  it.each(SUPPORTED_LOCALES.map((option) => option.code))(
    "publishes the hash of the Terms text shown in %s",
    async (locale) => {
      // Changing the text without updating config/legal.php (same PR) fails
      // here — and with it, every acceptance would be refused.
      expect(await termsContentHash(locale)).toBe(apiTermsConfig().hashes[locale]);
    },
  );
});
