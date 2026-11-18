// Regras puras da escala (sem Vue, sem i18n, sem HTTP): horas, sobreposição,
// validação e edição da grade. Espelha `App\Support\StaffShiftOverlap` do
// backend — o servidor continua sendo a autoridade; aqui só se antecipa o
// erro para a pessoa corrigir antes de salvar.
import { toIsoDateInput } from "@/shared/utils";
import { DAYS, DEFAULT_DAY_BLOCK } from "./constants";
import type {
  BlockErrorCode,
  BlockType,
  CycleWeeks,
  DayMinutes,
  DayTarget,
  EditableBlock,
  ShiftBlockDto,
  SyncBlockPayload,
  WeekTotals,
} from "./types";

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = 10080;

// ---------------------------------------------------------------------------
// Horários
// ---------------------------------------------------------------------------

const STRICT_TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** `H:MM`/`HH:MM` → minutos desde 00:00, ou `null` se não for um horário válido. */
export function parseTime(value: string): number | null {
  const match = STRICT_TIME.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutos → `HH:MM`. Aceita mais de 24h (totais): 2475 → "41:15". */
export function formatClock(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = String(Math.floor(safe / 60)).padStart(2, "0");
  const mins = String(safe % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

/**
 * Normaliza o que a pessoa digitou: "7" → "07:00", "730" → "07:30",
 * "1930" → "19:30", "7:5" fica como está (inválido). Se não der para
 * interpretar devolve o texto aparado, e a validação aponta o erro.
 */
export function normalizeTimeInput(raw: string): string {
  const text = raw.trim();
  if (parseTime(text) !== null) return formatClock(parseTime(text) as number);

  // Com `:` e inválido ("12:3", "7:5") o que a pessoa quis dizer é ambíguo.
  if (text.includes(":")) return text;

  const digits = text.replace(/\D/g, "");
  if (digits !== text || digits.length === 0 || digits.length > 4) return text;

  const padded = digits.length <= 2 ? `${digits}00` : digits;
  const hours = padded.slice(0, padded.length - 2);
  const candidate = `${hours}:${padded.slice(-2)}`;

  const minutes = parseTime(candidate);
  return minutes === null ? text : formatClock(minutes);
}

/** `[início, fim)` em minutos; a faixa que vira a meia-noite termina no dia seguinte (fim > 1440). */
export function blockInterval(block: Pick<EditableBlock, "start_time" | "end_time">): [number, number] | null {
  const start = parseTime(block.start_time);
  const end = parseTime(block.end_time);
  if (start === null || end === null || start === end) return null;
  return [start, end > start ? end : end + MINUTES_PER_DAY];
}

export function isOvernight(block: Pick<EditableBlock, "start_time" | "end_time">): boolean {
  const start = parseTime(block.start_time);
  const end = parseTime(block.end_time);
  return start !== null && end !== null && end < start;
}

// ---------------------------------------------------------------------------
// Horas trabalhadas
// ---------------------------------------------------------------------------

type Interval = [number, number];

function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged: Interval[] = [];

  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }

  return merged;
}

const length = (intervals: Interval[]) => intervals.reduce((sum, [s, e]) => sum + (e - s), 0);

function intersectionLength(a: Interval[], b: Interval[]): number {
  let total = 0;
  for (const [aStart, aEnd] of a) {
    for (const [bStart, bEnd] of b) {
      total += Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
    }
  }
  return total;
}

/**
 * Horas de cada dia do ciclo (a faixa que cruza a meia-noite conta no dia em
 * que começa, como no backend). Chave: `"<semana>-<dia>"`.
 *
 * - trabalhadas = tempo de `work` do dia MENOS a parte que coincide com QUALQUER
 *   `break` da linha do tempo — inclusive uma pausa do dia seguinte que cai na
 *   madrugada do turno noturno (trabalho seg 22h–06h com pausa ter 01h–02h dá
 *   7h, todas na segunda). Pausa encaixada num turno desconta; pausa entre dois
 *   turnos não tem o que descontar. Cobre os dois jeitos de montar o dia: um
 *   turno 07–19 com pausas dentro, ou vários turnos separados pelas pausas;
 * - pausas = tempo de `break` das faixas que começam naquele dia;
 * - `on_call` e faixas pausadas/inválidas não entram.
 *
 * A linha do tempo é circular sobre o ciclo (a última noite do ciclo invade a
 * primeira manhã do seguinte), como na regra de sobreposição.
 */
export function cycleDayMinutes(blocks: EditableBlock[], cycleWeeks: number): Record<string, DayMinutes> {
  const period = Math.max(1, cycleWeeks) * MINUTES_PER_WEEK;
  const active = blocks.filter((b) => b.is_active);

  const intervalsOf = (list: EditableBlock[]): Interval[] =>
    list.map(cycleInterval).filter((i): i is Interval => i !== null);

  // Todas as pausas do ciclo, também deslocadas de um ciclo para os dois lados.
  const allBreaks = mergeIntervals(
    intervalsOf(active.filter((b) => b.block_type === "break")).flatMap(([start, end]): Interval[] => [
      [start, end],
      [start + period, end + period],
      [start - period, end - period],
    ]),
  );

  const result: Record<string, DayMinutes> = {};

  for (let week = 0; week < cycleWeeks; week++) {
    for (const day of DAYS) {
      const dayBlocks = blocksOf(active, week, day);
      const work = mergeIntervals(intervalsOf(dayBlocks.filter((b) => b.block_type === "work")));
      const ownBreaks = mergeIntervals(intervalsOf(dayBlocks.filter((b) => b.block_type === "break")));

      result[`${week}-${day}`] = {
        worked: length(work) - intersectionLength(work, allBreaks),
        breaks: length(ownBreaks),
      };
    }
  }

  return result;
}

export function isDayActive(blocks: EditableBlock[]): boolean {
  return blocks.some((b) => b.is_active);
}

export function blocksOf(blocks: EditableBlock[], week: number, day: number): EditableBlock[] {
  return blocks.filter((b) => b.week_index === week && b.day_of_week === day);
}

function buildWeekTotals(
  blocks: EditableBlock[],
  week: number,
  perDay: Record<string, DayMinutes>,
): WeekTotals {
  const byDay: Record<number, DayMinutes> = {};
  let worked = 0;
  let breaks = 0;
  let daysOff = 0;

  for (const day of DAYS) {
    const minutes = perDay[`${week}-${day}`] ?? { worked: 0, breaks: 0 };
    byDay[day] = minutes;
    worked += minutes.worked;
    breaks += minutes.breaks;
    if (!isDayActive(blocksOf(blocks, week, day))) daysOff += 1;
  }

  return { worked, breaks, daysOff, byDay };
}

/** Totais de uma semana do ciclo. */
export function weekTotals(blocks: EditableBlock[], week: number, cycleWeeks = 1): WeekTotals {
  return buildWeekTotals(blocks, week, cycleDayMinutes(blocks, Math.max(cycleWeeks, week + 1)));
}

export interface CycleTotals {
  weeks: WeekTotals[];
  /** Média semanal de horas trabalhadas no ciclo. */
  averageWorked: number;
}

export function cycleTotals(blocks: EditableBlock[], cycleWeeks: number): CycleTotals {
  const perDay = cycleDayMinutes(blocks, cycleWeeks);
  const weeks = Array.from({ length: cycleWeeks }, (_, week) => buildWeekTotals(blocks, week, perDay));
  const averageWorked = weeks.reduce((sum, w) => sum + w.worked, 0) / Math.max(1, cycleWeeks);
  return { weeks, averageWorked: Math.round(averageWorked) };
}

// ---------------------------------------------------------------------------
// Sobreposição (mesma regra do backend, num ciclo circular)
// ---------------------------------------------------------------------------

function cycleInterval(block: EditableBlock): Interval | null {
  const interval = blockInterval(block);
  if (!interval) return null;
  const offset = (block.week_index * 7 + block.day_of_week) * MINUTES_PER_DAY;
  return [offset + interval[0], offset + interval[1]];
}

/**
 * Duas faixas se sobrepõem? Pausadas nunca; `break` só conflita com `break`;
 * `work` e `on_call` conflitam entre si. A linha do tempo é circular sobre o
 * ciclo inteiro: a última noite do ciclo invade a primeira manhã do seguinte,
 * e o mesmo horário no mesmo dia de semanas diferentes NÃO conflita (é a 12x36).
 */
export function blocksOverlap(a: EditableBlock, b: EditableBlock, cycleWeeks: number): boolean {
  if (!a.is_active || !b.is_active) return false;
  if ((a.block_type === "break") !== (b.block_type === "break")) return false;

  const first = cycleInterval(a);
  const second = cycleInterval(b);
  if (!first || !second) return false;

  const period = Math.max(1, cycleWeeks) * MINUTES_PER_WEEK;
  return [0, period, -period].some(
    (shift) => first[0] < second[1] + shift && second[0] + shift < first[1],
  );
}

/** Chaves das faixas que se sobrepõem a alguma outra. */
export function findOverlappingKeys(blocks: EditableBlock[], cycleWeeks: number): Set<string> {
  const keys = new Set<string>();

  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      if (blocksOverlap(blocks[i], blocks[j], cycleWeeks)) {
        keys.add(blocks[i].key);
        keys.add(blocks[j].key);
      }
    }
  }

  return keys;
}

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

