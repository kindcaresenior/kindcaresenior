import api from "@/shared/http";

export type UserRole = "admin" | "head_nurse" | "nurse" | "caregiver" | "doctor" | "nutritionist" | "kitchen" | "familiar";
export type UserStatus = "active" | "inactive";

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  photo_url?: string | null;
  facility_id: number | null;
  status: UserStatus;
  roles: string[];
}

export type UserPayload = {
  name: string;
  email: string;
  phone?: string | null;
  photo_url?: string | null;
  password?: string;
  password_confirmation?: string;
  role: UserRole;
  status?: UserStatus;
  facility_id?: number;
};

export async function fetchUsers(facilityId?: number | null): Promise<User[]> {
  const params = facilityId ? { facility_id: facilityId } : undefined;
  const { data } = await api.get<{ data: User[] }>("/users", { params });
  return data.data;
}

export async function fetchUser(id: number): Promise<User> {
  const { data } = await api.get<{ data: User }>(`/users/${id}`);
  return data.data;
}

export async function createUser(payload: UserPayload): Promise<User> {
  const { data } = await api.post<{ data: User }>("/users", payload);
  return data.data;
}

export async function updateUser(id: number, payload: Partial<UserPayload>): Promise<User> {
  const { data } = await api.put<{ data: User }>(`/users/${id}`, payload);
  return data.data;
}

export async function deleteUser(id: number): Promise<void> {
  await api.delete(`/users/${id}`);
}

export async function updateUserPhoto(id: number, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("photo", file);
  const { data } = await api.post<{ photo_url: string }>(`/users/${id}/photo`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.photo_url;
}

export async function deleteUserPhoto(id: number): Promise<void> {
  await api.delete(`/users/${id}/photo`);
}
