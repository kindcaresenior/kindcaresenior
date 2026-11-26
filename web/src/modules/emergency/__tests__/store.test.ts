import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { testI18n } from "@/test/i18n";
import type { EmergencyContact, OnCallShift } from "../types";

vi.mock("../api", () => ({
  createOnCallShifts: vi.fn(),
  deleteEmergencyContact: vi.fn(),
  deleteOnCallShift: vi.fn(),
  fetchCurrentOnCallShift: vi.fn(),
  fetchEmergencyContacts: vi.fn(),
  fetchOnCallShifts: vi.fn(),
  updateOnCallShift: vi.fn(),
}));

import * as api from "../api";
import { useEmergencyStore } from "../store";

const t = (key: string) => testI18n.global.t(key);

const contact = (id: number, overrides: Partial<EmergencyContact> = {}): EmergencyContact => ({
  id,
  facility_id: 1,
  type: "ambulance",
  name: `Contato ${id}`,
  crm: null,
  medical_specialty: null,
  phone: "192",
  whatsapp: null,
  same_as_phone: false,
  resident_id: null,
  sos_priority: 1,
  email: null,
  response_time_notes: null,
  contract_notes: null,
  operational_notes: null,
  ...overrides,
});

const shift = (id: number, starts_at: string, ends_at: string): OnCallShift => ({
  id,
  facility_id: 1,
  emergency_contact_id: 1,
  user_id: null,
  contact_name: "Dra. Lívia",
  crm: null,
  specialty: null,
  phone: "11987654321",
  whatsapp: null,
  starts_at,
  ends_at,
});

const page = (data: OnCallShift[], current = 1, last = 1) => ({
  data,
  meta: { current_page: current, last_page: last, per_page: 20, total: data.length },
});

function fillDraft(store: ReturnType<typeof useEmergencyStore>, index: number, doctor: number, start: string, end: string) {
  const { key } = store.drafts[index];
  store.updateDraft(key, "emergency_contact_id", doctor);
  store.updateDraft(key, "starts_at", start);
  store.updateDraft(key, "ends_at", end);
}

