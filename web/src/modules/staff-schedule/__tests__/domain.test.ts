import { describe, expect, it } from "vitest";
import {
  blockInterval,
  blocksOverlap,
  copyDayBlocks,
  cycleTotals,
  findOverlappingKeys,
  formatClock,
  isOvernight,
  normalizeTimeInput,
  parseTime,
  scheduleSnapshot,
  shiftIsoDate,
  suggestBlockTimes,
  toEditable,
  toSyncPayload,
  validateBlocks,
  weekStartIso,
  weekTotals,
} from "../domain";
import type { EditableBlock } from "../types";

let seq = 0;

/** Horas de uma lista de faixas do MESMO dia (o da primeira faixa). */
function dayMinutes(blocks: EditableBlock[], cycleWeeks = 1) {
  return weekTotals(blocks, 0, cycleWeeks).byDay[blocks[0]?.day_of_week ?? 1];
}

function block(overrides: Partial<EditableBlock> = {}): EditableBlock {
  seq += 1;
  return {
    key: `k${seq}`,
    id: null,
    week_index: 0,
    day_of_week: 1,
    start_time: "07:00",
    end_time: "15:00",
    block_type: "work",
    is_active: true,
    notes: "",
    ...overrides,
  };
}

/** O dia real da Joana (12x36): 07:00–19:00 com duas pausas e almoço. */
function joanaDay(day = 1, week = 0): EditableBlock[] {
  const base = { day_of_week: day, week_index: week };
  return [
    block({ ...base, start_time: "07:00", end_time: "10:00" }),
    block({ ...base, start_time: "10:00", end_time: "10:30", block_type: "break" }),
    block({ ...base, start_time: "10:30", end_time: "12:00" }),
    block({ ...base, start_time: "12:00", end_time: "13:00", block_type: "break" }),
    block({ ...base, start_time: "13:00", end_time: "16:30" }),
    block({ ...base, start_time: "16:30", end_time: "16:45", block_type: "break" }),
    block({ ...base, start_time: "16:45", end_time: "19:00" }),
  ];
}

describe("horários", () => {
  it("interpreta HH:MM e recusa o que não é horário", () => {
    expect(parseTime("07:00")).toBe(420);
    expect(parseTime("7:05")).toBe(425);
    expect(parseTime("23:59")).toBe(1439);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("07:60")).toBeNull();
    expect(parseTime("7")).toBeNull();
    expect(parseTime("")).toBeNull();
  });

  it("formata minutos como HH:MM, inclusive totais acima de 24h", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(615)).toBe("10:15");
    expect(formatClock(2475)).toBe("41:15");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("normaliza o que a pessoa digita", () => {
    expect(normalizeTimeInput("7")).toBe("07:00");
    expect(normalizeTimeInput("19")).toBe("19:00");
    expect(normalizeTimeInput("730")).toBe("07:30");
    expect(normalizeTimeInput("1930")).toBe("19:30");
    expect(normalizeTimeInput("7:30")).toBe("07:30");
    expect(normalizeTimeInput(" 8:00 ")).toBe("08:00");
  });

  it("deixa como está o que é ambíguo ou inválido", () => {
    expect(normalizeTimeInput("12:3")).toBe("12:3");
    expect(normalizeTimeInput("7:5")).toBe("7:5");
    expect(normalizeTimeInput("2400")).toBe("2400");
    expect(normalizeTimeInput("abc")).toBe("abc");
    expect(normalizeTimeInput("")).toBe("");
  });

  it("calcula o intervalo e reconhece a faixa que vira a meia-noite", () => {
    expect(blockInterval({ start_time: "07:00", end_time: "10:00" })).toEqual([420, 600]);
    expect(blockInterval({ start_time: "19:00", end_time: "07:00" })).toEqual([1140, 1860]);
    expect(blockInterval({ start_time: "07:00", end_time: "07:00" })).toBeNull();
    expect(blockInterval({ start_time: "x", end_time: "07:00" })).toBeNull();

    expect(isOvernight({ start_time: "19:00", end_time: "07:00" })).toBe(true);
    expect(isOvernight({ start_time: "07:00", end_time: "19:00" })).toBe(false);
  });
});

