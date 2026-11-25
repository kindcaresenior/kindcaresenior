import { describe, expect, it } from "vitest";
import {
  bandScale,
  dateTicks,
  dayIndex,
  dayKey,
  linearScale,
  niceTicks,
  paddedDomain,
  polylinePoints,
  secondsOfDay,
  segments,
  timePosition,
  zeroBasedDomain,
} from "../components/charts/scales";

const TZ = "America/Sao_Paulo";
const period = { from: "2026-11-01", days: 3 };

describe("linearScale", () => {
  it("leva o domínio para a faixa de pixels", () => {
    const scale = linearScale([0, 100], [150, 30]);
    expect(scale(0)).toBe(150);
    expect(scale(100)).toBe(30);
    expect(scale(50)).toBe(90);
  });

  it("devolve o ponto médio quando o domínio não tem amplitude", () => {
    expect(linearScale([7, 7], [0, 100])(42)).toBe(50);
  });
});

describe("paddedDomain", () => {
  it("acentua as pontas com margem proporcional", () => {
    expect(paddedDomain([10, 20])).toEqual([9, 21]);
  });

  it("centra um ponto isolado no meio da escala", () => {
    const [min, max] = paddedDomain([60]);
    expect(min).toBeLessThan(60);
    expect(max).toBeGreaterThan(60);
    expect((min + max) / 2).toBeCloseTo(60, 10);
  });

  it("cai num intervalo válido sem valores", () => {
    expect(paddedDomain([])).toEqual([0, 1]);
    expect(paddedDomain([Number.NaN])).toEqual([0, 1]);
  });
});

describe("zeroBasedDomain", () => {
  it("sempre começa em zero e inclui o maior valor", () => {
    expect(zeroBasedDomain([1200, 800])).toEqual([0, 1200]);
  });

  it("sem volume nenhum continua desenhável", () => {
    expect(zeroBasedDomain([])).toEqual([0, 1]);
    expect(zeroBasedDomain([0, 0])).toEqual([0, 1]);
  });
});

describe("niceTicks", () => {
  it("escolhe passos redondos de 1, 2, 2,5 ou 5 × 10ⁿ", () => {
    expect(niceTicks(0, 100, 2)).toEqual([0, 50, 100]);
    expect(niceTicks(70, 160, 4)).toEqual([75, 100, 125, 150]);
  });

  it("nunca devolve marca fora do domínio", () => {
    for (const tick of niceTicks(57.28, 59.52, 4)) {
      expect(tick).toBeGreaterThanOrEqual(57.28);
      expect(tick).toBeLessThanOrEqual(59.52);
    }
  });

  it("trata domínio degenerado", () => {
    expect(niceTicks(5, 5)).toEqual([5]);
  });
});

describe("dayIndex", () => {
  it("conta dias de calendário, sem horário de verão no meio", () => {
    expect(dayIndex("2026-11-04", "2026-11-01")).toBe(3);
    expect(dayIndex("2026-11-01", "2026-11-01")).toBe(0);
    expect(dayIndex("2026-10-31", "2026-11-01")).toBe(-1);
  });

  it("devolve -1 para data malformada", () => {
    expect(dayIndex("ontem", "2026-11-01")).toBe(-1);
  });
});

describe("dayKey e secondsOfDay (fuso do relatório)", () => {
  it("converte o instante UTC para a data local do relatório", () => {
    // 01:00 UTC vira 22:00 do dia anterior em São Paulo (UTC−3).
    expect(dayKey("2026-11-02T01:00:00Z", TZ)).toBe("2026-11-01");
    expect(dayKey("2026-11-01T16:00:00Z", "Asia/Tokyo")).toBe("2026-11-02");
  });

  it("devolve a hora local", () => {
    expect(secondsOfDay("2026-11-01T13:00:00Z", TZ)).toBe(10 * 3600);
  });
});

describe("timePosition", () => {
  it("soma o índice do dia à fração do dia", () => {
    expect(timePosition("2026-11-01T13:00:00Z", period, TZ)).toBeCloseTo(0.4167, 3);
    expect(timePosition("2026-11-02T13:00:00Z", period, TZ)).toBeCloseTo(1.4167, 3);
  });

  it("marca -1 fora do período, para o gráfico descartar", () => {
    expect(timePosition("2026-10-31T13:00:00Z", period, TZ)).toBe(-1);
    expect(timePosition("2026-11-04T13:00:00Z", period, TZ)).toBe(-1);
  });
});

describe("dateTicks", () => {
  it("espalha rótulos igualmente e inclui as pontas", () => {
    const ticks = dateTicks("2026-11-01", "2026-11-30", 4);
    expect(ticks).toHaveLength(4);
    expect(ticks[0]).toBe("2026-11-01");
    expect(ticks[3]).toBe("2026-11-30");
    expect(new Set(ticks).size).toBe(ticks.length);
  });

  it("num período de um dia devolve a própria data", () => {
    expect(dateTicks("2026-11-01", "2026-11-01", 4)).toEqual(["2026-11-01"]);
  });

  it("não pede mais rótulos do que o período tem dias", () => {
    expect(dateTicks("2026-11-01", "2026-11-03", 10)).toEqual([
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
    ]);
  });
});

describe("bandScale", () => {
  it("centra cada banda entre as bordas", () => {
    const band = bandScale(3, 0, 300);
    expect(band.step).toBe(100);
    expect(band.center(0)).toBe(50);
    expect(band.center(2)).toBe(250);
  });

  it("sobrevive a série vazia", () => {
    expect(bandScale(0, 0, 100).center(0)).toBe(50);
  });
});

describe("segments", () => {
  it("quebra a linha onde o valor é nulo, em vez de inventar ponto", () => {
    const parts = segments([
      { x: 0, y: 10 },
      { x: 1, y: Number.NaN },
      { x: 2, y: 30 },
      { x: 3, y: 40 },
    ]);
    expect(parts).toEqual([
      [{ x: 0, y: 10 }],
      [
        { x: 2, y: 30 },
        { x: 3, y: 40 },
      ],
    ]);
  });

  it("devolve vazio sem nenhum ponto válido", () => {
    expect(segments([])).toEqual([]);
    expect(segments([{ x: Number.NaN, y: 1 }])).toEqual([]);
  });
});

describe("polylinePoints", () => {
  it("formata para o atributo do polyline, arredondado", () => {
    expect(polylinePoints([{ x: 1.23456, y: 10 }, { x: 2, y: 3.98765 }])).toBe(
      "1.23,10 2,3.99",
    );
  });

  it("sem pontos fica vazio", () => {
    expect(polylinePoints([])).toBe("");
  });
});
