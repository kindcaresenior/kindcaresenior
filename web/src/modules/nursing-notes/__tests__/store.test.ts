import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const listNursingNotes = vi.fn();
const createNursingNote = vi.fn();
const updateNursingNote = vi.fn();
const deleteNursingNote = vi.fn();

vi.mock("../api", () => ({
  listNursingNotes: (...args: unknown[]) => listNursingNotes(...args),
  createNursingNote: (...args: unknown[]) => createNursingNote(...args),
  updateNursingNote: (...args: unknown[]) => updateNursingNote(...args),
  deleteNursingNote: (...args: unknown[]) => deleteNursingNote(...args),
}));

import { useNursingNotesStore } from "../store";

describe("useNursingNotesStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listNursingNotes.mockReset();
    createNursingNote.mockReset();
    updateNursingNote.mockReset();
    deleteNursingNote.mockReset();
  });

  it("loadAll populates notes from API", async () => {
    const store = useNursingNotesStore();
    listNursingNotes.mockResolvedValue({
      items: [
        {
          id: 1,
          resident_id: 1,
          author_id: 1,
          note: "Paciente estável",
          shift: "morning",
          recorded_at: "2024-01-15T08:00:00Z",
          created_at: "2024-01-15T08:00:00Z",
          updated_at: "2024-01-15T08:00:00Z",
        },
      ],
      meta: { currentPage: 1, lastPage: 1, total: 1 },
    });

    await store.loadAll(1);
    expect(store.notes).toHaveLength(1);
    expect(store.notes[0].note).toBe("Paciente estável");
    expect(store.loading).toBe(false);
    expect(store.page).toBe(1);
    expect(store.lastPage).toBe(1);
  });

  it("loadMore appends the next page", async () => {
    const store = useNursingNotesStore();
    listNursingNotes.mockResolvedValueOnce({
      items: [
        {
          id: 2,
          resident_id: 1,
          author_id: 1,
          note: "Nota page 1",
          shift: "morning",
          recorded_at: "2024-01-16T08:00:00Z",
          created_at: "",
          updated_at: "",
        },
      ],
      meta: { currentPage: 1, lastPage: 2, total: 2 },
    });

    await store.loadAll(1);
    expect(store.notes).toHaveLength(1);
    expect(store.lastPage).toBe(2);

    listNursingNotes.mockResolvedValueOnce({
      items: [
        {
          id: 1,
          resident_id: 1,
          author_id: 1,
          note: "Nota page 2",
          shift: "night",
          recorded_at: "2024-01-15T08:00:00Z",
          created_at: "",
          updated_at: "",
        },
      ],
      meta: { currentPage: 2, lastPage: 2, total: 2 },
    });

    await store.loadMore();
    expect(store.notes).toHaveLength(2);
    expect(store.page).toBe(2);
    expect(listNursingNotes).toHaveBeenCalledWith(1, 2);
  });

  it("keeps the selected date on additional pages and resets it on a new filter", async () => {
    const store = useNursingNotesStore();
    listNursingNotes.mockResolvedValueOnce({ items: [], meta: { currentPage: 1, lastPage: 2, total: 16 } });
    listNursingNotes.mockResolvedValueOnce({ items: [], meta: { currentPage: 2, lastPage: 2, total: 16 } });
    await store.loadAll(1, "2026-06-10");
    await store.loadMore();
    expect(listNursingNotes).toHaveBeenNthCalledWith(1, 1, 1, "2026-06-10");
    expect(listNursingNotes).toHaveBeenNthCalledWith(2, 1, 2, "2026-06-10");
    listNursingNotes.mockResolvedValueOnce({ items: [], meta: { currentPage: 1, lastPage: 1, total: 0 } });
    await store.loadAll(1, "2026-06-11");
    expect(store.page).toBe(1);
    expect(store.selectedDate).toBe("2026-06-11");
  });

  it("discards a stale response from the previous date", async () => {
    const store = useNursingNotesStore();
    let resolveOld!: (value: unknown) => void;
    listNursingNotes.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    listNursingNotes.mockResolvedValueOnce({ items: [{ id: 2 }], meta: { currentPage: 1, lastPage: 1, total: 1 } });
    const old = store.loadAll(1, "2026-06-10");
    await store.loadAll(1, "2026-06-11");
    resolveOld({ items: [{ id: 1 }], meta: { currentPage: 1, lastPage: 1, total: 1 } });
    await old;
    expect(store.notes.map((note) => note.id)).toEqual([2]);
    expect(store.selectedDate).toBe("2026-06-11");
  });

  it("discards an earlier date's pending next page after changing the date", async () => {
    const store = useNursingNotesStore();
    listNursingNotes.mockResolvedValueOnce({ items: [{ id: 1 }], meta: { currentPage: 1, lastPage: 2, total: 16 } });
    await store.loadAll(1, "2026-06-10");
    let resolvePage!: (value: unknown) => void;
    listNursingNotes.mockImplementationOnce(() => new Promise((resolve) => { resolvePage = resolve; }));
    listNursingNotes.mockResolvedValueOnce({ items: [{ id: 2 }], meta: { currentPage: 1, lastPage: 1, total: 1 } });
    const oldPage = store.loadMore();
    await store.loadAll(1, "2026-06-11");
    resolvePage({ items: [{ id: 3 }], meta: { currentPage: 2, lastPage: 2, total: 16 } });
    await oldPage;
    expect(store.notes.map((note) => note.id)).toEqual([2]);
    expect(store.loadingMore).toBe(false);
    expect(store.selectedDate).toBe("2026-06-11");
  });

  it("loadMore is a no-op when already on the last page", async () => {
    const store = useNursingNotesStore();
    listNursingNotes.mockResolvedValue({
      items: [],
      meta: { currentPage: 1, lastPage: 1, total: 0 },
    });

    await store.loadAll(1);
    listNursingNotes.mockClear();
    await store.loadMore();
    expect(listNursingNotes).not.toHaveBeenCalled();
  });

  it("create unshifts new note", async () => {
    const store = useNursingNotesStore();
    createNursingNote.mockResolvedValue({
      id: 2,
      resident_id: 1,
      author_id: 1,
      note: "Paciente com febre",
      shift: "afternoon",
      recorded_at: "2024-01-15T14:00:00Z",
      created_at: "2024-01-15T14:00:00Z",
      updated_at: "2024-01-15T14:00:00Z",
    });

    await store.create(1, { note: "Paciente com febre", shift: "afternoon", recorded_at: "2024-01-15T14:00:00Z" });
    expect(store.notes).toHaveLength(1);
    expect(store.notes[0].note).toBe("Paciente com febre");
  });

  it("update replaces note in state", async () => {
    const store = useNursingNotesStore();
    store.setResident(1);
    store.notes = [
      { id: 1, resident_id: 1, author_id: 1, note: "Antiga", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", created_at: "", updated_at: "" },
    ];
    updateNursingNote.mockResolvedValue({
      id: 1,
      resident_id: 1,
      author_id: 1,
      note: "Atualizada",
      shift: "morning",
      recorded_at: "2024-01-15T08:00:00Z",
      created_at: "2024-01-15T08:00:00Z",
      updated_at: "2024-01-15T09:00:00Z",
    });

    await store.update(1, 1, { note: "Atualizada", shift: "morning", recorded_at: "2024-01-15T08:00:00Z" });
    expect(store.notes[0].note).toBe("Atualizada");
  });

  it("remove filters out the note", async () => {
    const store = useNursingNotesStore();
    store.setResident(1);
    store.notes = [
      { id: 1, resident_id: 1, author_id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", created_at: "", updated_at: "" },
    ];
    deleteNursingNote.mockResolvedValue(undefined);

    await store.remove(1, 1);
    expect(store.notes).toHaveLength(0);
  });
});