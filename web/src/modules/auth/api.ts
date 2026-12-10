import api from "@/shared/http";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  facility_id: number | null;
  status: string;
  roles: string[];
  pending_actions?: string[];
  /** Installation features the screens depend on. */
  features?: { invitations: boolean };
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: AuthUser;
}

/** The password was right, but the account also needs the e-mailed code. */
export interface LoginChallenge {
  challenge: string;
  expires_in: number;
  resend_in?: number;
  resends_remaining?: number;
}

export interface LoginCodeResend {
  resend_in: number;
  resends_remaining: number;
}

export async function login(credentials: LoginCredentials): Promise<LoginResponse | LoginChallenge> {
  const { data } = await api.post<LoginResponse | LoginChallenge>("/login", credentials);
  return data;
}

export async function loginWithCode(challenge: string, code: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/login/code", { challenge, code });
  return data;
}

export async function cancelLoginCode(challenge: string): Promise<void> {
  await api.delete("/login/code", { data: { challenge } });
}

export async function resendLoginCode(challenge: string): Promise<LoginCodeResend> {
  return (await api.post<LoginCodeResend>("/login/code/resend", { challenge })).data;
}

export async function logout(): Promise<void> {
  await api.post("/logout");
}

export async function fetchMe(): Promise<AuthUser> {
  const { data } = await api.get<{ data: AuthUser }>("/me");
  return data.data;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await api.post("/forgot-password", { email });
}

export async function resetPassword(payload: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}): Promise<void> {
  await api.post("/reset-password", payload);
}

/** Creates the first password from an e-mail invitation (TASK-781c). */
export async function acceptInvitation(payload: {
  token: string;
  password: string;
  password_confirmation: string;
}): Promise<void> {
  await api.post("/invitations/accept", payload);
}
