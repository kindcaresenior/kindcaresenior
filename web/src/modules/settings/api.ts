import api from "@/shared/http";

export interface SystemSettings {
  medication_early_minutes: number;
  medication_late_minutes: number;
  default_timezone: string;
}

export const getSettings = async (): Promise<SystemSettings> =>
  (await api.get<{ data: SystemSettings }>("/settings")).data.data;

export const updateSettings = async (values: SystemSettings): Promise<SystemSettings> =>
  (await api.put<{ data: SystemSettings }>("/settings", values)).data.data;

export interface ChangePasswordPayload {
  current_password?: string;
  password: string;
  password_confirmation: string;
}

export const changeOwnPassword = async (payload: ChangePasswordPayload): Promise<void> => {
  await api.put("/me/password", payload);
};

export interface Session {
  id: number;
  user_agent: string | null;
  is_current: boolean;
  created_at: string;
  last_used_at: string;
}

export const listSessions = async (): Promise<Session[]> =>
  (await api.get<{ data: Session[] }>("/me/sessions")).data.data;

export const endSession = async (id: number): Promise<void> => {
  await api.delete(`/me/sessions/${id}`);
};

export const endOtherSessions = async (): Promise<void> => {
  await api.delete("/me/sessions");
};
