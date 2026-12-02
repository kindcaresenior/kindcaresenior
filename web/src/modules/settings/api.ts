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
  current_password: string;
  password: string;
  password_confirmation: string;
}

export const changeOwnPassword = async (payload: ChangePasswordPayload): Promise<void> => {
  await api.put("/me/password", payload);
};
