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

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

export const useNursingNotesStore = defineStore("nursingNotes", () => {
  const notes = ref<NursingNote[]>([]);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  const page = ref(1);
  const lastPage = ref(1);
  const total = ref(0);
  const residentId = ref<number | null>(null);

  const loadAll = async (id: number) => {
    residentId.value = id;
    loading.value = true;
    error.value = null;
    try {
      const result = await listNursingNotes(id, 1);
      notes.value = result.items;
      page.value = result.meta.currentPage;
      lastPage.value = result.meta.lastPage;
      total.value = result.meta.total;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.loadError");
    } finally {
      loading.value = false;
    }
  };

  const loadMore = async () => {
    if (residentId.value === null) return;
    if (loading.value || loadingMore.value || page.value >= lastPage.value) return;
    loadingMore.value = true;
    try {
      const result = await listNursingNotes(residentId.value, page.value + 1);
      notes.value = [...notes.value, ...result.items];
      page.value = result.meta.currentPage;
      lastPage.value = result.meta.lastPage;
      total.value = result.meta.total;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.loadError");
    } finally {
      loadingMore.value = false;
    }
  };

  const clearError = () => {
    error.value = null;
  };

  const create = async (id: number, payload: NursingNotePayload) => {
    loading.value = true;
    error.value = null;
    try {
      const note = await createNursingNote(id, payload);
      notes.value.unshift(note);
      total.value += 1;
      return note;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.createError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (id: number, noteId: number, payload: NursingNotePayload) => {
    loading.value = true;
    error.value = null;
    try {
      const note = await updateNursingNote(id, noteId, payload);
      const index = notes.value.findIndex((n) => n.id === noteId);
      if (index !== -1) {
        notes.value[index] = note;
      }
      return note;
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.updateError");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const remove = async (id: number, noteId: number) => {
    loading.value = true;
    error.value = null;
    try {
      await deleteNursingNote(id, noteId);
      notes.value = notes.value.filter((n) => n.id !== noteId);
      total.value = Math.max(0, total.value - 1);
    } catch (e) {
      error.value = extractApiErrorLocalized(translator, e, "nursingNotes.messages.deleteError");
      throw e;
    } finally {
      loading.value = false;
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
    loadAll,
    loadMore,
    clearError,
    create,
    update,
    remove,
  };
});
