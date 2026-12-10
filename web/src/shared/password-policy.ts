// Mirrors the API's length limits. The list of common passwords stays on the API.
export function passwordPolicyError(password: string): string | undefined {
  const length = Array.from(password).length;
  if (length < 8) return "common.passwordPolicy.tooShort";
  if (length > 64) return "common.passwordPolicy.tooLong";
  if (new TextEncoder().encode(password).length > 72) return "common.passwordPolicy.tooManyBytes";
}
