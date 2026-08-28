<template>
  <div class="resident-list-view px-6 py-10">
    <header class="flex items-center justify-between mb-6">
      <h1 class="headline-md text-on-surface">Residentes</h1>

      <router-link
        v-if="canCreate"
        to="/residentes/novo"
        class="btn-primary"
        data-test="btn-new-resident"
      >
        Novo residente
      </router-link>
    </header>

    <section v-if="loading" aria-busy="true">
      <div
        v-for="i in 3"
        :key="i"
        class="h-12 bg-surface-container-high rounded animate-pulse mb-3"
      />
    </section>

    <section
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      {{ error }}
    </section>

    <div v-else class="card overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="text-on-surface-variant body-sm uppercase">
            <th class="px-4 py-3 font-semibold">Nome</th>
            <th class="px-4 py-3 font-semibold">Nascimento</th>
            <th class="px-4 py-3 font-semibold">Quarto</th>
            <th class="px-4 py-3 font-semibold">Status</th>
            <th class="px-4 py-3 font-semibold text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="resident in residents" :key="resident.id" class="border-t border-outline-variant">
            <td class="px-4 py-4 body-md text-on-surface">
              <router-link
                :to="{ name: 'resident-detail', params: { id: resident.id } }"
                class="hover:underline"
              >
                {{ resident.name }}
              </router-link>
            </td>
            <td class="px-4 py-4 body-md text-on-surface-variant">{{ formatDate(resident.birth_date) }}</td>
            <td class="px-4 py-4 body-md text-on-surface-variant">{{ resident.room || "—" }}</td>
            <td class="px-4 py-4 body-md">
              <span :class="statusClass(resident.status)" :title="resident.status">
                {{ statusLabel(resident.status) }}
              </span>
            </td>
            <td class="px-4 py-4 text-right whitespace-nowrap">
              <template v-if="canEdit">
                <router-link
                  :to="{ name: 'resident-edit', params: { id: resident.id } }"
                  class="btn-secondary !min-h-0 !py-2 !px-3 text-sm mr-2"
                  :title=" 'Editar ' + resident.name"
                >
                  Editar
                </router-link>

                <button
                  @click="deleteResident(resident.id)"
                  class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm"
                  :title=" 'Excluir ' + resident.name"
                >
                  Excluir
                </button>
              </template>

              <span v-else class="body-sm text-on-surface-variant">Visualizar</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="!loading && !error && pagination.total > pagination.per_page"
      class="body-sm text-on-surface-variant text-center mt-4"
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

const canCreate = computed(() => hasRole(["admin", "nurse"]));
const canEdit = computed(() => hasRole(["admin", "nurse"]));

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