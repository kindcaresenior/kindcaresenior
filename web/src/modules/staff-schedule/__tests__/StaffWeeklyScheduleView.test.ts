import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { testI18n } from "@/test/i18n";
import type { ScheduleCycleDto, ShiftBlockDto } from "../types";

const fetchEmployeeFn = vi.fn();
const listEmployeesFn = vi.fn();
const push = vi.fn();
const toastPush = vi.fn();
const routeParams: { id?: string } = {};

vi.mock("@/modules/funcionarios/api", () => ({
  fetchEmployee: (...args: unknown[]) => fetchEmployeeFn(...args),
  updateEmployee: vi.fn(),
  createEmployee: vi.fn(),
  listEmployees: (...args: unknown[]) => listEmployeesFn(...args),
  deleteEmployee: vi.fn(),
}));

vi.mock("../api", () => ({
  fetchStaffShifts: vi.fn(),
  fetchScheduleCycle: vi.fn(),
  saveWeeklySchedule: vi.fn(),
  copySchedule: vi.fn(),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ params: routeParams }),
  onBeforeRouteLeave: vi.fn(),
}));

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import * as api from "../api";
import { weekStartIso } from "../domain";
import StaffWeeklyScheduleView from "../views/StaffWeeklyScheduleView.vue";

const t = (key: string) => testI18n.global.t(key);

const joana = {
  id: 7,
  user_id: 12,
  name: "Joana Souza",
  email: "joana@test.com",
  cpf: null,
  status: "active",
  phone: null,
  birth_date: "1990-01-01",
  admission_date: null,
  position: { id: 2, name: "Cuidadora" },
  registry: "COREN 123456",
  wing: null,
  access: { id: 12, email: "joana@test.com", role: "caregiver", status: "active" },
  facility_id: 1,
  photo_url: null,
};

let nextId = 1;

function colleague(userId: number | null, name: string, overrides: Record<string, unknown> = {}) {
  return {
    ...joana,
    id: userId ?? 900,
    user_id: userId,
    name,
    position: { id: 3, name: "Enfermeira" },
    access: userId ? { id: userId, email: "x@t.com", role: "nurse", status: "active" } : null,
    ...overrides,
  };
}

function employeesPage(data: unknown[], page = 1, lastPage = 1) {
  return { data, total: data.length, per_page: 20, last_page: lastPage, current_page: page };
}

function dto(overrides: Partial<ShiftBlockDto>): ShiftBlockDto {
  return {
    id: nextId++,
    user_id: 12,
    week_index: 0,
    day_of_week: 1,
    start_time: "07:00",
    end_time: "10:00",
    block_type: "work",
    is_active: true,
    notes: null,
    ...overrides,
  };
}

/** Segunda-feira da Joana: 07–19 com duas pausas e almoço (10h15 trabalhadas). */
function joanaMonday(): ShiftBlockDto[] {
  return [
    dto({ start_time: "07:00", end_time: "10:00" }),
    dto({ start_time: "10:00", end_time: "10:30", block_type: "break" }),
    dto({ start_time: "10:30", end_time: "12:00" }),
    dto({ start_time: "12:00", end_time: "13:00", block_type: "break", notes: "Almoço" }),
    dto({ start_time: "13:00", end_time: "16:30" }),
    dto({ start_time: "16:30", end_time: "16:45", block_type: "break" }),
    dto({ start_time: "16:45", end_time: "19:00" }),
  ];
}

const cycle = (overrides: Partial<ScheduleCycleDto> = {}): ScheduleCycleDto => ({
  user_id: 12,
  cycle_weeks: 1,
  anchor_date: null,
  current_week_index: 0,
  ...overrides,
});

function mountView(options: { employee?: unknown; blocks?: ShiftBlockDto[]; cycle?: ScheduleCycleDto } = {}) {
  fetchEmployeeFn.mockResolvedValue(options.employee ?? joana);
  vi.mocked(api.fetchStaffShifts).mockResolvedValue(options.blocks ?? joanaMonday());
  vi.mocked(api.fetchScheduleCycle).mockResolvedValue(options.cycle ?? cycle());

  return mount(StaffWeeklyScheduleView, { global: { plugins: [createPinia()] } });
}

async function mountLoaded(options: Parameters<typeof mountView>[0] = {}) {
  const wrapper = mountView(options);
  await flushPromises();
  return wrapper;
}

const day = (wrapper: ReturnType<typeof mountView>, n: number) => wrapper.find(`[data-test='day-${n}']`);

