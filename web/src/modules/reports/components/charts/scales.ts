/**
 * Escalas e rótulos puros dos gráficos SVG do relatório de evolução
 * (TASK-724e).
 *
 * Regra do AGENTS.md: sem i18n e sem Vue aqui — só domínio → pixels e datas
 * no fuso do relatório, para testar sem montar componente. A formatação no
 * idioma ativo (`d()`/`n()`) acontece no componente.
 */

export type Scale = (value: number) => number;

const DAY_MS = 86_400_000;

/** Domínio `[min,max]` → faixa `[a,b]` de pixels. */
export function linearScale(
  domain: [number, number],
  range: [number, number],
): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  if (d1 === d0) return () => (r0 + r1) / 2;
  return (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
}

/**
 * Domínio de uma linha, com margem nas pontas. Um ponto isolado vira um
 * intervalo centrado no valor: escala precisa de amplitude para existir, e
 * centrar deixa o ponto no meio do gráfico em vez de colado na borda.
 */
export function paddedDomain(values: number[], ratio = 0.1): [number, number] {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return [0, 1];
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1;
    return [min - pad, max + pad];
  }
  const pad = (max - min) * ratio;
  return [min - pad, max + pad];
}

/** Domínio de barra: sempre a partir de zero — barra nunca "flutua". */
export function zeroBasedDomain(values: number[]): [number, number] {
  const finite = values.filter((value) => Number.isFinite(value) && value > 0);
  if (finite.length === 0) return [0, 1];
  return [0, Math.max(...finite)];
}

/**
 * Marcas redondas (1/2/5 × 10ⁿ) dentro de `[min,max]`. Sem elas o eixo
 * mostraria arredondamentos como 57,28 e 59,52.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const raw = (max - min) / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const step =
    [1, 2, 2.5, 5, 10].find((multiplier) => normalized <= multiplier)! *
    magnitude;
  if (!Number.isFinite(step) || step <= 0) return [min, max];
  const ticks: number[] = [];
  for (
    let value = Math.ceil(min / step) * step;
    value <= max + step * 1e-9;
    value += step
  ) {
    ticks.push(Number(value.toFixed(10)));
  }
  // Domínio estreito demais para cair numa marca redonda: fica com as
  // próprias pontas do que deixar o eixo sem nenhuma referência.
  return ticks.length > 0 ? ticks : [min, max];
}

/** Diferença em dias entre `date` e `from` (ambas `YYYY-MM-DD`). */
export function dayIndex(date: string, from: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const day = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(day)) return -1;
  return Math.round((day - start) / DAY_MS);
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

function dayFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = dayFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormatters.set(timezone, formatter);
  }
  return formatter;
}

/**
 * `YYYY-MM-DD` de um instante UTC **no fuso do relatório** — é a mesma data
 * que o backend usa para agrupar os dias, então gráfico e tabela acessível
 * falam a mesma língua.
 */
export function dayKey(iso: string, timezone: string): string {
  const parts = dayFormatter(timezone).formatToParts(new Date(iso));
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

function clockFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = clockFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    clockFormatters.set(timezone, formatter);
  }
  return formatter;
}

/** Segundos desde a meia-noite no fuso do relatório (0–86399). */
export function secondsOfDay(iso: string, timezone: string): number {
  const parts = clockFormatter(timezone).formatToParts(new Date(iso));
  const pick = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return pick("hour") * 3600 + pick("minute") * 60 + pick("second");
}

/**
 * Posição horizontal de uma medição dentro do período: o dia (no fuso do
 * relatório) mais a fração do dia, para medições do mesmo dia não caírem
 * todas na mesma coordenada. Devolve `-1` quando a data está fora do
 * período.
 */
export function timePosition(
  iso: string,
  period: { from: string; days: number },
  timezone: string,
): number {
  const index = dayIndex(dayKey(iso, timezone), period.from);
  if (index < 0 || index >= period.days) return -1;
  return index + secondsOfDay(iso, timezone) / 86_400;
}

/**
 * Rótulos de data igualmente espaçados de `from` a `to` (inclusive),
 * devolvidos como `YYYY-MM-DD` — a formatação é de quem chama.
 */
export function dateTicks(from: string, to: string, count = 4): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  if (end === start) return [from];
  const total = Math.round((end - start) / DAY_MS) + 1;
  const wanted = Math.max(1, Math.min(count, total));
  const ticks = new Set<string>();
  for (let index = 0; index < wanted; index++) {
    const ratio = wanted === 1 ? 0 : index / (wanted - 1);
    ticks.add(new Date(start + (end - start) * ratio).toISOString().slice(0, 10));
  }
  return [...ticks];
}

/** Faixa de barra: passo e centro de cada banda em `[left,right]`. */
export function bandScale(
  count: number,
  left: number,
  right: number,
): { step: number; center: (index: number) => number } {
  const safe = Math.max(1, count);
  const step = (right - left) / safe;
  return { step, center: (index) => left + (index + 0.5) * step };
}

/**
 * Quebra uma polilinha onde o valor é nulo (`y = NaN`), em vez de inventar
 * um ponto no meio do caminho. Segmentos de um só ponto viram "ponto
 * isolado": quem desenha decide se pinta o ponto sem a linha.
 */
export function segments(points: {
  x: number;
  y: number;
}[]): { x: number; y: number }[][] {
  const result: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      if (current.length > 0) result.push(current);
      current = [];
      continue;
    }
    current.push(point);
  }
  if (current.length > 0) result.push(current);
  return result;
}

/** `points` de um `<polyline>`: `"x,y x,y ..."`. */
export function polylinePoints(points: { x: number; y: number }[]): string {
  return points
    .map((point) => `${round(point.x)},${round(point.y)}`)
    .join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
