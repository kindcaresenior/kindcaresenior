import { ref } from "vue";
import { defineStore } from "pinia";
import {
  createNursingNote,
  deleteNursingNote,
  listNursingNotes,
  updateNursingNote,
  type NursingNote,
  type NursingNotePayload,
} from "./api";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { createRequestScope } from "@/shared/request-scope";

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useNursingNotesStore = defineStore("nursingNotes", () => {
  const notes = ref<NursingNote[]>([]);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  const page = ref(1);
  const lastPage = ref(1);
  const total = ref(0);
  const selectedDate = ref<string | undefined>(undefined);
  const scope = createRequestScope();
  const residentId = scope.entityId;
  const setResident = (id: number) => {
    if (!scope.activate(id)) return;
    notes.value = [];
    selectedDate.value = undefined;
    page.value = 1;
    lastPage.value = 1;
    total.value = 0;
    loadingMore.value = false;
    error.value = null;
    loading.value = true;
  };

  const loadAll = async (id: number, date?: string) => {
    setResident(id);
    selectedDate.value = date;
    const current = scope.beginRead();
    loadingMore.value = false;
    loading.value = true;
    error.value = null;
    try {
      const result = date ? await listNursingNotes(id, 1, date) : await listNursingNotes(id, 1);
      if (!current()) return;
      notes.value = result.items;
      page.value = result.meta.currentPage;
      lastPage.value = result.meta.lastPage;
      total.value = result.meta.total;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.loadError");
    } finally {
      if (current()) loading.value = false;
    }
  };

  const loadMore = async () => {
    if (residentId.value === null) return;
    if (loading.value || loadingMore.value || page.value >= lastPage.value) return;
    const current = scope.beginRead();
    const id = residentId.value;
    loadingMore.value = true;
    try {
      const result = selectedDate.value
        ? await listNursingNotes(id, page.value + 1, selectedDate.value)
        : await listNursingNotes(id, page.value + 1);
      if (!current()) return;
      notes.value = [...notes.value, ...result.items];
      page.value = result.meta.currentPage;
      lastPage.value = result.meta.lastPage;
      total.value = result.meta.total;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.loadError");
    } finally {
      if (current()) loadingMore.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const operation = (id: number) => {
    if (residentId.value === null) setResident(id);
    const snapshot = scope.snapshot();
    return () => snapshot() && residentId.value === id;
  };

  const create = async (id: number, payload: NursingNotePayload) => {
    const current = operation(id);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      const note = await createNursingNote(id, payload);
      if (current()) {
        notes.value.unshift(note);
        total.value += 1;
      }
      return note;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.createError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const update = async (id: number, noteId: number, payload: NursingNotePayload) => {
    const current = operation(id);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      const note = await updateNursingNote(id, noteId, payload);
      const index = notes.value.findIndex((n) => n.id === noteId);
      if (current() && index !== -1) {
        notes.value[index] = note;
      }
      return note;
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.updateError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  const remove = async (id: number, noteId: number) => {
    const current = operation(id);
    if (!current()) throw new Error("Resident changed");
    loading.value = true;
    error.value = null;
    try {
      await deleteNursingNote(id, noteId);
      if (current()) {
        notes.value = notes.value.filter((n) => n.id !== noteId);
        total.value = Math.max(0, total.value - 1);
      }
    } catch (e) {
      if (current()) error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.deleteError");
      throw e;
    } finally {
      if (current()) loading.value = false;
    }
  };

  return {
    notes,
    loading,
    loadingMore,
    error,
    page,
    lastPage,
    total,
    residentId,
    selectedDate,
    setResident,
    loadAll,
    loadMore,
    clearError,
    create,
    update,
    remove,
  };
});
