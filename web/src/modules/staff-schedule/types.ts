// Tipos do módulo de escala de funcionários (TASK-703). Os valores de enum
// (`block_type`) e os campos espelham a API (TASK-701/704): em inglês, nunca
// traduzidos — só os RÓTULOS vão para o catálogo.

export type BlockType = "work" | "break" | "on_call";

/** Duração do ciclo da escala: 1 semana (5x2, 6x1) ou 2 semanas (12x36). */
export type CycleWeeks = 1 | 2;

/** Bloco como a API devolve (`StaffShiftResource`). Horas em `HH:MM`. */
export interface ShiftBlockDto {
  id: number;
  user_id: number;
  week_index: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  block_type: BlockType;
  is_active: boolean;
  notes: string | null;
}

/** Ciclo do funcionário (`GET users/{user}/schedule-cycle` / `meta.cycle`). */
export interface ScheduleCycleDto {
  user_id: number;
  cycle_weeks: number;
  anchor_date: string | null;
  current_week_index: number;
}

/** Bloco em edição na tela. `key` é estável durante a edição (o `id` só existe depois de salvo). */
export interface EditableBlock {
  key: string;
  id: number | null;
  week_index: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  block_type: BlockType;
  is_active: boolean;
  notes: string;
}

export interface SyncBlockPayload {
  id?: number;
  week_index: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  block_type: BlockType;
  is_active: boolean;
  notes: string | null;
}

export interface SaveSchedulePayload {
  cycle_weeks?: CycleWeeks;
  anchor_date?: string;
  blocks: SyncBlockPayload[];
}

export interface CopySchedulePayload {
  source_user_id: number;
  target_user_id: number;
  day_of_week?: number;
  anchor_date?: string;
}

export interface ScheduleResponse {
  blocks: ShiftBlockDto[];
  cycle: ScheduleCycleDto;
}

/** Destino de "Copiar dia": um dia de uma semana do ciclo. */
export interface DayTarget {
  week: number;
  day: number;
}

export interface DayMinutes {
  worked: number;
  breaks: number;
}

export interface WeekTotals extends DayMinutes {
  /** Dias da semana sem nenhuma faixa ativa (folga). */
  daysOff: number;
  byDay: Record<number, DayMinutes>;
}

export type BlockErrorCode =
  | "invalidTime"
  | "sameTime"
  | "overlap"
  | "weekOutsideCycle";

/** Profissional que pode ter escala (`GET staff/members`): um USUÁRIO, com dados de RH quando existem. */
export interface StaffMember {
  id: number;
  name: string;
  photo_url: string | null;
  roles: string[];
  employee: { id: number; position: string | null; registry: string | null } | null;
}

/** Profissional que pode receber a escala copiada. */
export interface CopyTarget {
  id: number;
  name: string;
  /** Rótulo do papel, já traduzido. */
  role: string;
}
