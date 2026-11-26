import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { testI18n } from "@/test/i18n";
import type { ScheduleCycleDto, ShiftBlockDto } from "../types";

vi.mock("../api", () => ({
  fetchStaffShifts: vi.fn(),
  fetchScheduleCycle: vi.fn(),
  saveWeeklySchedule: vi.fn(),
  copySchedule: vi.fn(),
}));

import * as api from "../api";
import { weekStartIso } from "../domain";
import { useStaffScheduleStore } from "../store";

const t = (key: string) => testI18n.global.t(key);

const USER_ID = 12;

function dto(overrides: Partial<ShiftBlockDto> = {}): ShiftBlockDto {
  return {
    id: 1,
    user_id: USER_ID,
    week_index: 0,
    day_of_week: 1,
    start_time: "07:00",
    end_time: "12:00",
    block_type: "work",
    is_active: true,
    notes: null,
    ...overrides,
  };
}

function cycle(overrides: Partial<ScheduleCycleDto> = {}): ScheduleCycleDto {
  return { user_id: USER_ID, cycle_weeks: 1, anchor_date: null, current_week_index: 0, ...overrides };
}

const MONDAY = [dto({ id: 1 }), dto({ id: 2, start_time: "13:00", end_time: "17:00" })];

async function loaded(blocks: ShiftBlockDto[] = MONDAY, theCycle: ScheduleCycleDto = cycle()) {
  vi.mocked(api.fetchStaffShifts).mockResolvedValue(blocks);
  vi.mocked(api.fetchScheduleCycle).mockResolvedValue(theCycle);

  const store = useStaffScheduleStore();
  await store.load(USER_ID);
  return store;
}

function saved(blocks: ShiftBlockDto[], theCycle: ScheduleCycleDto = cycle()) {
  vi.mocked(api.saveWeeklySchedule).mockResolvedValue({ blocks, cycle: theCycle });
}

function validationError(errors: Record<string, string[]>) {
  return { response: { status: 422, data: { message: "The given data was invalid.", errors } } };
}

