export type WingType = "wing" | "care_station";
export type WingStatus = "active" | "inactive";

export interface Wing {
  id: number;
  name: string;
  description?: string | null;
  floor?: string | null;
  type: WingType;
  status: WingStatus;
}

export interface WingPayload {
  name: string;
  description?: string | null;
  floor?: string | null;
  type?: WingType;
  status?: WingStatus;
  facility_id?: number;
}
