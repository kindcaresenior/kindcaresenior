<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <h2 class="title-md text-on-surface">Evoluções de Enfermagem</h2>
      <button
        v-if="canWrite"
        class="btn-primary !min-h-0 !py-2 !px-3 text-sm"
        data-test="btn-add-nursing-note"
        @click="openCreate"
      >
        Nova evolução
      </button>
    </div>

    <section v-if="loading" aria-busy="true">
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-3" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-3" />
    </section>

    <section
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="notes-error"
    >
      {{ error }}
    </section>

    <template v-else>
      <form
        v-if="editing"
        @submit.prevent="onSubmit"
        class="card mb-4 p-4 space-y-4"
        data-test="note-form"
      >
        <div class="form-group">
          <label class="field-label" for="note-text">Evolução</label>
          <textarea
            id="note-text"
            v-model="form.note"
            class="field"
            rows="3"
            required
          />
        </div>

        <div class="form-group">
          <label class="field-label" for="note-shift">Turno</label>
          <select id="note-shift" v-model="form.shift" class="field" required>
            <option value="morning">Manhã</option>
            <option value="afternoon">Tarde</option>
            <option value="night">Noite</option>
          </select>
        </div>

        <div class="form-group">
          <label class="field-label" for="note-recorded">Data e hora do registro</label>
          <input
            id="note-recorded"
            v-model="form.recorded_at"
            type="datetime-local"
            class="field"
            required
          />
        </div>

        <footer class="flex gap-3 justify-end">
          <button type="submit" class="btn-primary" :disabled="loading">Salvar</button>
          <button type="button" class="btn-secondary" @click="cancelEdit">Cancelar</button>
        </footer>
      </form>

      <ul v-if="notes.length" class="space-y-2">
        <li
          v-for="note in notes"
          :key="note.id"
          class="card p-4"
          data-test="nursing-note-item"
        >
          <div class="flex items-start justify-between gap-4">
            <div class="flex-1">
              <p class="body-sm text-on-surface-variant">
                <span class="font-semibold">{{ shiftLabel(note.shift) }}</span>
                · {{ formatDate(note.recorded_at) }}
              </p>
              <p class="body-md text-on-surface mt-2 whitespace-pre-wrap">
                {{ note.note }}
              </p>
            </div>
            <div v-if="canManage" class="flex flex-col gap-2">
              <button
                class="btn-secondary !min-h-0 !py-2 !px-3 text-sm"
                data-test="btn-edit-note"
                @click="openEdit(note)"
              >
                Editar
              </button>
              <button
                class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm"
                data-test="btn-remove-note"
                @click="onRemove(note.id)"
              >
                Excluir
              </button>
            </div>
          </div>
        </li>
      </ul>

      <p v-else class="body-md text-on-surface-variant">
        Nenhuma evolução registrada.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import { useNursingNotesStore } from "../../../nursing-notes/store";
import type { NursingNote } from "../../../nursing-notes/api";
import { usePermission } from "../../../../shared/composables/usePermission";
import { formatDate } from "../../../../shared/utils";

const props = defineProps<{ residentId: number }>();

const { hasRole } = usePermission();
const store = useNursingNotesStore();
const { notes, loading, error } = storeToRefs(store);

const canWrite = computed(() => hasRole(["admin", "nurse", "caregiver"]));
const canManage = computed(() => hasRole(["admin", "nurse"]));

const editing = ref(false);
const editingId = ref<number | null>(null);
const form = reactive({
  note: "",
  shift: "morning",
  recorded_at: "",
});

const shiftLabel = (shift: string) => {
  switch (shift) {
    case "morning":
      return "Manhã";
    case "afternoon":
      return "Tarde";
    case "night":
      return "Noite";
    default:
      return shift;
  }
};

onMounted(() => {
  store.loadAll(props.residentId);
});

const openCreate = () => {
  editingId.value = null;
  form.note = "";
  form.shift = "morning";
  form.recorded_at = nowLocal();
  editing.value = true;
};

const openEdit = (note: NursingNote) => {
  editingId.value = note.id;
  form.note = note.note;
  form.shift = note.shift;
  form.recorded_at = toLocalDateTime(note.recorded_at);
  editing.value = true;
};

const cancelEdit = () => {
  editing.value = false;
  editingId.value = null;
};

const nowLocal = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
};

// Converte um datetime ISO (ex.: "2024-01-15T08:00:00.000000Z") para o
// formato local "YYYY-MM-DDTHH:mm" esperado pelo input datetime-local,
// preservando o horário original em vez de truncá-lo.
const toLocalDateTime = (value: string): string => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
};

// Converte o valor "YYYY-MM-DDTHH:mm" (hora local) para datetime com fuso
// (ISO), que o backend persiste como datetime.
const toIso = (value: string): string => {
  if (!value) return "";
  return new Date(value).toISOString();
};

const onSubmit = async () => {
  const payload = {
    note: form.note,
    shift: form.shift,
    recorded_at: toIso(form.recorded_at),
  };
  try {
    if (editingId.value) {
      await store.update(props.residentId, editingId.value, payload);
    } else {
      await store.create(props.residentId, payload);
    }
    cancelEdit();
  } catch {
    // erro refletido em error
  }
};

const onRemove = async (noteId: number) => {
  if (!window.confirm("Excluir esta evolução?")) return;
  try {
    await store.remove(props.residentId, noteId);
  } catch {
    // erro refletido em error
  }
};
</script>