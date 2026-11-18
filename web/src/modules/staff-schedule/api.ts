import api from "@/shared/http";
import type {
  CopySchedulePayload,
  SaveSchedulePayload,
  ScheduleCycleDto,
  ScheduleResponse,
  ShiftBlockDto,
  StaffMember,
} from "./types";

interface ScheduleEnvelope {
  data: ShiftBlockDto[];
  meta: { cycle: ScheduleCycleDto };
}

function toResponse(envelope: ScheduleEnvelope): ScheduleResponse {
  return { blocks: envelope.data, cycle: envelope.meta.cycle };
}

/**
 * Profissionais que podem ter escala: usuários ativos da instituição (menos
 * familiares). Disponível para `admin` e `nurse`, ao contrário de `GET /users`.
 */
export async function fetchStaffMembers(): Promise<StaffMember[]> {
  const { data } = await api.get<{ data: StaffMember[] }>("/staff/members");
  return data.data;
}

/** Todos os blocos do funcionário (ativos e pausados) — o `PUT` apaga o que faltar no payload. */
export async function fetchStaffShifts(userId: number): Promise<ShiftBlockDto[]> {
  const { data } = await api.get<{ data: ShiftBlockDto[] }>("/staff-shifts", {
    params: { user_id: userId },
  });
  return data.data;
}

export async function fetchScheduleCycle(userId: number): Promise<ScheduleCycleDto> {
  const { data } = await api.get<{ data: ScheduleCycleDto }>(`/users/${userId}/schedule-cycle`);
  return data.data;
}

/** Salva a grade inteira (e, opcionalmente, o ciclo) numa única transação. */
export async function saveWeeklySchedule(
  userId: number,
  payload: SaveSchedulePayload,
): Promise<ScheduleResponse> {
  const { data } = await api.put<ScheduleEnvelope>(`/users/${userId}/weekly-schedule`, payload);
  return toResponse(data);
}

/** Replica a escala de um funcionário em outro. Devolve a grade resultante do DESTINO. */
export async function copySchedule(payload: CopySchedulePayload): Promise<ScheduleResponse> {
  const { data } = await api.post<ScheduleEnvelope>("/staff/copy-schedule", payload);
  return toResponse(data);
}