describe("StaffWeeklyScheduleView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    routeParams.id = "7";
    setUser({ id: 1, name: "Admin", email: "admin@test.com", facility_id: 1, status: "active", roles: ["admin"] });
  });

  describe("estados", () => {
    it("mostra o esqueleto enquanto carrega", () => {
      fetchEmployeeFn.mockReturnValue(new Promise(() => {}));
      const wrapper = mount(StaffWeeklyScheduleView, { global: { plugins: [createPinia()] } });

      expect(wrapper.find("[data-test='loading']").exists()).toBe(true);
      expect(wrapper.find("[data-test='schedule-matrix']").exists()).toBe(false);
    });

    it("busca o funcionário pelo id da rota e a escala pelo id do USUÁRIO", async () => {
      await mountLoaded();

      expect(fetchEmployeeFn).toHaveBeenCalledWith(7);
      expect(api.fetchStaffShifts).toHaveBeenCalledWith(12);
      expect(api.fetchScheduleCycle).toHaveBeenCalledWith(12);
    });

    it("avisa quando o funcionário não tem usuário no sistema e não busca a escala", async () => {
      const wrapper = await mountLoaded({ employee: { ...joana, user_id: null, access: null } });

      expect(wrapper.find("[data-test='no-user']").exists()).toBe(true);
      expect(wrapper.find("[data-test='schedule-matrix']").exists()).toBe(false);
      expect(api.fetchStaffShifts).not.toHaveBeenCalled();
    });

    it("mostra o banner de erro e permite tentar de novo", async () => {
      fetchEmployeeFn.mockRejectedValueOnce({ response: { data: { message: "Server error." } } });
      const wrapper = mount(StaffWeeklyScheduleView, { global: { plugins: [createPinia()] } });
      await flushPromises();

      expect(wrapper.find("[data-test='load-error']").text()).toContain(t("errors.api.serverError"));

      fetchEmployeeFn.mockResolvedValue(joana);
      vi.mocked(api.fetchStaffShifts).mockResolvedValue(joanaMonday());
      vi.mocked(api.fetchScheduleCycle).mockResolvedValue(cycle());
      await wrapper.find("[data-test='retry']").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='load-error']").exists()).toBe(false);
      expect(wrapper.find("[data-test='schedule-matrix']").exists()).toBe(true);
    });
  });

  describe("grade", () => {
    it("mostra o funcionário, os 7 dias e as faixas da API", async () => {
      const wrapper = await mountLoaded();

      expect(wrapper.find("[data-test='staff-name']").text()).toBe("Joana Souza");
      expect(wrapper.find("[data-test='staff-position']").text()).toBe("Cuidadora");
      expect(wrapper.find("[data-test='staff-registry']").text()).toContain("COREN 123456");
      expect(wrapper.findAll("[data-test^='day-']").filter((el) => /^day-\d$/.test(el.attributes("data-test") ?? ""))).toHaveLength(7);
      expect(day(wrapper, 1).findAll("[data-test='shift-block']")).toHaveLength(7);
      expect(day(wrapper, 0).find("[data-test='day-empty']").exists()).toBe(true);
    });

    it("calcula carga horária, subtotal do dia e folgas", async () => {
      const wrapper = await mountLoaded();

      expect(wrapper.find("[data-test='workload-total']").text()).toContain("10:15");
      expect(day(wrapper, 1).find("[data-test='day-subtotal']").text()).toBe("10:15");
      expect(day(wrapper, 0).find("[data-test='day-subtotal']").text()).toBe("00:00");
      expect(wrapper.find("[data-test='summary-worked']").text()).toBe("10:15");
      expect(wrapper.find("[data-test='summary-breaks']").text()).toBe("01:45");
      expect(wrapper.find("[data-test='summary-days-off']").text()).toBe("6");
    });

    it("a carga horária acompanha a edição dos horários", async () => {
      const wrapper = await mountLoaded();
      const blocks = day(wrapper, 1).findAll("[data-test='shift-block']");

      await blocks[6].find("[data-test='block-end']").setValue("18:00");

      expect(wrapper.find("[data-test='workload-total']").text()).toContain("09:15");
      expect(day(wrapper, 1).find("[data-test='day-subtotal']").text()).toBe("09:15");
      expect(wrapper.find("[data-test='unsaved']").exists()).toBe(true);
    });

    it("desligar o dia zera o subtotal mas preserva as faixas", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 1).find("[data-test='toggle-day']").trigger("click");

      expect(day(wrapper, 1).find("[data-test='toggle-day']").attributes("aria-checked")).toBe("false");
      expect(day(wrapper, 1).find("[data-test='day-subtotal']").text()).toBe("00:00");
      expect(day(wrapper, 1).findAll("[data-test='shift-block']")).toHaveLength(7);
    });

    it("liga um dia de folga com uma faixa de trabalho padrão", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 2).find("[data-test='toggle-day']").trigger("click");

      const blocks = day(wrapper, 2).findAll("[data-test='shift-block']");
      expect(blocks).toHaveLength(1);
      expect((blocks[0].find("[data-test='block-start']").element as HTMLInputElement).value).toBe("07:00");
      expect(day(wrapper, 2).find("[data-test='day-subtotal']").text()).toBe("08:00");
    });

    it("adiciona faixas de trabalho e de pausa pelos botões do dia", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 3).find("[data-test='add-work']").trigger("click");
      await day(wrapper, 3).find("[data-test='add-break']").trigger("click");

      const types = day(wrapper, 3)
        .findAll("[data-test='block-type']")
        .map((el) => (el.element as HTMLSelectElement).value);
      expect(types).toEqual(["work", "break"]);
    });

    it("o botão da barra adiciona uma faixa no dia selecionado", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 4).find("[data-test='select-day']").trigger("click");
      await wrapper.find("[data-test='add-block']").trigger("click");

      expect(day(wrapper, 4).findAll("[data-test='shift-block']")).toHaveLength(1);
    });

    it("remove uma faixa", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 1).findAll("[data-test='remove-block']")[0].trigger("click");

      expect(day(wrapper, 1).findAll("[data-test='shift-block']")).toHaveLength(6);
    });

    it("aponta faixas sobrepostas assim que acontecem", async () => {
      const wrapper = await mountLoaded();

      await day(wrapper, 1).findAll("[data-test='shift-block']")[0].find("[data-test='block-end']").setValue("11:00");

      expect(day(wrapper, 1).findAll("[data-test='block-errors']").length).toBeGreaterThan(0);
      expect(day(wrapper, 1).text()).toContain(t("staff.schedule.errors.overlap"));
    });
  });

  describe("salvar", () => {
    it("o botão fica desabilitado até haver alteração", async () => {
      const wrapper = await mountLoaded();

      expect(wrapper.find("[data-test='save-schedule']").attributes("disabled")).toBeDefined();

      await day(wrapper, 1).findAll("[data-test='block-notes']")[0].setValue("Ala B");

      expect(wrapper.find("[data-test='save-schedule']").attributes("disabled")).toBeUndefined();
    });

    it("envia a grade consolidada e avisa o sucesso", async () => {
      const wrapper = await mountLoaded();
      const blocks = day(wrapper, 1).findAll("[data-test='shift-block']");
      await blocks[6].find("[data-test='block-end']").setValue("18:00");
      vi.mocked(api.saveWeeklySchedule).mockResolvedValue({
        blocks: joanaMonday().map((b) => (b.end_time === "19:00" ? { ...b, end_time: "18:00" } : b)),
        cycle: cycle(),
      });

      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      expect(api.saveWeeklySchedule).toHaveBeenCalledTimes(1);
      const [userId, payload] = vi.mocked(api.saveWeeklySchedule).mock.calls[0];
      expect(userId).toBe(12);
      expect(payload.blocks).toHaveLength(7);
      expect(payload.blocks[6]).toMatchObject({ day_of_week: 1, start_time: "16:45", end_time: "18:00", week_index: 0 });
      expect(payload).not.toHaveProperty("cycle_weeks");
      expect(toastPush).toHaveBeenCalledWith(t("staff.schedule.messages.saved"), "success");
      expect(wrapper.find("[data-test='unsaved']").exists()).toBe(false);
    });

    it("não envia nada com faixas sobrepostas e avisa o erro", async () => {
      const wrapper = await mountLoaded();
      await day(wrapper, 1).findAll("[data-test='shift-block']")[0].find("[data-test='block-end']").setValue("11:00");

      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      expect(api.saveWeeklySchedule).not.toHaveBeenCalled();
      expect(toastPush).toHaveBeenCalledWith(t("staff.schedule.messages.fixErrors"), "error");
      expect(wrapper.find("[data-test='save-error']").exists()).toBe(true);
    });

    it("mostra o erro do servidor na faixa e avisa por toast, sem inglês", async () => {
      const wrapper = await mountLoaded();
      await day(wrapper, 1).findAll("[data-test='block-notes']")[0].setValue("Ala B");
      vi.mocked(api.saveWeeklySchedule).mockRejectedValue({
        response: {
          status: 422,
          data: { message: "x", errors: { "blocks.2.start_time": ["Block 2 overlaps block 1."] } },
        },
      });

      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      const third = day(wrapper, 1).findAll("[data-test='shift-block']")[2];
      expect(third.text()).toContain(t("staff.schedule.errors.overlap"));
      expect(wrapper.text()).not.toMatch(/overlaps block/);
      expect(toastPush).toHaveBeenCalledWith(t("staff.schedule.messages.fixErrors"), "error");
    });
  });

  describe("durante o salvamento", () => {
    it("trava a grade até a resposta chegar e não perde nada do que foi enviado", async () => {
      const wrapper = await mountLoaded();
      await day(wrapper, 1).findAll("[data-test='block-notes']")[0].setValue("Ala B");

      let finish!: (value: { blocks: ShiftBlockDto[]; cycle: ScheduleCycleDto }) => void;
      vi.mocked(api.saveWeeklySchedule).mockReturnValue(new Promise((resolve) => (finish = resolve)));

      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      const disabled = (selector: string) => wrapper.find(selector).attributes("disabled") !== undefined;
      expect(disabled("[data-test='block-end']")).toBe(true);
      expect(disabled("[data-test='block-notes']")).toBe(true);
      expect(disabled("[data-test='remove-block']")).toBe(true);
      expect(disabled("[data-test='toggle-day']")).toBe(true);
      expect(disabled("[data-test='add-work']")).toBe(true);
      expect(disabled("[data-test='add-block']")).toBe(true);
      expect(disabled("[data-test='copy-day']")).toBe(true);
      expect(disabled("[data-test='cycle-2']")).toBe(true);

      finish({ blocks: joanaMonday().map((b, i) => (i === 0 ? { ...b, notes: "Ala B" } : b)), cycle: cycle() });
      await flushPromises();

      expect(disabled("[data-test='block-end']")).toBe(false);
      expect(
        (day(wrapper, 1).findAll("[data-test='block-notes']")[0].element as HTMLInputElement).value,
      ).toBe("Ala B");
    });
  });

  describe("escala 12x36 (ciclo de 2 semanas)", () => {
    it("no ciclo de 1 semana não mostra abas nem data de início", async () => {
      const wrapper = await mountLoaded();

      expect(wrapper.find("[data-test='week-tab-0']").exists()).toBe(false);
      expect(wrapper.find("[data-test='anchor-date']").exists()).toBe(false);
    });

    it("escolher 2 semanas mostra as abas Semana A/B e a data de início", async () => {
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='cycle-2']").setValue(true);

      expect(wrapper.find("[data-test='week-tab-0']").text()).toContain("Semana A");
      expect(wrapper.find("[data-test='week-tab-1']").text()).toContain("Semana B");
      expect((wrapper.find("[data-test='anchor-date']").element as HTMLInputElement).value).toBe(weekStartIso(new Date()));
      expect(wrapper.find("[data-test='workload-week-1']").exists()).toBe(true);
      expect(wrapper.find("[data-test='workload-average']").exists()).toBe(true);
    });

    it("monta as duas semanas e salva ciclo, âncora e week_index numa chamada", async () => {
      const wrapper = await mountLoaded({ blocks: [] });
      await wrapper.find("[data-test='cycle-2']").setValue(true);
      await wrapper.find("[data-test='anchor-date']").setValue("2026-11-15");

      // Semana A: domingo. Semana B: segunda.
      await day(wrapper, 0).find("[data-test='toggle-day']").trigger("click");
      await wrapper.find("[data-test='week-tab-1']").trigger("click");
      await day(wrapper, 1).find("[data-test='toggle-day']").trigger("click");

      expect(wrapper.find("[data-test='week-tab-1']").attributes("aria-selected")).toBe("true");
      expect(day(wrapper, 0).findAll("[data-test='shift-block']")).toHaveLength(0); // domingo da A não aparece na B

      vi.mocked(api.saveWeeklySchedule).mockResolvedValue({
        blocks: [],
        cycle: cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }),
      });
      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      const payload = vi.mocked(api.saveWeeklySchedule).mock.calls[0][1];
      expect(payload.cycle_weeks).toBe(2);
      expect(payload.anchor_date).toBe("2026-11-15");
      expect(payload.blocks.map((b) => [b.week_index, b.day_of_week])).toEqual([
        [0, 0],
        [1, 1],
      ]);
    });

    it("exige a data de início da Semana A", async () => {
      const wrapper = await mountLoaded();
      await wrapper.find("[data-test='cycle-2']").setValue(true);
      await wrapper.find("[data-test='anchor-date']").setValue("");
      await day(wrapper, 1).findAll("[data-test='block-notes']")[0].setValue("x");

      await wrapper.find("[data-test='save-schedule']").trigger("click");
      await flushPromises();

      expect(api.saveWeeklySchedule).not.toHaveBeenCalled();
      expect(wrapper.find("[data-test='anchor-error']").text()).toBe(t("staff.schedule.errors.anchorRequired"));
    });

    it("voltar para 1 semana pede confirmação antes de descartar a Semana B", async () => {
      const wrapper = await mountLoaded({
        blocks: [...joanaMonday(), dto({ week_index: 1, day_of_week: 2, start_time: "07:00", end_time: "19:00" })],
        cycle: cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }),
      });

      await wrapper.find("[data-test='cycle-1']").setValue(true);

      expect(wrapper.find("[data-test='confirm-action']").exists()).toBe(true);
      expect(wrapper.find("[data-test='week-tab-1']").exists()).toBe(true); // ainda não descartou

      await wrapper.find("[data-test='confirm-action']").trigger("click");

      expect(wrapper.find("[data-test='week-tab-1']").exists()).toBe(false);
      expect(wrapper.find("[data-test='unsaved']").exists()).toBe(true);
    });

    it("voltar para 1 semana sem faixas na Semana B não pergunta nada", async () => {
      const wrapper = await mountLoaded({ cycle: cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }) });

      await wrapper.find("[data-test='cycle-1']").setValue(true);

      expect(wrapper.find("[data-test='confirm-action']").exists()).toBe(false);
      expect(wrapper.find("[data-test='week-tab-0']").exists()).toBe(false);
    });
  });

  describe("copiar", () => {
    it("copia um dia para outros dias da própria escala", async () => {
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-day']").trigger("click");
      await wrapper.find("[data-test='copy-target-0-3']").setValue(true);
      await wrapper.find("[data-test='copy-target-0-5']").setValue(true);
      await wrapper.find("[data-test='copy-day-confirm']").trigger("click");

      expect(day(wrapper, 3).findAll("[data-test='shift-block']")).toHaveLength(7);
      expect(day(wrapper, 5).findAll("[data-test='shift-block']")).toHaveLength(7);
      expect(day(wrapper, 3).find("[data-test='day-subtotal']").text()).toBe("10:15");
      expect(wrapper.find("[data-test='copy-day-modal']").exists()).toBe(false);
      expect(toastPush).toHaveBeenCalledWith(t("staff.schedule.messages.dayCopied"), "success");
    });

    it("não deixa confirmar a cópia do dia sem escolher um destino", async () => {
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-day']").trigger("click");

      expect(wrapper.find("[data-test='copy-day-confirm']").attributes("disabled")).toBeDefined();
    });

    it("com 2 semanas, copia o dia para a outra semana", async () => {
      const wrapper = await mountLoaded({ cycle: cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }) });

      await wrapper.find("[data-test='copy-day']").trigger("click");
      await wrapper.find("[data-test='copy-target-1-2']").setValue(true);
      await wrapper.find("[data-test='copy-day-confirm']").trigger("click");
      await wrapper.find("[data-test='week-tab-1']").trigger("click");

      expect(day(wrapper, 2).findAll("[data-test='shift-block']")).toHaveLength(7);
    });

    it("só libera replicar para outro profissional sem alterações pendentes", async () => {
      const wrapper = await mountLoaded();
      expect(wrapper.find("[data-test='copy-schedule']").attributes("disabled")).toBeUndefined();

      await day(wrapper, 1).findAll("[data-test='block-notes']")[0].setValue("x");

      expect(wrapper.find("[data-test='copy-schedule']").attributes("disabled")).toBeDefined();
    });

    it("replica a escala para o profissional escolhido", async () => {
      listEmployeesFn.mockResolvedValue(
        employeesPage([
          joana,
          colleague(30, "Ana Lima"),
          colleague(null, "Sem Acesso"),
          colleague(32, "Inativa", { status: "inactive" }),
        ]),
      );
      vi.mocked(api.copySchedule).mockResolvedValue({ blocks: [], cycle: cycle() });
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();

      // Só funcionários ativos com usuário, e nunca a própria Joana.
      const options = wrapper.findAll("[data-test='copy-target'] option").map((o) => o.text());
      expect(options.some((text) => text.includes("Ana Lima — Enfermeira"))).toBe(true);
      expect(options.some((text) => text.includes("Joana"))).toBe(false);
      expect(options.some((text) => text.includes("Sem Acesso"))).toBe(false);
      expect(options.some((text) => text.includes("Inativa"))).toBe(false);

      await wrapper.find("[data-test='copy-target']").setValue("30");
      await wrapper.find("[data-test='copy-schedule-confirm']").trigger("click");
      await flushPromises();

      expect(api.copySchedule).toHaveBeenCalledWith({ source_user_id: 12, target_user_id: 30 });
      expect(toastPush).toHaveBeenCalledWith(t("staff.schedule.messages.copied"), "success");
      expect(wrapper.find("[data-test='copy-schedule-modal']").exists()).toBe(false);
    });

    it("o enfermeiro também escolhe o destinatário (a lista de usuários é só do admin)", async () => {
      setUser({ id: 2, name: "Enf", email: "enf@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
      listEmployeesFn.mockResolvedValue(employeesPage([colleague(30, "Ana Lima")]));
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();

      expect(listEmployeesFn).toHaveBeenCalledWith(1);
      expect(wrapper.findAll("[data-test='copy-target'] option").some((o) => o.text().includes("Ana Lima"))).toBe(true);
    });

    it("junta as páginas da lista de funcionários", async () => {
      listEmployeesFn.mockImplementation(async (page: number) =>
        page === 1
          ? employeesPage([colleague(30, "Ana Lima")], 1, 2)
          : employeesPage([colleague(31, "Bia Costa")], 2, 2),
      );
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();

      const options = wrapper.findAll("[data-test='copy-target'] option").map((o) => o.text());
      expect(listEmployeesFn).toHaveBeenCalledTimes(2);
      expect(options.some((text) => text.includes("Ana Lima"))).toBe(true);
      expect(options.some((text) => text.includes("Bia Costa"))).toBe(true);
    });

    it("mostra o erro traduzido quando a lista de profissionais não carrega e tenta de novo ao reabrir", async () => {
      listEmployeesFn.mockRejectedValueOnce({ response: { data: { message: "Server error." } } });
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='copy-error']").text()).toBe(t("errors.api.serverError"));

      await wrapper.find("[data-test='copy-schedule-cancel']").trigger("click");
      listEmployeesFn.mockResolvedValue(employeesPage([colleague(30, "Ana Lima")]));
      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='copy-error']").exists()).toBe(false);
      expect(wrapper.findAll("[data-test='copy-target'] option").some((o) => o.text().includes("Ana Lima"))).toBe(true);
    });

    it("oferece a alternância invertida só no ciclo de 2 semanas", async () => {
      listEmployeesFn.mockResolvedValue(employeesPage([colleague(30, "Ana Lima")]));
      vi.mocked(api.copySchedule).mockResolvedValue({ blocks: [], cycle: cycle() });
      const wrapper = await mountLoaded({ cycle: cycle({ cycle_weeks: 2, anchor_date: "2026-11-15" }) });

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();
      await wrapper.find("[data-test='copy-target']").setValue("30");
      await wrapper.find("[data-test='alternation-opposite']").setValue(true);
      await wrapper.find("[data-test='copy-schedule-confirm']").trigger("click");
      await flushPromises();

      expect(api.copySchedule).toHaveBeenCalledWith({
        source_user_id: 12,
        target_user_id: 30,
        anchor_date: "2026-11-22",
      });
    });

    it("mostra o erro traduzido quando a replicação falha", async () => {
      listEmployeesFn.mockResolvedValue(employeesPage([colleague(30, "Ana Lima")]));
      vi.mocked(api.copySchedule).mockRejectedValue({
        response: {
          status: 422,
          data: { errors: { day_of_week: ["The copied blocks would overlap existing blocks of the target employee."] } },
        },
      });
      const wrapper = await mountLoaded();

      await wrapper.find("[data-test='copy-schedule']").trigger("click");
      await flushPromises();
      await wrapper.find("[data-test='copy-target']").setValue("30");
      await wrapper.find("[data-test='copy-schedule-confirm']").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='copy-error']").text()).toBe(t("staff.schedule.errors.copyOverlap"));
      expect(wrapper.find("[data-test='copy-schedule-modal']").exists()).toBe(true);
    });
  });
});