/** Erros por chave de faixa. Códigos viram texto em `staff.schedule.errors.<código>`. */
export function validateBlocks(
  blocks: EditableBlock[],
  cycleWeeks: number,
): Record<string, BlockErrorCode[]> {
  const errors: Record<string, BlockErrorCode[]> = {};
  const add = (key: string, code: BlockErrorCode) => {
    (errors[key] ??= []).push(code);
  };

  for (const block of blocks) {
    const start = parseTime(block.start_time);
    const end = parseTime(block.end_time);

    if (start === null) add(block.key, "invalidTime");
    if (end === null && start !== null) add(block.key, "invalidTime");
    if (start !== null && end !== null && start === end) add(block.key, "sameTime");
    if (block.week_index >= cycleWeeks) add(block.key, "weekOutsideCycle");
  }

  for (const key of findOverlappingKeys(blocks, cycleWeeks)) add(key, "overlap");

  return errors;
}

// ---------------------------------------------------------------------------
// Conversões e edição
// ---------------------------------------------------------------------------

let sequence = 0;

export function newKey(): string {
  sequence += 1;
  return `new-${sequence}`;
}

export function toEditable(dto: ShiftBlockDto): EditableBlock {
  return {
    key: `shift-${dto.id}`,
    id: dto.id,
    week_index: dto.week_index ?? 0,
    day_of_week: dto.day_of_week,
    start_time: dto.start_time.slice(0, 5),
    end_time: dto.end_time.slice(0, 5),
    block_type: dto.block_type,
    is_active: dto.is_active,
    notes: dto.notes ?? "",
  };
}