describe("horas trabalhadas", () => {
  it("fecha o dia real da Joana: 10h15 trabalhadas, 1h45 de pausas", () => {
    const minutes = dayMinutes(joanaDay());

    expect(formatClock(minutes.worked)).toBe("10:15");
    expect(formatClock(minutes.breaks)).toBe("01:45");
  });

  it("dá o mesmo resultado com um turno único e as pausas dentro dele", () => {
    const nested = [
      block({ start_time: "07:00", end_time: "19:00" }),
      block({ start_time: "10:00", end_time: "10:30", block_type: "break" }),
      block({ start_time: "12:00", end_time: "13:00", block_type: "break" }),
      block({ start_time: "16:30", end_time: "16:45", block_type: "break" }),
    ];

    expect(dayMinutes(nested)).toEqual(dayMinutes(joanaDay()));
  });

  it("não desconta pausa que está numa lacuna entre dois turnos", () => {
    const minutes = dayMinutes([
      block({ start_time: "09:00", end_time: "12:00" }),
      block({ start_time: "12:00", end_time: "13:00", block_type: "break" }),
      block({ start_time: "13:00", end_time: "18:00" }),
    ]);

    expect(minutes).toEqual({ worked: 480, breaks: 60 });
  });

  it("ignora plantão, faixa pausada e horário inválido", () => {
    const minutes = dayMinutes([
      block({ start_time: "08:00", end_time: "12:00" }),
      block({ start_time: "12:00", end_time: "20:00", block_type: "on_call" }),
      block({ start_time: "13:00", end_time: "17:00", is_active: false }),
      block({ start_time: "oi", end_time: "17:00" }),
    ]);

    expect(minutes).toEqual({ worked: 240, breaks: 0 });
  });

  it("conta o plantão noturno inteiro no dia em que começa", () => {
    expect(dayMinutes([block({ start_time: "19:00", end_time: "07:00" })]).worked).toBe(720);
  });

  it("não conta duas vezes faixas de trabalho que se sobrepõem", () => {
    const minutes = dayMinutes([
      block({ start_time: "08:00", end_time: "12:00" }),
      block({ start_time: "10:00", end_time: "14:00" }),
    ]);

    expect(minutes.worked).toBe(360);
  });

  describe("pausa depois da meia-noite", () => {
    const night = (overrides: Partial<EditableBlock> = {}) =>
      block({ day_of_week: 1, start_time: "22:00", end_time: "06:00", ...overrides });

    it("desconta a pausa do dia seguinte e atribui as horas ao dia em que o turno começa", () => {
      const totals = weekTotals(
        [night(), block({ day_of_week: 2, start_time: "01:00", end_time: "02:00", block_type: "break" })],
        0,
      );

      expect(totals.byDay[1].worked).toBe(420); // 8h − 1h de pausa na madrugada
      expect(totals.byDay[2]).toEqual({ worked: 0, breaks: 60 }); // a pausa fica no dia em que começa
      expect(totals.worked).toBe(420);
      expect(totals.breaks).toBe(60);
    });

    it("não desconta pausa de outro dia que cai fora do turno", () => {
      const totals = weekTotals(
        [night(), block({ day_of_week: 2, start_time: "08:00", end_time: "09:00", block_type: "break" })],
        0,
      );

      expect(totals.byDay[1].worked).toBe(480);
    });

    it("a pausa do mesmo dia continua descontando", () => {
      const totals = weekTotals(
        [night(), block({ day_of_week: 1, start_time: "23:00", end_time: "23:30", block_type: "break" })],
        0,
      );

      expect(totals.byDay[1].worked).toBe(450);
    });

    it("vale também na virada do ciclo: sábado à noite com pausa no domingo", () => {
      const blocks = [
        night({ day_of_week: 6 }),
        block({ day_of_week: 0, start_time: "01:00", end_time: "02:00", block_type: "break" }),
      ];

      expect(weekTotals(blocks, 0).byDay[6].worked).toBe(420);
    });

    it("no ciclo de 2 semanas a pausa só conta se estiver na semana certa", () => {
      const saturdayB = night({ day_of_week: 6, week_index: 1 });
      const sundayA = block({ day_of_week: 0, week_index: 0, start_time: "01:00", end_time: "02:00", block_type: "break" });
      const sundayB = { ...sundayA, key: "sunday-b", week_index: 1 };

      // O sábado da Semana B invade o domingo da Semana A (próximo ciclo)...
      expect(cycleTotals([saturdayB, sundayA], 2).weeks[1].byDay[6].worked).toBe(420);
      // ...e não o domingo da própria Semana B, que veio uma semana antes.
      expect(cycleTotals([saturdayB, sundayB], 2).weeks[1].byDay[6].worked).toBe(480);
    });

    it("dá a mesma conta com a pausa dentro de um turno que não cruza a meia-noite", () => {
      const totals = weekTotals(
        [block({ start_time: "07:00", end_time: "19:00" }), block({ start_time: "12:00", end_time: "13:00", block_type: "break" })],
        0,
      );

      expect(totals.byDay[1].worked).toBe(660);
    });
  });

  it("totaliza a semana e conta os dias de folga", () => {
    const totals = weekTotals([...joanaDay(1), ...joanaDay(3)], 0);

    expect(totals.worked).toBe(1230);
    expect(totals.breaks).toBe(210);
    expect(totals.daysOff).toBe(5);
    expect(totals.byDay[1].worked).toBe(615);
    expect(totals.byDay[2]).toEqual({ worked: 0, breaks: 0 });
  });

  it("um dia só com faixas pausadas conta como folga", () => {
    const totals = weekTotals([block({ is_active: false })], 0);

    expect(totals.daysOff).toBe(7);
    expect(totals.worked).toBe(0);
  });

  it("calcula a média semanal do ciclo de 2 semanas", () => {
    const blocks = [
      block({ week_index: 0, day_of_week: 0, start_time: "07:00", end_time: "17:00" }),
      block({ week_index: 1, day_of_week: 1, start_time: "07:00", end_time: "12:00" }),
    ];
    const totals = cycleTotals(blocks, 2);

    expect(totals.weeks.map((week) => week.worked)).toEqual([600, 300]);
    expect(totals.averageWorked).toBe(450);
    expect(cycleTotals(blocks, 1).weeks).toHaveLength(1);
  });
});

