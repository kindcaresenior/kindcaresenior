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

function extractError(e: unknown, fallback: string): string {
  const err = e as {
    response?: { data?: { errors?: Record<string, string[]>; message?: string } };
  };
  if (err.response?.data?.errors) {
    return Object.values(err.response.data.errors).flat(Infinity).join(", ");
  }
  return err.response?.data?.message || fallback;
}

export const useNursingNotesStore = defineStore("nursingNotes", () => {
  const notes = ref<NursingNote[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const loadAll = async (residentId: number) => {
    loading.value = true;
    error.value = null;
    try {
      notes.value = await listNursingNotes(residentId);
    } catch (e) {
      error.value = extractError(e, "Erro ao carregar evoluções de enfermagem");
    } finally {
      loading.value = false;
    }
  };

  const create = async (residentId: number, payload: NursingNotePayload) => {
    loading.value = true;
    error.value = null;
    try {
      const note = await createNursingNote(residentId, payload);
      notes.value.unshift(note);
      return note;
    } catch (e) {
      error.value = extractError(e, "Erro ao criar evolução de enfermagem");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const update = async (
    residentId: number,
    noteId: number,
    payload: NursingNotePayload,
  ) => {
    loading.value = true;
    error.value = null;
    try {
      const note = await updateNursingNote(residentId, noteId, payload);
      const index = notes.value.findIndex((n) => n.id === noteId);
      if (index !== -1) {
        notes.value[index] = note;
      }
      return note;
    } catch (e) {
      error.value = extractError(e, "Erro ao atualizar evolução de enfermagem");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  const remove = async (residentId: number, noteId: number) => {
    loading.value = true;
    error.value = null;
    try {
      await deleteNursingNote(residentId, noteId);
      notes.value = notes.value.filter((n) => n.id !== noteId);
    } catch (e) {
      error.value = extractError(e, "Erro ao excluir evolução de enfermagem");
      throw e;
    } finally {
      loading.value = false;
    }
  };

  return { notes, loading, error, loadAll, create, update, remove };
});