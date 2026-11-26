import type { BlockType } from "./types";

/** `day_of_week` da API: 0 = domingo … 6 = sábado. */
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Chave de catálogo de cada dia (`staff.schedule.days.<chave>.short|full`). */
export const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** Ordem em que os tipos aparecem em seletores e botões. */
export const BLOCK_TYPES: BlockType[] = ["work", "break", "on_call"];

/** Semanas do ciclo: o índice da API vira Semana A / B. */
export const WEEK_KEYS = ["a", "b"] as const;

export const MAX_CYCLE_WEEKS = 2;

/** Limite de blocos aceito pelo `PUT weekly-schedule`. */
export const MAX_BLOCKS = 100;

/** Faixa criada por "ativar dia" quando o dia ainda não tem nenhuma. */
export const DEFAULT_DAY_BLOCK = { start: "07:00", end: "15:00" } as const;