describe("useStaffScheduleStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe("carga", () => {
    it("carrega as faixas e o ciclo sem marcar alterações", async () => {
      const store = await loaded();

      expect(api.fetchStaffShifts).toHaveBeenCalledWith(USER_ID);
      expect(api.fetchScheduleCycle).toHaveBeenCalledWith(USER_ID);
      expect(store.blocks).toHaveLength(2);
      expect(store.cycleWeeks).toBe(1);
      expect(store.dirty).toBe(false);
      expect(store.loading).toBe(false);
    });

    it("carrega um ciclo de 2 semanas", async () => {
      const store = await loaded(
        [dto({ id: 1, week_index: 1 })],
        cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }),
      );

      expect(store.cycleWeeks).toBe(2);
      expect(store.anchorDate).toBe("2026-11-15");
      expect(store.totals.weeks).toHaveLength(2);
    });

    it("traduz o erro de carga e não deixa inglês na tela", async () => {
      vi.mocked(api.fetchStaffShifts).mockRejectedValue({ response: { data: { message: "Server error." } } });
      vi.mocked(api.fetchScheduleCycle).mockResolvedValue(cycle());

      const store = useStaffScheduleStore();
      const ok = await store.load(USER_ID);

      expect(ok).toBe(false);
      expect(store.loadError).toBe(t("errors.api.serverError"));
      expect(store.loading).toBe(false);
    });
  });

  describe("edição", () => {
    it("marca alterações ao editar e desmarca ao voltar ao valor original", async () => {
      const store = await loaded();
      const key = store.blocks[0].key;

      store.updateBlock(key, { end_time: "12:30" });
      expect(store.dirty).toBe(true);

      store.updateBlock(key, { end_time: "12:00" });
      expect(store.dirty).toBe(false);
    });

    it("reordenar a lista não conta como alteração", async () => {
      const store = await loaded();
      store.updateBlock(store.blocks[0].key, { start_time: "14:00", end_time: "15:00" });
      store.updateBlock(store.blocks[0].key, { start_time: "07:00", end_time: "12:00" });
      store.settle();

      expect(store.dirty).toBe(false);
    });

    it("recalcula os totais enquanto se edita", async () => {
      const store = await loaded();
      expect(store.totals.weeks[0].worked).toBe(540);

      store.updateBlock(store.blocks[0].key, { end_time: "11:00" });

      expect(store.totals.weeks[0].worked).toBe(480);
    });

    it("liga e desliga o dia sem perder os horários", async () => {
      const store = await loaded();

      store.toggleDay(0, 1);
      expect(store.blocks.every((b) => !b.is_active)).toBe(true);
      expect(store.totals.weeks[0].daysOff).toBe(7);
      expect(store.blocks.map((b) => b.start_time)).toEqual(["07:00", "13:00"]);

      store.toggleDay(0, 1);
      expect(store.blocks.every((b) => b.is_active)).toBe(true);
      expect(store.dirty).toBe(false);
    });

    it("ligar um dia sem faixas cria uma faixa de trabalho padrão", async () => {
      const store = await loaded();

      store.toggleDay(0, 3);

      const created = store.blocks.find((b) => b.day_of_week === 3);
      expect(created).toMatchObject({ block_type: "work", start_time: "07:00", end_time: "15:00", id: null });
    });

    it("adicionar uma faixa depois da última e religar um dia desligado", async () => {
      const store = await loaded();
      store.toggleDay(0, 1);

      const key = store.addBlock(0, 1, "break");

      const added = store.blocks.find((b) => b.key === key);
      expect(added).toMatchObject({ block_type: "break", start_time: "17:00", end_time: "17:30" });
      expect(store.blocks.filter((b) => b.day_of_week === 1).every((b) => b.is_active)).toBe(true);
    });

    it("remove uma faixa", async () => {
      const store = await loaded();

      store.removeBlock(store.blocks[0].key);

      expect(store.blocks).toHaveLength(1);
      expect(store.dirty).toBe(true);
    });

    it("copia um dia para outros", async () => {
      const store = await loaded();

      store.copyDay({ week: 0, day: 1 }, [{ week: 0, day: 3 }, { week: 0, day: 5 }]);

      expect(store.blocks.filter((b) => b.day_of_week === 3)).toHaveLength(2);
      expect(store.blocks.filter((b) => b.day_of_week === 5)).toHaveLength(2);
      expect(store.dirty).toBe(true);
    });
  });

  describe("ciclo", () => {
    it("passar para 2 semanas sugere a semana de hoje como início da Semana A", async () => {
      const store = await loaded();

      store.setCycleWeeks(2);

      expect(store.cycleWeeks).toBe(2);
      expect(store.anchorDate).toBe(weekStartIso(new Date()));
      expect(store.dirty).toBe(true);
    });

    it("voltar para 1 semana descarta as faixas da Semana B", async () => {
      const store = await loaded(
        [dto({ id: 1 }), dto({ id: 2, week_index: 1, day_of_week: 2 })],
        cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }),
      );
      expect(store.hasWeekB).toBe(true);

      store.setCycleWeeks(1);

      expect(store.cycleWeeks).toBe(1);
      expect(store.hasWeekB).toBe(false);
      expect(store.blocks).toHaveLength(1);
    });
  });

  describe("salvar", () => {
    it("envia a grade com ids e sem campos de ciclo no ciclo de 1 semana", async () => {
      const store = await loaded();
      store.updateBlock(store.blocks[0].key, { end_time: "12:30" });
      saved([dto({ id: 1, end_time: "12:30" }), MONDAY[1]]);

      const ok = await store.save();

      expect(ok).toBe(true);
      expect(api.saveWeeklySchedule).toHaveBeenCalledWith(USER_ID, {
        blocks: [
          expect.objectContaining({ id: 1, end_time: "12:30", week_index: 0, notes: null }),
          expect.objectContaining({ id: 2, start_time: "13:00" }),
        ],
      });
      expect(store.dirty).toBe(false);
      expect(store.saving).toBe(false);
    });

    it("envia ciclo e âncora na escala 12x36 (semana A e B)", async () => {
      const store = await loaded([]);
      store.setCycleWeeks(2);
      store.setAnchorDate("2026-11-18");
      store.toggleDay(0, 0);
      store.toggleDay(1, 1);
      saved([], cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }));

      await store.save();

      const payload = vi.mocked(api.saveWeeklySchedule).mock.calls[0][1];
      expect(payload.cycle_weeks).toBe(2);
      expect(payload.anchor_date).toBe("2026-11-18");
      expect(payload.blocks.map((b) => [b.week_index, b.day_of_week])).toEqual([
        [0, 0],
        [1, 1],
      ]);
      // A API devolve a âncora normalizada para o domingo.
      expect(store.anchorDate).toBe("2026-11-15");
    });

    it("informa cycle_weeks=1 ao sair de um ciclo de 2 semanas", async () => {
      const store = await loaded([dto({ id: 1 })], cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }));
      store.setCycleWeeks(1);
      saved([dto({ id: 1 })], cycle());

      await store.save();

      expect(vi.mocked(api.saveWeeklySchedule).mock.calls[0][1].cycle_weeks).toBe(1);
    });

    it("preserva no envio as faixas pausadas e de plantão (o PUT apaga o que faltar)", async () => {
      const store = await loaded([
        dto({ id: 1 }),
        dto({ id: 2, day_of_week: 2, is_active: false }),
        dto({ id: 3, day_of_week: 3, block_type: "on_call", start_time: "20:00", end_time: "23:00" }),
      ]);
      store.updateBlock(store.blocks[0].key, { notes: "Ala B" });
      saved([]);

      await store.save();

      const ids = vi.mocked(api.saveWeeklySchedule).mock.calls[0][1].blocks.map((b) => b.id);
      expect(ids).toEqual([1, 2, 3]);
    });

    it("não chama a API com faixas sobrepostas", async () => {
      const store = await loaded();
      store.updateBlock(store.blocks[1].key, { start_time: "11:00" });

      const ok = await store.save();

      expect(ok).toBe(false);
      expect(api.saveWeeklySchedule).not.toHaveBeenCalled();
      expect(store.saveError).toBe(t("staff.schedule.messages.fixErrors"));
      expect(Object.keys(store.visibleCodes)).toHaveLength(2);
    });

    it("exige a data de início da Semana A no ciclo de 2 semanas", async () => {
      const store = await loaded();
      store.setCycleWeeks(2);
      store.setAnchorDate(null);

      const ok = await store.save();

      expect(ok).toBe(false);
      expect(api.saveWeeklySchedule).not.toHaveBeenCalled();
      expect(store.anchorError).toBe(t("staff.schedule.errors.anchorRequired"));
    });

    it("só mostra horário inválido depois que a pessoa sai do campo", async () => {
      const store = await loaded();
      const key = store.blocks[0].key;

      store.updateBlock(key, { start_time: "7" });
      expect(store.visibleCodes[key]).toBeUndefined();

      store.settle(key);
      expect(store.visibleCodes[key]).toEqual(["invalidTime"]);
    });

    it("mapeia o 422 do servidor para a faixa certa, traduzido, e limpa ao corrigir", async () => {
      const store = await loaded();
      const [first, second] = store.blocks;
      vi.mocked(api.saveWeeklySchedule).mockRejectedValue(
        validationError({ "blocks.1.start_time": ["Block 1 overlaps block 0."] }),
      );

      const ok = await store.save();

      expect(ok).toBe(false);
      expect(store.serverErrors[second.key]).toEqual([t("staff.schedule.errors.overlap")]);
      expect(store.serverErrors[first.key]).toBeUndefined();
      expect(store.saveError).toBe(t("staff.schedule.messages.fixErrors"));
      expect(store.saving).toBe(false);

      store.updateBlock(second.key, { start_time: "13:30" });
      expect(store.serverErrors[second.key]).toBeUndefined();
    });

    it("erro sem detalhes cai na mensagem padrão traduzida", async () => {
      const store = await loaded();
      store.removeBlock(store.blocks[0].key);
      vi.mocked(api.saveWeeklySchedule).mockRejectedValue(new Error("Network Error"));

      expect(await store.save()).toBe(false);
      expect(store.saveError).toBe(t("staff.schedule.messages.saveError"));
      expect(store.dirty).toBe(true);
    });
  });

  describe("durante o salvamento", () => {
    it("ignora edições até a resposta chegar, e a grade final é a do servidor", async () => {
      const store = await loaded();
      const [first] = store.blocks;
      store.updateBlock(first.key, { notes: "Ala B" });

      let finish!: (value: { blocks: ShiftBlockDto[]; cycle: ScheduleCycleDto }) => void;
      vi.mocked(api.saveWeeklySchedule).mockReturnValue(new Promise((resolve) => (finish = resolve)));

      const pending = store.save();
      expect(store.saving).toBe(true);

      // Nenhuma forma de editar passa enquanto o PUT está pendente.
      store.updateBlock(first.key, { end_time: "11:00" });
      expect(store.addBlock(0, 2, "work")).toBe("");
      store.removeBlock(first.key);
      store.toggleDay(0, 1);
      store.copyDay({ week: 0, day: 1 }, [{ week: 0, day: 3 }]);
      store.setCycleWeeks(2);
      store.setAnchorDate("2026-11-15");

      expect(store.blocks).toHaveLength(2);
      expect(store.blocks[0]).toMatchObject({ end_time: "12:00", notes: "Ala B", is_active: true });
      expect(store.cycleWeeks).toBe(1);

      finish({ blocks: [dto({ id: 1, notes: "Ala B" }), MONDAY[1]], cycle: cycle() });
      expect(await pending).toBe(true);

      expect(store.saving).toBe(false);
      expect(store.dirty).toBe(false);
      expect(store.blocks).toHaveLength(2);

      // Passado o salvamento, a edição volta ao normal.
      store.updateBlock(store.blocks[0].key, { end_time: "11:00" });
      expect(store.dirty).toBe(true);
    });

    it("destrava a edição quando o salvamento falha", async () => {
      const store = await loaded();
      store.updateBlock(store.blocks[0].key, { notes: "x" });
      vi.mocked(api.saveWeeklySchedule).mockRejectedValue(new Error("Network Error"));

      await store.save();
      store.updateBlock(store.blocks[0].key, { notes: "y" });

      expect(store.blocks[0].notes).toBe("y");
    });
  });

  describe("replicar para outro profissional", () => {
    it("envia origem e destino", async () => {
      const store = await loaded();
      vi.mocked(api.copySchedule).mockResolvedValue({ blocks: [], cycle: cycle() });

      await store.copyTo(30);

      expect(api.copySchedule).toHaveBeenCalledWith({ source_user_id: USER_ID, target_user_id: 30 });
    });

    it("com semanas invertidas, desloca a âncora em uma semana", async () => {
      const store = await loaded([dto()], cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }));
      vi.mocked(api.copySchedule).mockResolvedValue({ blocks: [], cycle: cycle() });

      await store.copyTo(30, true);

      expect(api.copySchedule).toHaveBeenCalledWith({
        source_user_id: USER_ID,
        target_user_id: 30,
        anchor_date: "2026-11-22",
      });
    });

    it("ignora a inversão quando o ciclo é de 1 semana", async () => {
      const store = await loaded();
      vi.mocked(api.copySchedule).mockResolvedValue({ blocks: [], cycle: cycle() });

      await store.copyTo(30, true);

      expect(api.copySchedule).toHaveBeenCalledWith({ source_user_id: USER_ID, target_user_id: 30 });
    });
  });
});