describe("sobreposição (mesma regra do backend)", () => {
  const at = (overrides: Partial<EditableBlock>) => block({ start_time: "07:00", end_time: "15:00", ...overrides });

  it("detecta sobreposição no mesmo dia e aceita faixas encostadas", () => {
    expect(blocksOverlap(at({}), at({ start_time: "14:00", end_time: "18:00" }), 1)).toBe(true);
    expect(blocksOverlap(at({}), at({ start_time: "15:00", end_time: "18:00" }), 1)).toBe(false);
    expect(blocksOverlap(at({}), at({ day_of_week: 2 }), 1)).toBe(false);
  });

  it("pausa só conflita com pausa; pausada nunca conflita", () => {
    const work = at({});
    const pause = at({ block_type: "break", start_time: "12:00", end_time: "13:00" });

    expect(blocksOverlap(work, pause, 1)).toBe(false);
    expect(blocksOverlap(pause, at({ block_type: "break", start_time: "12:30", end_time: "13:30" }), 1)).toBe(true);
    expect(blocksOverlap(work, at({ is_active: false }), 1)).toBe(false);
  });

  it("plantão conflita com trabalho", () => {
    expect(blocksOverlap(at({}), at({ block_type: "on_call", start_time: "10:00", end_time: "20:00" }), 1)).toBe(true);
  });

  it("o mesmo horário no mesmo dia de semanas diferentes não conflita (12x36)", () => {
    const weekA = at({ day_of_week: 2, week_index: 0, start_time: "07:00", end_time: "19:00" });
    const weekB = at({ day_of_week: 2, week_index: 1, start_time: "07:00", end_time: "19:00" });

    expect(blocksOverlap(weekA, weekB, 2)).toBe(false);
    expect(blocksOverlap(weekA, { ...weekA, key: "x" }, 2)).toBe(true);
  });

  it("o plantão noturno dá a volta no ciclo inteiro", () => {
    const saturdayB = at({ day_of_week: 6, week_index: 1, start_time: "19:00", end_time: "07:00" });
    const sundayA = at({ day_of_week: 0, week_index: 0, start_time: "06:00", end_time: "10:00" });
    const sundayB = at({ day_of_week: 0, week_index: 1, start_time: "06:00", end_time: "10:00" });

    expect(blocksOverlap(saturdayB, sundayA, 2)).toBe(true);
    expect(blocksOverlap(saturdayB, sundayB, 2)).toBe(false);
  });

  it("no ciclo de 1 semana o sábado à noite invade o domingo de manhã", () => {
    const saturday = at({ day_of_week: 6, start_time: "22:00", end_time: "06:00" });

    expect(blocksOverlap(saturday, at({ day_of_week: 0, start_time: "05:00", end_time: "08:00" }), 1)).toBe(true);
    expect(blocksOverlap(saturday, at({ day_of_week: 0, start_time: "06:00", end_time: "08:00" }), 1)).toBe(false);
  });

  it("devolve as chaves das faixas que conflitam", () => {
    const a = at({});
    const b = at({ start_time: "14:00", end_time: "18:00" });
    const c = at({ day_of_week: 3 });

    expect(findOverlappingKeys([a, b, c], 1)).toEqual(new Set([a.key, b.key]));
  });

  it("o dia da Joana não tem sobreposição", () => {
    expect(findOverlappingKeys(joanaDay(), 1).size).toBe(0);
  });
});

