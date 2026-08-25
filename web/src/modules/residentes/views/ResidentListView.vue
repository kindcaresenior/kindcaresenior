<template>
  <div class="resident-list-view">
    <header class="page-header">
      <h1>Residentes</h1>

      <template v-if="canCreate">
        <router-link
          to="/residentes/novo"
          class="btn btn-primary"
          data-test="btn-new-resident"
        >
          <i data-feather="plus" class="me-2" />
          Novo residente
        </router-link>
      </template>
    </header>

    <section v-if="loading" class="loading-state">
      <div
        v-for="i in 3"
        :key="i"
        class="skeleton-row"
        style="width: 100%; margin-bottom: 0.75rem; aspect-ratio: 1 / 0.8;"
      />
    </section>

    <section
      v-else-if="error"
      class="error-state"
    >
      <p class="error-message">
        <i data-feather="alert-circle" class="me-2" />
        {{ error }}
      </p>
    </section>

    <table v-else class="data-table">
      <thead>
        <tr>
          <th>Nome</th>
          <th>Nascimento</th>
          <th>Quarto</th>
          <th>Status</th>
          <th>Ações</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="resident in residents" :key="resident.id">
          <td class="td-name">{{ resident.name }}</td>
          <td>{{ formatDate(resident.birth_date) }}</td>
          <td>{{ resident.room || "—" }}</td>
          <td>
            <span
              :class="statusClass(resident.status)"
              :title="resident.status"
            >
              {{ statusLabel(resident.status) }}
            </span>
          </td>
          <td>
            <template v-if="canEdit">
              <router-link
                :to="{ name: 'resident-edit', params: { id: resident.id } }"
                class="action-link edit"
                :title=" 'Editar ' + resident.name"
              >
                <i data-feather="edit" class="me-1" />
                Editar
              </router-link>

              <button
                @click="deleteResident(resident.id)"
                class="action-link delete"
                :title=" 'Excluir ' + resident.name"
              >
                <i data-feather="trash-2" class="me-1" />
                Excluir
              </button>
            </template>

            <template v-else>
              <span class="action-link disabled">Visualizar</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>

    <div
      v-if="pagination.total > pagination.per_page"
      class="pagination-footer"
      style="margin-top: 1rem; text-align: center;"
    >
      Página {{ pagination.page }} de {{ pagination.last_page }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { storeToRefs } from "pinia";
import { useResidentsStore } from "../store";
import { usePermission } from "../../../shared/composables/usePermission";

import { formatDate, statusLabel, statusClass } from "../../../shared/utils";

const { hasRole } = usePermission();
const store = useResidentsStore();

onMounted(() => {
  store.loadAll();
});

const canCreate = computed(() => hasRole(["admin", "enfermeiro"]));
const canEdit = computed(() => hasRole(["admin", "enfermeiro"]));

const { residents, pagination, loading, error } = storeToRefs(store);

const deleteResident = async (id: number) => {
  const confirmed = window.confirm(
    "Tem certeza que deseja excluir este residente?"
  );
  if (!confirmed) return;

  try {
    await store.remove(id);
  } catch (e: any) {
    alert(e.message || "Erro ao excluir residente");
  }
};

// Watch for error changes
watch(
  () => error.value,
  (newError) => {
    if (newError) {
      const event = new CustomEvent("error-shown", { detail: { message: newError } });
      document.dispatchEvent(event);
    }
  }
);
</script>

<style scoped>
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background-color: #0066cc;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.875rem;
  cursor: pointer;
}

.loading-state {
  min-height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.skeleton-row {
  width: 100%;
  height: 1.25rem;
  background: #e0e0e0;
  border-radius: 4px;
  margin-bottom: 0.75rem;
}

.error-state {
  padding: 2rem;
  color: #dc3545;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th,
.data-table td {
  padding: 0.75rem;
  border-bottom: 1px solid #dee2e6;
  text-align: left;
}

.data-table th {
  font-size: 0.875rem;
  color: #6c757d;
  text-transform: uppercase;
}

.data-table td .status-badge {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  border-radius: 4px;
}

.action-link {
  color: #0066cc;
  text-decoration: none;
  font-size: 0.875rem;
}

.action-link.disabled {
  color: #6c757d;
  pointer-events: none;
}

.status-badge.admin {
  background-color: #ffd8d8;
  color: #c00;
}

.status-badge.nurse {
  background-color: #d8d8ff;
  color: #303;

}

.status-badge.caregiver {
  background-color: #e6e6e6;
  color: #666;
}

.status-badge.familiar {
  background-color: #f0e68c;
  color: #333;
}

.pagination-footer {
  font-size: 0.875rem;
  color: #6c757d;
}
</style>