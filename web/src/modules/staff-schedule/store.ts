import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { i18n } from "@/i18n";
import type { Translator } from "@/shared/errors";
import {
  copySchedule as copyScheduleRequest,
  fetchScheduleCycle,
  fetchStaffShifts,
  saveWeeklySchedule,
} from "./api";
import { DEFAULT_DAY_BLOCK } from "./constants";
import {
  asCycleWeeks,
  blocksOf,
  copyDayBlocks,
  createBlock,
  cycleTotals,
  isDayActive,
  scheduleSnapshot,
  shiftIsoDate,
  sortBlocks,
  suggestBlockTimes,
  toEditable,
  toSyncPayload,
  validateBlocks,
  weekStartIso,
} from "./domain";
import { parseScheduleErrors, scheduleErrorMessage } from "./errors";
import type {
  BlockErrorCode,
  BlockType,
  CycleWeeks,
  DayTarget,
  EditableBlock,
  SaveSchedulePayload,
  ScheduleCycleDto,
  ScheduleResponse,
  ShiftBlockDto,
} from "./types";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useStaffScheduleStore = defineStore("staffSchedule", () => {
  /** Id do USUÁRIO escalado (não o do funcionário). */
  const userId = ref<number | null>(null);
  const blocks = ref<EditableBlock[]>([]);
  const cycleWeeks = ref<CycleWeeks>(1);
  const anchorDate = ref<string | null>(null);
  const savedCycleWeeks = ref<CycleWeeks>(1);
  const baseline = ref("");

  const loading = ref(false);
  const saving = ref(false);
  const loadError = ref<string | null>(null);
  const saveError = ref<string | null>(null);
  const anchorError = ref<string | null>(null);
  /** Erros do servidor (já traduzidos), por chave de faixa. */
  const serverErrors = ref<Record<string, string[]>>({});

  // `invalidTime` só aparece depois que a pessoa sai do campo (ou tenta
  // salvar) — senão "7" já seria um erro enquanto ela ainda digita.
  const touched = ref(new Set<string>());
  const showAllErrors = ref(false);

  // ---- Derivados ----------------------------------------------------------

  const clientErrors = computed(() => validateBlocks(blocks.value, cycleWeeks.value));

  const visibleCodes = computed<Record<string, BlockErrorCode[]>>(() => {
    const visible: Record<string, BlockErrorCode[]> = {};

    for (const [key, codes] of Object.entries(clientErrors.value)) {
      const shown = codes.filter(
        (code) => code !== "invalidTime" || showAllErrors.value || touched.value.has(key),
      );
      if (shown.length > 0) visible[key] = shown;
    }

    return visible;
  });

  const totals = computed(() => cycleTotals(blocks.value, cycleWeeks.value));

  const dirty = computed(
    () => scheduleSnapshot(blocks.value, cycleWeeks.value, anchorDate.value) !== baseline.value,
  );

  const hasWeekB = computed(() => blocks.value.some((b) => b.week_index >= 1));

  // ---- Carga --------------------------------------------------------------

  function applyServer(list: ShiftBlockDto[], cycle: ScheduleCycleDto): void {
    blocks.value = sortBlocks(list.map(toEditable));
    cycleWeeks.value = asCycleWeeks(cycle.cycle_weeks);
    savedCycleWeeks.value = cycleWeeks.value;
    anchorDate.value = cycle.anchor_date;
    baseline.value = scheduleSnapshot(blocks.value, cycleWeeks.value, anchorDate.value);

    serverErrors.value = {};
    anchorError.value = null;
    saveError.value = null;
    touched.value = new Set();
    showAllErrors.value = false;
  }

  async function load(id: number): Promise<boolean> {
    userId.value = id;
    loading.value = true;
    loadError.value = null;

    try {
      const [list, cycle] = await Promise.all([fetchStaffShifts(id), fetchScheduleCycle(id)]);
      applyServer(list, cycle);
      return true;
    } catch (error) {
      loadError.value = scheduleErrorMessage(translator, error, "staff.schedule.messages.loadError");
      return false;
    } finally {
      loading.value = false;
    }
  }

  function reset(): void {
    userId.value = null;
    blocks.value = [];
    cycleWeeks.value = 1;
    savedCycleWeeks.value = 1;
    anchorDate.value = null;
    baseline.value = "";
    loadError.value = null;
    saveError.value = null;
    anchorError.value = null;
    serverErrors.value = {};
    touched.value = new Set();
    showAllErrors.value = false;
  }

  // ---- Edição -------------------------------------------------------------

  // Enquanto o PUT está em andamento a grade fica travada: a resposta
  // substitui tudo, então uma edição feita nesse intervalo sumiria sem aviso.
  // A tela também desabilita os campos; isto garante a regra em qualquer caminho.
  function updateBlock(key: string, patch: Partial<EditableBlock>): void {
    if (saving.value) return;

    const block = blocks.value.find((b) => b.key === key);
    if (!block) return;

    Object.assign(block, patch);
    // A correção invalida a mensagem que o servidor deu para esta faixa.
    if (serverErrors.value[key]) {
      const rest = { ...serverErrors.value };
      delete rest[key];
      serverErrors.value = rest;
    }
  }

  /** Chamado ao sair de um campo: marca a faixa como "tocada" e reordena. */
  function settle(key?: string): void {
    if (key) touched.value.add(key);
    blocks.value = sortBlocks(blocks.value);
  }

  function setDayActive(week: number, day: number, active: boolean): void {
    for (const block of blocksOf(blocks.value, week, day)) block.is_active = active;
  }

  function addBlock(week: number, day: number, type: BlockType): string {
    if (saving.value) return "";

    const dayBlocks = blocksOf(blocks.value, week, day);

    // Acrescentar uma faixa a um dia desligado liga o dia de volta.
    if (dayBlocks.length > 0 && !isDayActive(dayBlocks)) setDayActive(week, day, true);

    const block = createBlock(week, day, type, suggestBlockTimes(dayBlocks, type));
    blocks.value = sortBlocks([...blocks.value, block]);
    return block.key;
  }

  function removeBlock(key: string): void {
    if (saving.value) return;

    blocks.value = blocks.value.filter((b) => b.key !== key);
  }

  /** Liga/desliga o dia. Desligar só pausa as faixas (os horários são preservados). */
  function toggleDay(week: number, day: number): void {
    if (saving.value) return;

    const dayBlocks = blocksOf(blocks.value, week, day);

    if (isDayActive(dayBlocks)) {
      setDayActive(week, day, false);
    } else if (dayBlocks.length === 0) {
      const times = { start_time: DEFAULT_DAY_BLOCK.start, end_time: DEFAULT_DAY_BLOCK.end };
      blocks.value = sortBlocks([...blocks.value, createBlock(week, day, "work", times)]);
    } else {
      setDayActive(week, day, true);
    }
  }

  function copyDay(source: DayTarget, targets: DayTarget[]): void {
    if (saving.value) return;

    blocks.value = copyDayBlocks(blocks.value, source, targets);
  }

  /**
   * Muda a duração do ciclo. Voltar para 1 semana descarta as faixas da
   * Semana B (a API recusa o salvamento se elas continuarem no payload) — a
   * tela deve pedir confirmação antes.
   */
  function setCycleWeeks(weeks: CycleWeeks): void {
    if (saving.value || weeks === cycleWeeks.value) return;

    if (weeks > 1) {
      anchorDate.value ??= weekStartIso(new Date());
    } else {
      blocks.value = blocks.value.filter((b) => b.week_index === 0);
    }

    cycleWeeks.value = weeks;
    anchorError.value = null;
  }

  function setAnchorDate(iso: string | null): void {
    if (saving.value) return;

    anchorDate.value = iso || null;
    anchorError.value = null;
  }

  // ---- Salvar -------------------------------------------------------------

  function buildPayload(): SaveSchedulePayload {
    const payload: SaveSchedulePayload = {
      blocks: sortBlocks(blocks.value).map(toSyncPayload),
    };

    if (cycleWeeks.value > 1) {
      payload.cycle_weeks = cycleWeeks.value;
      payload.anchor_date = anchorDate.value ?? undefined;
    } else if (savedCycleWeeks.value !== cycleWeeks.value) {
      payload.cycle_weeks = 1;
    }

    return payload;
  }

  /** `true` se salvou. Erros ficam em `saveError`, `serverErrors` e `anchorError`. */
  async function save(): Promise<boolean> {
    if (userId.value === null) return false;

    showAllErrors.value = true;
    saveError.value = null;

    const needsAnchor = cycleWeeks.value > 1 && !anchorDate.value;
    if (needsAnchor) anchorError.value = translator.t("staff.schedule.errors.anchorRequired");

    if (needsAnchor || Object.keys(clientErrors.value).length > 0) {
      saveError.value = translator.t("staff.schedule.messages.fixErrors");
      return false;
    }

    const payload = buildPayload();
    const sentKeys = sortBlocks(blocks.value).map((b) => b.key);

    saving.value = true;
    try {
      const response = await saveWeeklySchedule(userId.value, payload);
      applyServer(response.blocks, response.cycle);
      return true;
    } catch (error) {
      const parsed = parseScheduleErrors(translator, error, "staff.schedule.messages.saveError");

      serverErrors.value = Object.fromEntries(
        Object.entries(parsed.byBlockIndex)
          .filter(([index]) => sentKeys[Number(index)] !== undefined)
          .map(([index, messages]) => [sentKeys[Number(index)], messages]),
      );
      anchorError.value = parsed.anchor;
      saveError.value =
        parsed.general.join(" ") ||
        (Object.keys(serverErrors.value).length > 0
          ? translator.t("staff.schedule.messages.fixErrors")
          : translator.t("staff.schedule.messages.saveError"));
      return false;
    } finally {
      saving.value = false;
    }
  }

  // ---- Copiar para outro profissional --------------------------------------

  /**
   * Replica a escala SALVA no usuário `targetUserId` (grava na hora, sem olhar
   * para edições pendentes — por isso a tela só libera o botão sem alterações).
   * `opposite` dá ao colega a alternância invertida (Semana A ↔ B).
   */
  async function copyTo(targetUserId: number, opposite = false): Promise<ScheduleResponse> {
    if (userId.value === null) throw new Error("No schedule loaded");

    const payload = {
      source_user_id: userId.value,
      target_user_id: targetUserId,
      ...(opposite && cycleWeeks.value > 1 && anchorDate.value
        ? { anchor_date: shiftIsoDate(anchorDate.value, 7) }
        : {}),
    };

    return copyScheduleRequest(payload);
  }

  return {
    userId,
    blocks,
    cycleWeeks,
    anchorDate,
    loading,
    saving,
    loadError,
    saveError,
    anchorError,
    serverErrors,
    visibleCodes,
    totals,
    dirty,
    hasWeekB,
    load,
    reset,
    updateBlock,
    settle,
    addBlock,
    removeBlock,
    toggleDay,
    copyDay,
    setCycleWeeks,
    setAnchorDate,
    save,
    copyTo,
  };
});