describe("validação", () => {
  it("aponta horário inválido, entrada igual à saída, sobreposição e semana fora do ciclo", () => {
    const invalid = block({ start_time: "7am" });
    const same = block({ day_of_week: 2, start_time: "08:00", end_time: "08:00" });
    const first = block({ day_of_week: 3, start_time: "08:00", end_time: "12:00" });
    const second = block({ day_of_week: 3, start_time: "11:00", end_time: "13:00" });
    const outside = block({ day_of_week: 4, week_index: 1 });

    const errors = validateBlocks([invalid, same, first, second, outside], 1);

    expect(errors[invalid.key]).toEqual(["invalidTime"]);
    expect(errors[same.key]).toEqual(["sameTime"]);
    expect(errors[first.key]).toEqual(["overlap"]);
    expect(errors[second.key]).toEqual(["overlap"]);
    expect(errors[outside.key]).toEqual(["weekOutsideCycle"]);
  });

  it("não acusa nada num dia correto", () => {
    expect(validateBlocks(joanaDay(), 1)).toEqual({});
  });

  it("aceita a semana B quando o ciclo tem 2 semanas", () => {
    expect(validateBlocks([block({ week_index: 1 })], 2)).toEqual({});
  });
});

describe("edição", () => {
  it("copia um dia para outros e substitui o que o destino tinha", () => {
    const source = joanaDay(1, 0);
    const oldTarget = block({ day_of_week: 3, week_index: 0, id: 99, start_time: "08:00", end_time: "09:00" });
    const untouched = block({ day_of_week: 5, week_index: 0 });

    const result = copyDayBlocks(
      [...source, oldTarget, untouched],
      { week: 0, day: 1 },
      [
        { week: 0, day: 3 },
        { week: 1, day: 2 },
        { week: 0, day: 1 }, // o próprio dia de origem é ignorado
      ],
    );

    expect(result.filter((b) => b.day_of_week === 1 && b.week_index === 0)).toHaveLength(7);
    expect(result.filter((b) => b.day_of_week === 3 && b.week_index === 0)).toHaveLength(7);
    expect(result.filter((b) => b.day_of_week === 2 && b.week_index === 1)).toHaveLength(7);
    expect(result.find((b) => b.id === 99)).toBeUndefined();
    expect(result).toContain(untouched);
    // As cópias são faixas novas (sem id) e com chaves próprias.
    const copies = result.filter((b) => b.day_of_week === 3);
    expect(copies.every((b) => b.id === null)).toBe(true);
    expect(new Set(result.map((b) => b.key)).size).toBe(result.length);
  });

  it("sugere o horário logo depois da última faixa do dia", () => {
    expect(suggestBlockTimes([], "work")).toEqual({ start_time: "07:00", end_time: "11:00" });
    expect(suggestBlockTimes([block({ end_time: "15:00" })], "break")).toEqual({
      start_time: "15:00",
      end_time: "15:30",
    });
    // Depois de um plantão noturno, recomeça no horário em que ele termina.
    expect(
      suggestBlockTimes([block({ start_time: "19:00", end_time: "07:00" })], "work").start_time,
    ).toBe("07:00");
  });

  it("detecta alterações independente da ordem da lista", () => {
    const a = block({ id: 1, day_of_week: 1 });
    const b = block({ id: 2, day_of_week: 2 });

    expect(scheduleSnapshot([a, b], 1, null)).toBe(scheduleSnapshot([b, a], 1, null));
    expect(scheduleSnapshot([a, b], 1, null)).not.toBe(scheduleSnapshot([a, { ...b, end_time: "16:00" }], 1, null));
    // A âncora só importa quando o ciclo tem mais de 1 semana.
    expect(scheduleSnapshot([a], 1, "2026-11-15")).toBe(scheduleSnapshot([a], 1, null));
    expect(scheduleSnapshot([a], 2, "2026-11-15")).not.toBe(scheduleSnapshot([a], 2, "2026-11-22"));
  });

  it("converte entre a API e a tela", () => {
    const editable = toEditable({
      id: 5,
      user_id: 9,
      week_index: 1,
      day_of_week: 2,
      start_time: "07:00:00",
      end_time: "19:00",
      block_type: "break",
      is_active: false,
      notes: null,
    });

    expect(editable).toMatchObject({ id: 5, week_index: 1, start_time: "07:00", end_time: "19:00", notes: "" });

    expect(toSyncPayload({ ...editable, notes: "  Almoço " })).toEqual({
      id: 5,
      week_index: 1,
      day_of_week: 2,
      start_time: "07:00",
      end_time: "19:00",
      block_type: "break",
      is_active: false,
      notes: "Almoço",
    });
    expect(toSyncPayload(block({ notes: "   " }))).toMatchObject({ notes: null });
    expect(toSyncPayload(block())).not.toHaveProperty("id");
  });
});

describe("datas do ciclo", () => {
  it("acha o domingo da semana", () => {
    expect(weekStartIso(new Date(2026, 10, 18))).toBe("2026-11-15"); // quarta
    expect(weekStartIso(new Date(2026, 10, 15))).toBe("2026-11-15"); // o próprio domingo
    expect(weekStartIso(new Date(2026, 10, 21))).toBe("2026-11-15"); // sábado
  });

  it("soma dias a uma data ISO, inclusive na virada do mês", () => {
    expect(shiftIsoDate("2026-11-15", 7)).toBe("2026-11-22");
    expect(shiftIsoDate("2026-11-29", 7)).toBe("2026-12-06");
    expect(shiftIsoDate("2026-01-03", -7)).toBe("2025-12-27");
  });
});