describe("useEmergencyStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(api.fetchCurrentOnCallShift).mockResolvedValue(null);
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([]));
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([]);
  });

  afterEach(() => vi.useRealTimers());

  describe("próximos plantões", () => {
    // 23:30 de 20/11 em São Paulo; o navegador pode já estar em 21/11.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-21T02:30:00Z"));
    });

    it("consulta e compara pelo horário da ILPI", async () => {
      vi.mocked(api.fetchOnCallShifts).mockResolvedValue(
        page([shift(1, "2026-11-20 20:00", "2026-11-20 23:00"), shift(2, "2026-11-21 00:00", "2026-11-21 06:00")]),
      );
      const store = useEmergencyStore();

      await store.loadOnCallSummary();

      expect(api.fetchOnCallShifts).toHaveBeenCalledWith(expect.objectContaining({ from: "2026-11-20", page: 1 }));
      expect(store.upcomingShifts.map(({ id }) => id)).toEqual([2]);
      expect(store.shiftsFrom).toBe("2026-11-20");
    });

    it("continua a paginação quando a primeira página só tem plantões encerrados", async () => {
      const ended = [1, 2, 3, 4].map((id) => shift(id, `2026-11-20 0${id}:00`, `2026-11-20 0${id}:30`));
      vi.mocked(api.fetchOnCallShifts)
        .mockResolvedValueOnce(page(ended, 1, 3))
        .mockResolvedValueOnce(page([shift(5, "2026-11-21 00:00", "2026-11-21 01:00")], 2, 3))
        .mockResolvedValueOnce(
          page([shift(6, "2026-11-21 01:00", "2026-11-21 02:00"), shift(7, "2026-11-21 02:00", "2026-11-21 03:00")], 3, 3),
        );
      const store = useEmergencyStore();

      await store.loadOnCallSummary();

      expect(api.fetchOnCallShifts).toHaveBeenCalledTimes(3);
      expect(store.upcomingShifts.map(({ id }) => id)).toEqual([5, 6, 7]);
    });

    it("para de paginar ao encontrar os próximos", async () => {
      vi.mocked(api.fetchOnCallShifts).mockResolvedValue(
        page(
          [5, 6, 7].map((id) => shift(id, `2026-11-21 0${id}:00`, `2026-11-21 0${id}:30`)),
          1,
          9,
        ),
      );
      const store = useEmergencyStore();

      await store.loadOnCallSummary();

      expect(api.fetchOnCallShifts).toHaveBeenCalledTimes(1);
    });

    it("termina quando os resultados acabam", async () => {
      vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-20 01:00", "2026-11-20 02:00")], 1, 1));
      const store = useEmergencyStore();

      await store.loadOnCallSummary();

      expect(api.fetchOnCallShifts).toHaveBeenCalledTimes(1);
      expect(store.upcomingShifts).toEqual([]);
    });
  });

  it("trava os rascunhos durante o envio e não perde nada digitado depois", async () => {
    let finish: (value: OnCallShift[]) => void = () => {};
    vi.mocked(api.createOnCallShifts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const store = useEmergencyStore();
    store.addDraft();
    fillDraft(store, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");
    const { key } = store.drafts[0];

    const saving = store.saveDrafts();
    store.updateDraft(key, "ends_at", "2026-11-21T14:00");
    store.addDraft();
    store.removeDraft(key);

    expect(store.drafts).toHaveLength(1);
    expect(store.drafts[0].ends_at).toBe("2026-11-21T13:00");

    finish([]);
    await saving;
    expect(api.createOnCallShifts).toHaveBeenCalledWith([
      { emergency_contact_id: 1, starts_at: "2026-11-21 07:00", ends_at: "2026-11-21 13:00" },
    ]);
  });

  it("libera os rascunhos quando o envio falha", async () => {
    vi.mocked(api.createOnCallShifts).mockRejectedValue(new Error("offline"));
    const store = useEmergencyStore();
    store.addDraft();
    fillDraft(store, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");

    await store.saveDrafts();
    store.updateDraft(store.drafts[0].key, "ends_at", "2026-11-21T14:00");

    expect(store.drafts[0].ends_at).toBe("2026-11-21T14:00");
  });

  it("carrega contatos, filtra e recalcula as contagens pelo vínculo", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([
      contact(1),
      contact(2, { type: "family", resident_id: 9 }),
    ]);
    const store = useEmergencyStore();

    await store.loadContacts();
    store.typeFilter = "family";
    expect(store.visibleContacts.map(({ id }) => id)).toEqual([2]);

    store.typeFilter = "all";
    store.scopeFilter = "general";
    expect(store.visibleContacts.map(({ id }) => id)).toEqual([1]);
    expect(store.contactCounts.family).toBe(0);
  });

  it("mantém o contato na lista quando a exclusão é recusada", async () => {
    vi.mocked(api.fetchEmergencyContacts).mockResolvedValue([contact(1)]);
    vi.mocked(api.deleteEmergencyContact).mockRejectedValue({
      response: { status: 409, data: { message: "This contact has current or upcoming on-call shifts." } },
    });
    const store = useEmergencyStore();
    await store.loadContacts();

    expect(await store.removeContact(1)).toBe(t("emergency.errors.contactScheduled"));
    expect(store.contacts).toHaveLength(1);
  });

  it("volta uma página quando a última fica vazia", async () => {
    vi.mocked(api.fetchOnCallShifts)
      .mockResolvedValueOnce(page([], 3, 2))
      .mockResolvedValueOnce(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")], 2, 2));
    const store = useEmergencyStore();

    await store.loadShifts(3);

    expect(store.page).toBe(2);
    expect(store.shifts).toHaveLength(1);
  });

  it("ignora resposta antiga quando o filtro muda durante a carga", async () => {
    let resolveOld: (value: ReturnType<typeof page>) => void = () => {};
    vi.mocked(api.fetchOnCallShifts)
      .mockReturnValueOnce(new Promise((resolve) => (resolveOld = resolve)))
      .mockResolvedValueOnce(page([shift(2, "2026-11-22 07:00", "2026-11-22 13:00")]));
    const store = useEmergencyStore();

    const old = store.loadShifts(1);
    await store.loadShifts(1);
    resolveOld(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    await old;

    expect(store.shifts.map(({ id }) => id)).toEqual([2]);
  });

  it("começa a nova linha no fim da anterior", () => {
    const store = useEmergencyStore();
    store.addDraft();
    store.updateDraft(store.drafts[0].key, "ends_at", "2026-11-21T13:00");

    store.addDraft();

    expect(store.drafts[1].starts_at).toBe("2026-11-21T13:00");
  });

  it("não envia a lista com erro no cliente", async () => {
    const store = useEmergencyStore();
    store.addDraft();

    expect(await store.saveDrafts()).toBe(false);
    expect(api.createOnCallShifts).not.toHaveBeenCalled();
    expect(store.draftErrors[store.drafts[0].key].emergency_contact_id).toBe("doctorRequired");
  });

  it("envia a lista inteira de uma vez e recomeça o rascunho", async () => {
    vi.mocked(api.createOnCallShifts).mockResolvedValue([]);
    const store = useEmergencyStore();
    store.addDraft();
    fillDraft(store, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");
    store.addDraft();
    fillDraft(store, 1, 2, "2026-11-21T13:00", "2026-11-21T19:00");

    expect(await store.saveDrafts()).toBe(true);

    expect(api.createOnCallShifts).toHaveBeenCalledWith([
      { emergency_contact_id: 1, starts_at: "2026-11-21 07:00", ends_at: "2026-11-21 13:00" },
      { emergency_contact_id: 2, starts_at: "2026-11-21 13:00", ends_at: "2026-11-21 19:00" },
    ]);
    expect(store.drafts).toHaveLength(1);
    expect(store.drafts[0].emergency_contact_id).toBeNull();
  });

  it("preserva o rascunho e leva o erro para a linha certa", async () => {
    vi.mocked(api.createOnCallShifts).mockRejectedValue({
      response: {
        status: 422,
        data: { errors: { "shifts.1.starts_at": ["This period overlaps another on-call shift."] } },
      },
    });
    const store = useEmergencyStore();
    store.addDraft();
    fillDraft(store, 0, 1, "2026-11-21T07:00", "2026-11-21T13:00");
    store.addDraft();
    fillDraft(store, 1, 2, "2026-11-21T13:00", "2026-11-21T19:00");

    expect(await store.saveDrafts()).toBe(false);

    expect(store.drafts).toHaveLength(2);
    expect(store.drafts[1].emergency_contact_id).toBe(2);
    expect(store.serverDraftErrors[store.drafts[1].key].starts_at).toBe(t("emergency.errors.overlap"));
  });

  it("mostra intervalos entre plantões salvos e rascunhos válidos", async () => {
    vi.mocked(api.fetchOnCallShifts).mockResolvedValue(page([shift(1, "2026-11-21 07:00", "2026-11-21 13:00")]));
    const store = useEmergencyStore();
    await store.loadShifts(1);
    store.addDraft();
    fillDraft(store, 0, 1, "2026-11-21T15:00", "2026-11-21T19:00");

    expect(store.coverageGaps).toEqual([{ starts_at: "2026-11-21 13:00", ends_at: "2026-11-21 15:00" }]);
  });
});
