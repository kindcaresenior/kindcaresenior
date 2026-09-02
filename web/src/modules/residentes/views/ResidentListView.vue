<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";
import { useResidentsStore } from "../store";
import { usePermission } from "@/shared/composables/usePermission";
import ResidentCard from "../components/ResidentCard.vue";
import ResidentEmptyState from "../components/ResidentEmptyState.vue";

const router = useRouter();
const { hasRole } = usePermission();
const store = useResidentsStore();
const { residents, pagination, loading, error } = storeToRefs(store);

const searchTerm = ref("");
const statusFilter = ref("");
const careStatusFilter = ref("");
const showFilters = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | null = null;

const hasTopbarTarget = ref(false);
const hasTopbarMobileTarget = ref(false);
const checkTopbarTargets = () => {
  hasTopbarTarget.value = !!document.getElementById("topbar-search-target");
  hasTopbarMobileTarget.value = !!document.getElementById("topbar-search-target-mobile");
};

const canAddResident = computed(() => hasRole(["admin", "nurse"]));

// Calcula a quantidade de filtros ativos para exibir na badge
const activeFiltersCount = computed(() => {
  let count = 0;
  if (statusFilter.value) count++;
  if (careStatusFilter.value) count++;
  return count;
});

const clearFilters = () => {
  statusFilter.value = "";
  careStatusFilter.value = "";
};

const applyFilters = (page = 1) => {
  store.loadAll(page, searchTerm.value || undefined, {
    status: statusFilter.value || undefined,
    care_status: careStatusFilter.value || undefined,
  });
};

onMounted(() => {
  checkTopbarTargets();
  store.loadAll();
});

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch(searchTerm, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => applyFilters(), 400);
});

watch([statusFilter, careStatusFilter], () => {
  applyFilters();
});
</script>

