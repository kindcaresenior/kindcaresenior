<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <h2 class="title-md text-on-surface">Alergias</h2>
      <button
        v-if="canWrite"
        class="btn-primary !min-h-0 !py-2 !px-3 text-sm"
        data-test="btn-add-allergy"
        @click="showForm = !showForm"
      >
        Adicionar alergia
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
      data-test="allergies-error"
    >
      {{ error }}
    </section>

    <template v-else>
      <form
        v-if="showForm && canWrite"
        @submit.prevent="onSubmit"
        class="card mb-4 p-4 space-y-4"
        data-test="allergy-form"
      >
        <div class="form-group">
          <label class="field-label" for="allergy-name">Alergia</label>
          <input
            id="allergy-name"
            v-model="form.name"
            type="text"
            list="allergy-catalog"
            class="field"
            placeholder="Ex.: Dipirona, Amendoim, Pólen..."
            required
          />
          <datalist id="allergy-catalog">
            <option v-for="item in catalog" :key="item" :value="item" />
          </datalist>
        </div>

        <div class="form-group">
          <label class="field-label" for="allergy-severity">Severidade</label>
          <select id="allergy-severity" v-model="form.severity" class="field" required>
            <option value="mild">Leve</option>
            <option value="moderate">Moderada</option>
            <option value="severe">Grave</option>
          </select>
        </div>

        <div class="form-group">
          <label class="field-label" for="allergy-notes">Observação</label>
          <input id="allergy-notes" v-model="form.notes" type="text" class="field" />
        </div>

        <footer class="flex gap-3 justify-end">
          <button type="submit" class="btn-primary" :disabled="loading">Salvar</button>
          <button type="button" class="btn-secondary" @click="showForm = false">
            Cancelar
          </button>
        </footer>
      </form>

      <ul v-if="allergies.length" class="space-y-2">
        <li
          v-for="allergy in allergies"
          :key="allergy.id"
          class="card p-4 flex items-center justify-between"
          data-test="allergy-item"
        >
          <div>
            <p class="body-md text-on-surface">{{ allergy.name }}</p>
            <p class="body-sm text-on-surface-variant">
              {{ severityLabel(allergy.severity) }}
              <span v-if="allergy.notes"> · {{ allergy.notes }}</span>
            </p>
          </div>
          <button
            v-if="canWrite"
            class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm"
            data-test="btn-remove-allergy"
            @click="onRemove(allergy.id)"
          >
            Remover
          </button>
        </li>
      </ul>

      <p v-else class="body-md text-on-surface-variant">
        Nenhuma alergia registrada.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import { useAllergiesStore } from "../../../allergies/store";
import { usePermission } from "../../../../shared/composables/usePermission";

const props = defineProps<{ residentId: number }>();

const { hasRole } = usePermission();
const store = useAllergiesStore();
const { allergies, loading, error } = storeToRefs(store);

const canWrite = computed(() => hasRole(["admin", "nurse"]));

const showForm = ref(false);
const form = reactive({ name: "", severity: "mild", notes: "" });

const catalog = [
  "Dipirona",
  "Penicilina",
  "Amendoim",
  "Leite",
  "Glúten",
  "Pólen",
  "Látex",
  "Frutos do mar",
];

const severityLabel = (severity: string | null) => {
  switch (severity) {
    case "mild":
      return "Leve";
    case "moderate":
      return "Moderada";
    case "severe":
      return "Grave";
    default:
      return "—";
  }
};

onMounted(() => {
  store.loadAll(props.residentId);
});

const onSubmit = async () => {
  try {
    await store.add(props.residentId, {
      name: form.name,
      severity: form.severity,
      notes: form.notes || null,
    });
    form.name = "";
    form.notes = "";
    form.severity = "mild";
    showForm.value = false;
  } catch {
    // erro refletido em error
  }
};

const onRemove = async (allergyId: number) => {
  if (!window.confirm("Remover esta alergia?")) return;
  try {
    await store.remove(props.residentId, allergyId);
  } catch {
    // erro refletido em error
  }
};
</script>