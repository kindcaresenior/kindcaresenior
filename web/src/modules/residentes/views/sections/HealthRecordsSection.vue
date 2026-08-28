<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <h2 class="title-md text-on-surface">Histórico de Saúde</h2>
      <button
        v-if="canWrite"
        class="btn-primary !min-h-0 !py-2 !px-3 text-sm"
        data-test="btn-add-health-record"
        @click="openCreate"
      >
        Novo registro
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
      data-test="health-error"
    >
      {{ error }}
    </section>

    <template v-else>
      <form
        v-if="editing"
        @submit.prevent="onSubmit"
        class="card mb-4 p-4 space-y-4"
        data-test="health-form"
      >
        <div class="form-group">
          <label class="field-label" for="health-condition">Condição</label>
          <input id="health-condition" v-model="form.condition" type="text" class="field" required />
        </div>

        <div class="form-group">
          <label class="field-label" for="health-description">Descrição</label>
          <input id="health-description" v-model="form.description" type="text" class="field" />
        </div>

        <div class="form-group">
          <label class="field-label" for="health-diagnosed">Data de diagnóstico</label>
          <input id="health-diagnosed" v-model="form.diagnosed_at" type="date" class="field" />
        </div>

        <div class="form-group">
          <label class="field-label" for="health-status">Status</label>
          <select id="health-status" v-model="form.status" class="field">
            <option value="ativo">Ativo</option>
            <option value="resolvido">Resolvido</option>
            <option value="em acompanhamento">Em acompanhamento</option>
          </select>
        </div>

        <footer class="flex gap-3 justify-end">
          <button type="submit" class="btn-primary" :disabled="loading">Salvar</button>
          <button type="button" class="btn-secondary" @click="cancelEdit">Cancelar</button>
        </footer>
      </form>

      <ul v-if="records.length" class="space-y-2">
        <li
          v-for="record in records"
          :key="record.id"
          class="card p-4 flex items-center justify-between"
          data-test="health-record-item"
        >
          <div>
            <p class="body-md text-on-surface">{{ record.condition }}</p>
            <p class="body-sm text-on-surface-variant">
              {{ recordStatusLabel(record.status) }}
              <span v-if="record.diagnosed_at">
                · {{ formatDate(record.diagnosed_at) }}
              </span>
            </p>
          </div>
          <div v-if="canWrite" class="flex gap-2">
            <button
              class="btn-secondary !min-h-0 !py-2 !px-3 text-sm"
              data-test="btn-edit-health-record"
              @click="openEdit(record)"
            >
              Editar
            </button>
            <button
              class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm"
              data-test="btn-remove-health-record"
              @click="onRemove(record.id)"
            >
              Excluir
            </button>
          </div>
        </li>
      </ul>

      <p v-else class="body-md text-on-surface-variant">
        Nenhum registro de saúde.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import { useHealthRecordsStore } from "../../../health-records/store";
import type { HealthRecord } from "../../../health-records/api";
import { usePermission } from "../../../../shared/composables/usePermission";
import { formatDate } from "../../../../shared/utils";

const props = defineProps<{ residentId: number }>();

const { hasRole } = usePermission();
const store = useHealthRecordsStore();
const { records, loading, error } = storeToRefs(store);

const canWrite = computed(() => hasRole(["admin", "nurse"]));

const editing = ref(false);
const editingId = ref<number | null>(null);
const form = reactive({
  condition: "",
  description: "",
  diagnosed_at: "",
  status: "ativo",
});

const recordStatusLabel = (status: string | null) => {
  switch (status) {
    case "ativo":
      return "Ativo";
    case "resolvido":
      return "Resolvido";
    case "em acompanhamento":
      return "Em acompanhamento";
    default:
      return "—";
  }
};

onMounted(() => {
  store.loadAll(props.residentId);
});

const openCreate = () => {
  editingId.value = null;
  form.condition = "";
  form.description = "";
  form.diagnosed_at = "";
  form.status = "ativo";
  editing.value = true;
};

const openEdit = (record: HealthRecord) => {
  editingId.value = record.id;
  form.condition = record.condition;
  form.description = record.description ?? "";
  form.diagnosed_at = record.diagnosed_at ?? "";
  form.status = record.status ?? "ativo";
  editing.value = true;
};

const cancelEdit = () => {
  editing.value = false;
  editingId.value = null;
};

const onSubmit = async () => {
  const payload = {
    condition: form.condition,
    description: form.description || null,
    diagnosed_at: form.diagnosed_at || null,
    status: form.status,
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

const onRemove = async (recordId: number) => {
  if (!window.confirm("Excluir este registro de saúde?")) return;
  try {
    await store.remove(props.residentId, recordId);
  } catch {
    // erro refletido em error
  }
};
</script>