<template>
  <!-- Teleport para Desktop -->
  <Teleport :disabled="!hasTopbarTarget" to="#topbar-search-target">
    <div class="relative group w-full">
      <span
        class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors pointer-events-none"
      >
        search
      </span>
      <input
        v-model="searchTerm"
        type="text"
        placeholder="Buscar residente..."
        class="w-full bg-surface-container-low border border-outline-variant/50 rounded-full py-2 pl-10 pr-10 text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all shadow-sm"
        data-test="search-input-desktop"
      />
      <button
        v-if="searchTerm"
        type="button"
        class="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
        @click="searchTerm = ''"
      >
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    </div>
  </Teleport>

  <!-- Teleport para Mobile -->
  <Teleport :disabled="!hasTopbarMobileTarget" to="#topbar-search-target-mobile">
    <div class="relative group w-full">
      <span
        class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors pointer-events-none"
      >
        search
      </span>
      <input
        v-model="searchTerm"
        type="text"
        placeholder="Buscar residente..."
        class="w-full bg-surface-container-low border border-outline-variant/50 rounded-full py-2 pl-10 pr-10 text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all shadow-sm"
        data-test="search-input-mobile"
        autofocus
      />
      <button
        v-if="searchTerm"
        type="button"
        class="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
        @click="searchTerm = ''"
      >
        <span class="material-symbols-outlined text-[18px]">close</span>
      </button>
    </div>
  </Teleport>

  <section class="p-4 md:p-8">
    <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="headline-lg text-on-surface tracking-tight">Listagem de Residentes</h1>
        <p class="text-body-md text-on-surface-variant mt-1">
          Gerencie os perfis e prontuários ativos na instituição.
        </p>
      </div>

      <div class="flex items-center gap-3 w-full sm:w-auto">
        <!-- Botão para Alternar a Exibição dos Filtros -->
        <button
          type="button"
          class="flex items-center gap-2 px-4 h-12 rounded-lg border border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label text-label-md transition-colors relative"
          :class="{ 'border-primary text-primary font-bold': activeFiltersCount > 0 }"
          @click="showFilters = !showFilters"
        >
          <span class="material-symbols-outlined">filter_list</span>
          <span>Filtros</span>

          <!-- Badge com a contagem de filtros ativos -->
          <span
            v-if="activeFiltersCount > 0"
            class="ml-1 bg-primary text-on-primary rounded-full w-5 h-5 text-xs flex items-center justify-center font-bold"
          >
            {{ activeFiltersCount }}
          </span>
        </button>

        <router-link
          v-if="canAddResident"
          to="/residentes/novo"
          class="btn-primary justify-center h-12 whitespace-nowrap flex-1 sm:flex-none"
          data-test="btn-new-resident"
        >
          <span class="material-symbols-outlined">add</span>
          Adicionar Residente
        </router-link>
      </div>
    </header>

    <!-- Painel de Filtros Ocultável (Transição Suave) -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform -translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform -translate-y-2 opacity-0"
    >
      <div
        v-if="showFilters"
        class="bg-surface-container-lowest rounded-xl p-4 sm:p-5 border border-outline-variant/20 shadow-sm mb-6"
        data-test="filter-bar"
      >
        <div class="flex justify-between items-center mb-4 pb-2 border-b border-outline-variant/20">
          <span class="font-label text-label-md font-semibold text-on-surface">Filtrar por:</span>

          <!-- Botão para Limpar Filtros -->
          <button
            v-if="activeFiltersCount > 0"
            type="button"
            class="text-body-sm text-primary hover:underline font-semibold"
            @click="clearFilters"
          >
            Limpar filtros
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div class="form-group">
            <label class="field-label" for="filter-status">Status do Cadastro</label>
            <select
              id="filter-status"
              v-model="statusFilter"
              class="field appearance-none"
              data-test="filter-status"
            >
              <option value="">Todos</option>
              <option value="active">Ativo</option>
              <option value="pre_admission">Pré-admissão</option>
              <option value="leave">Ausente / Licença</option>
              <option value="hospitalized">Hospitalizado</option>
              <option value="discharged">Alta / Demitido</option>
              <option value="transferred">Transferido</option>
              <option value="deceased">Óbito</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label" for="filter-care-status">Condição Clínica</label>
            <select
              id="filter-care-status"
              v-model="careStatusFilter"
              class="field appearance-none"
              data-test="filter-care-status"
            >
              <option value="">Todas</option>
              <option value="stable">Estável</option>
              <option value="under_observation">Observação</option>
              <option value="special_care">Cuidados Especiais</option>
            </select>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Estados da Lista (Loading, Error, Empty, Cards) -->
    <div
      v-if="loading && residents.length === 0"
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      aria-busy="true"
    >
      <div
        v-for="i in 8"
        :key="i"
        class="bg-surface-container-lowest rounded-xl border-t-8 border-outline/10 p-5 shadow-sm animate-pulse"
      >
        <div class="flex justify-between items-start mb-4">
          <div class="w-16 h-16 rounded-full bg-surface-container-high" />
          <div class="h-6 w-16 bg-surface-container-high rounded-full" />
        </div>
        <div class="h-5 bg-surface-container-high rounded w-2/3 mb-3" />
        <div class="space-y-2">
          <div class="h-3 bg-surface-container-high rounded w-1/2" />
          <div class="h-3 bg-surface-container-high rounded w-1/3" />
        </div>
      </div>
    </div>

    <div
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      {{ error }}
    </div>

    <ResidentEmptyState
      v-else-if="!loading && residents.length === 0"
      @add="router.push({ name: 'resident-new' })"
    />

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      <ResidentCard v-for="resident in residents" :key="resident.id" :resident="resident" />
    </div>

    <div
      v-if="!loading && !error && pagination.total > pagination.per_page"
      class="text-body-sm text-on-surface-variant text-center mt-8"
    >
      Página {{ pagination.page }} de {{ pagination.last_page }}
    </div>
  </section>
</template>
