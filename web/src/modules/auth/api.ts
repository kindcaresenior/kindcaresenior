import api from "@/shared/http";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  facility_id: number | null;
  status: string;
  roles: string[];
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

export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/api/login", credentials);
  return data;
}

export async function logout(): Promise<void> {
  await api.post("/api/logout");
}

export async function fetchMe(): Promise<AuthUser> {
  const { data } = await api.get<{ data: AuthUser }>("/api/me");
  return data.data;
}