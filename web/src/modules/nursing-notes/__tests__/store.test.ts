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
    listNursingNotes.mockResolvedValue([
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
    ]);

    await store.loadAll(1);
    expect(store.notes).toHaveLength(1);
    expect(store.notes[0].note).toBe("Paciente estável");
    expect(store.loading).toBe(false);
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
    store.notes = [
      { id: 1, resident_id: 1, author_id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", created_at: "", updated_at: "" },
    ];
    deleteNursingNote.mockResolvedValue(undefined);

    await store.remove(1, 1);
    expect(store.notes).toHaveLength(0);
  });
});