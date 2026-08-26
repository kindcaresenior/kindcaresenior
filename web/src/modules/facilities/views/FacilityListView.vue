<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { usePermission } from "@/shared/composables/usePermission";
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
    <section class="facility-list px-6 py-10">
      <div class="flex items-center justify-between mb-6">
        <h1 class="headline-md text-on-surface">Instituições</h1>
        <button v-if="isAdmin" class="btn-primary" data-test="new-facility" @click="router.push('/instituicoes/nova')">
          Nova instituição
        </button>
      </div>

      <p v-if="store.loading" class="body-md text-on-surface-variant">Carregando...</p>

      <div v-else class="card overflow-x-auto">
        <table data-test="facility-table" class="w-full text-left border-collapse">
          <thead>
            <tr class="text-on-surface-variant body-sm uppercase">
              <th class="px-4 py-3 font-semibold">Nome</th>
              <th class="px-4 py-3 font-semibold">Cidade</th>
              <th class="px-4 py-3 font-semibold">UF</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th v-if="isAdmin" class="px-4 py-3 font-semibold text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="facility in store.items" :key="facility.id" data-test="facility-row" class="border-t border-outline-variant">
              <td class="px-4 py-4 body-md text-on-surface">{{ facility.name }}</td>
              <td class="px-4 py-4 body-md text-on-surface-variant">{{ facility.city }}</td>
              <td class="px-4 py-4 body-md text-on-surface-variant">{{ facility.state }}</td>
              <td class="px-4 py-4 body-md">
                <span :class="facility.status === 'active' ? 'badge badge-success' : 'badge badge-muted'">
                  {{ facility.status === "active" ? "Ativa" : "Inativa" }}
                </span>
              </td>
              <td v-if="isAdmin" class="px-4 py-4 text-right whitespace-nowrap">
                <button :data-test="`edit-facility-${facility.id}`" class="btn-secondary !min-h-0 !py-2 !px-3 text-sm" @click="editFacility(facility.id)">
                  Editar
                </button>
                <button :data-test="`delete-facility-${facility.id}`" class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm" @click="removeFacility(facility.id)">
                  Excluir
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>