export function toSyncPayload(block: EditableBlock): SyncBlockPayload {
  const notes = block.notes.trim();

  return {
    ...(block.id !== null ? { id: block.id } : {}),
    week_index: block.week_index,
    day_of_week: block.day_of_week,
    start_time: block.start_time,
    end_time: block.end_time,
    block_type: block.block_type,
    is_active: block.is_active,
    notes: notes === "" ? null : notes,
  };
}

/** Ordem de exibição: semana, dia e horário de início (faixa inválida vai para o fim do dia). */
export function sortBlocks(blocks: EditableBlock[]): EditableBlock[] {
  const start = (b: EditableBlock) => parseTime(b.start_time) ?? Number.MAX_SAFE_INTEGER;
  return [...blocks].sort(
    (a, b) =>
      a.week_index - b.week_index ||
      a.day_of_week - b.day_of_week ||
      start(a) - start(b) ||
      a.key.localeCompare(b.key),
  );
}

/** Horário sugerido para uma faixa nova: logo depois da última do dia. */
export function suggestBlockTimes(
  dayBlocks: EditableBlock[],
  type: BlockType,
): { start_time: string; end_time: string } {
  const lastEnd = dayBlocks.reduce((latest, block) => {
    const interval = blockInterval(block);
    return interval ? Math.max(latest, interval[1]) : latest;
  }, -1);

  const duration = type === "break" ? 30 : 240;
  const start = lastEnd < 0 ? (parseTime(DEFAULT_DAY_BLOCK.start) as number) : lastEnd % MINUTES_PER_DAY;
  const end = (start + duration) % MINUTES_PER_DAY;

  return { start_time: formatClock(start), end_time: formatClock(end) };
}

