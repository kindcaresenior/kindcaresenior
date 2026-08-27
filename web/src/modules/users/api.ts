import api from "../../shared/http";

export interface User {
  id: number;
  name: string;
  email: string;
  facility_id: number | null;
  status: "active" | "inactive";
  roles: string[];
}

export type UserPayload = {
  name: string;
  email: string;
  password?: string;
  role?: string;
  status?: "active" | "inactive";
};

export async function fetchUsers(): Promise<User[]> {
  const { data } = await api.get<{ data: User[] }>("/api/users");
  return data.data;
}

export async function fetchUser(id: number): Promise<User> {
  const { data } = await api.get<{ data: User }>(`/api/users/${id}`);
  return data.data;
}

export async function createUser(payload: UserPayload): Promise<User> {
  const { data } = await api.post<{ data: User }>("/api/users", payload);
  return data.data;
}

export async function updateUser(id: number, payload: Partial<UserPayload>): Promise<User> {
  const { data } = await api.put<{ data: User }>(`/api/users/${id}`, payload);
  return data.data;
}

export async function deleteUser(id: number): Promise<void> {
  await api.delete(`/api/users/${id}`);
}
