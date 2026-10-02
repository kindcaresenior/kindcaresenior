<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { usePermission } from "@/shared/composables/usePermission";
import { useTranslator } from "@/i18n";
import { useFacilitiesStore } from "../store";

const router = useRouter();
const store = useFacilitiesStore();
const { isAdmin } = usePermission();
const { t, te } = useTranslator();

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `facilities.status.${status}`;
  return te(key) ? t(key) : status;
}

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
    <section class="facility-list w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 class="headline-md text-on-surface">
            {{ t("facilities.list.title") }}
          </h1>
          <p class="body-md text-on-surface-variant mt-1">
            {{ t("facilities.list.subtitle") }}
          </p>
        </div>
        <button v-if="isAdmin" class="btn-primary w-full sm:w-auto" data-test="new-facility" @click="router.push('/instituicoes/nova')">
          {{ t("facilities.list.new") }}
        </button>
      </div>

      <p v-if="store.loading" class="body-md text-on-surface-variant">
        {{ t("facilities.list.loading") }}
      </p>

      <div v-else>
        <!-- Mobile Cards List (< 768px) -->
        <div class="space-y-3 md:hidden" data-test="facility-cards">
          <div
            v-for="facility in store.items"
            :key="facility.id"
            data-test="facility-card"
            class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 space-y-3"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="body-md font-bold text-on-surface">{{ facility.name }}</p>
                <p class="body-sm text-on-surface-variant">{{ facility.city }}, {{ facility.state }}</p>
              </div>
              <span :class="facility.status === 'active' ? 'badge badge-success' : 'badge badge-muted'">
                {{ statusLabel(facility.status) }}
              </span>
            </div>

            <div v-if="isAdmin" class="pt-2 border-t border-outline-variant/30 flex items-center justify-end gap-2">
              <button :data-test="`edit-facility-card-${facility.id}`" class="btn-secondary !min-h-0 !py-1.5 !px-3 text-xs" @click="editFacility(facility.id)">
                {{ t("facilities.list.actions.edit") }}
              </button>
              <button :data-test="`delete-facility-card-${facility.id}`" class="btn-tertiary !min-h-0 !py-1.5 !px-3 text-xs" @click="removeFacility(facility.id)">
                {{ t("facilities.list.actions.delete") }}
              </button>
            </div>
          </div>
        </div>

        <!-- Desktop Table (>= 768px) -->
        <div class="hidden md:block card overflow-x-auto">
          <table data-test="facility-table" class="w-full text-left border-collapse">
            <thead>
              <tr class="text-on-surface-variant body-sm uppercase">
                <th class="px-4 py-3 font-semibold">
                  {{ t("facilities.list.table.name") }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ t("facilities.list.table.city") }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ t("facilities.list.table.state") }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ t("facilities.list.table.status") }}
                </th>
                <th v-if="isAdmin" class="px-4 py-3 font-semibold text-right">
                  {{ t("facilities.list.table.actions") }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="facility in store.items" :key="facility.id" data-test="facility-row" class="border-t border-outline-variant">
                <td class="px-4 py-4 body-md text-on-surface">{{ facility.name }}</td>
                <td class="px-4 py-4 body-md text-on-surface-variant">{{ facility.city }}</td>
                <td class="px-4 py-4 body-md text-on-surface-variant">{{ facility.state }}</td>
                <td class="px-4 py-4 body-md">
                  <span :class="facility.status === 'active' ? 'badge badge-success' : 'badge badge-muted'">
                    {{ statusLabel(facility.status) }}
                  </span>
                </td>
                <td v-if="isAdmin" class="px-4 py-4 text-right whitespace-nowrap">
                  <button :data-test="`edit-facility-${facility.id}`" class="btn-secondary !min-h-0 !py-2 !px-3 text-sm" @click="editFacility(facility.id)">
                    {{ t("facilities.list.actions.edit") }}
                  </button>
                  <button :data-test="`delete-facility-${facility.id}`" class="btn-tertiary !min-h-0 !py-2 !px-3 text-sm" @click="removeFacility(facility.id)">
                    {{ t("facilities.list.actions.delete") }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </template>