export function createBlock(
  week: number,
  day: number,
  type: BlockType,
  times: { start_time: string; end_time: string },
): EditableBlock {
  return {
    key: newKey(),
    id: null,
    week_index: week,
    day_of_week: day,
    start_time: times.start_time,
    end_time: times.end_time,
    block_type: type,
    is_active: true,
    notes: "",
  };
}

/**
 * Copia as faixas de um dia para outros dias. O que o destino já tinha é
 * substituído (as faixas salvas somem da lista e são removidas ao salvar).
 */
export function copyDayBlocks(
  blocks: EditableBlock[],
  source: DayTarget,
  targets: DayTarget[],
): EditableBlock[] {
  const sourceBlocks = blocksOf(blocks, source.week, source.day);
  const destinations = targets.filter((t) => t.week !== source.week || t.day !== source.day);
  const isDestination = (b: EditableBlock) =>
    destinations.some((t) => t.week === b.week_index && t.day === b.day_of_week);

  const copies = destinations.flatMap((target) =>
    sourceBlocks.map((b) => ({
      ...b,
      key: newKey(),
      id: null,
      week_index: target.week,
      day_of_week: target.day,
    })),
  );

  return sortBlocks([...blocks.filter((b) => !isDestination(b)), ...copies]);
}

/** Estado para detectar alterações não salvas, independente da ordem da lista. */
export function scheduleSnapshot(
  blocks: EditableBlock[],
  cycleWeeks: number,
  anchorDate: string | null,
): string {
  return JSON.stringify({
    cycleWeeks,
    anchorDate: cycleWeeks > 1 ? anchorDate : null,
    blocks: sortBlocks(blocks).map((b) => ({ ...toSyncPayload(b), key: b.id ?? b.key })),
  });
}

// ---------------------------------------------------------------------------
// Datas do ciclo
// ---------------------------------------------------------------------------

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Domingo da semana que contém `date`, em `YYYY-MM-DD`. */
export function weekStartIso(date: Date): string {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return toIsoDateInput(start);
}

export function shiftIsoDate(iso: string, days: number): string {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return toIsoDateInput(date);
}

export function asCycleWeeks(value: number): CycleWeeks {
  return value >= 2 ? 2 : 1;
}

// ---------------------------------------------------------------------------
// Apresentação (classes reutilizadas por mais de um componente do módulo)
// ---------------------------------------------------------------------------

/** Cor da faixa por tipo: trabalho (primária), pausa (âmbar), plantão (neutro). */
export function blockAccentClass(type: BlockType): string {
  switch (type) {
    case "work":
      return "border-primary bg-primary/5";
    case "break":
      return "border-amber-500 bg-amber-50";
    default:
      return "border-outline bg-surface-container-low";
  }
}

export function blockBadgeClass(type: BlockType): string {
  switch (type) {
    case "work":
      return "bg-primary/10 text-primary";
    case "break":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-surface-container-high text-on-surface-variant";
  }
}

export function blockDotClass(type: BlockType): string {
  switch (type) {
    case "work":
      return "bg-primary";
    case "break":
      return "bg-amber-500";
    default:
      return "bg-outline";
  }
}
