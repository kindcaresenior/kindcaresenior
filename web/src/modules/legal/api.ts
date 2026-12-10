import api from "@/shared/http";

/** State of the Terms text that ships with this version (TASK-781b). */
export interface PublishedTerms {
  /** Revision date of the published text, "YYYY-MM-DD". */
  revision: string;
  /** True once the text is published as final; false while it is a draft. */
  final: boolean;
}

/** What the acceptance records: the exact text the person read. */
export interface TermsAcceptancePayload {
  revision: string;
  locale: string;
  content_hash: string;
}

/**
 * Reads the revision and state of the published Terms. Public endpoint: no
 * session, no account data — visitors and the first-access screen read the
 * same revision the acceptance records.
 */
export async function fetchPublishedTerms(): Promise<PublishedTerms> {
  const { data } = await api.get<PublishedTerms>("/legal/terms");
  return data;
}

/** Records the acceptance of the Terms text the person read. */
export async function acceptTerms(payload: TermsAcceptancePayload): Promise<void> {
  await api.post("/terms/accept", payload);
}
