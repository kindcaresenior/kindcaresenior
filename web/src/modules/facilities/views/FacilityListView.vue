<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { usePermission } from "../../../shared/composables/usePermission";
import { useFacilitiesStore } from "../store";

const router = useRouter();
const store = useFacilitiesStore();
const { isAdmin } = usePermission();

onMounted(() => {
  store.loadAll();
});

const editFacility = (id: number) => {
  router.push(`/instituicoes/${id}/editar`);
};

const removeFacility = async (id: number) => {
  await store.remove(id);
};
</script>

<template>
  <section class="facility-list">
    <div class="header">
      <h1>Instituições</h1>
      <button v-if="isAdmin" data-test="new-facility" @click="router.push('/instituicoes/nova')">
        Nova instituição
      </button>
    </div>

    <p v-if="store.loading">Carregando...</p>

    <table v-else data-test="facility-table">
      <thead>
        <tr>
          <th>Nome</th>
          <th>Cidade</th>
          <th>UF</th>
          <th>Status</th>
          <th v-if="isAdmin">Ações</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="facility in store.items" :key="facility.id" data-test="facility-row">
          <td>{{ facility.name }}</td>
          <td>{{ facility.city }}</td>
          <td>{{ facility.state }}</td>
          <td>{{ facility.status === "active" ? "Ativa" : "Inativa" }}</td>
          <td v-if="isAdmin">
            <button :data-test="`edit-facility-${facility.id}`" @click="editFacility(facility.id)">
              Editar
            </button>
            <button :data-test="`delete-facility-${facility.id}`" @click="removeFacility(facility.id)">
              Excluir
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
