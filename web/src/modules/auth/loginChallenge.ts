import type { LoginChallenge, LoginCodeResend } from "./api";

// O login por código que esta aba abriu, para sobreviver ao recarregar da
// página. Guarda só o identificador e o prazo, nunca a senha nem o código.
const KEY = "login-challenge";

export interface StoredLoginChallenge {
  challenge: string;
  /** Epoch em milissegundos. */
  expiresAt: number;
  resendAt?: number;
  resendsRemaining?: number;
}

export function saveLoginChallenge({ challenge, expires_in, resend_in, resends_remaining }: LoginChallenge): StoredLoginChallenge {
  return updateLoginResend({ challenge, expiresAt: Date.now() + expires_in * 1000 }, {
    resend_in: resend_in ?? 0,
    resends_remaining: resends_remaining ?? 3,
  });
}

export function updateLoginResend(challenge: StoredLoginChallenge, resend: LoginCodeResend): StoredLoginChallenge {
  const stored = {
    ...challenge,
    resendAt: Date.now() + resend.resend_in * 1000,
    resendsRemaining: resend.resends_remaining,
  };
  sessionStorage.setItem(KEY, JSON.stringify(stored));
  return stored;
}

export function readLoginChallenge(): StoredLoginChallenge | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as StoredLoginChallenge | null;
    if (typeof stored?.challenge === "string" && stored.expiresAt > Date.now()) return stored;
  } catch {
    // conteúdo inválido: descarta abaixo
  }
  clearLoginChallenge();
  return null;
}

export function clearLoginChallenge(): void {
  sessionStorage.removeItem(KEY);
}
