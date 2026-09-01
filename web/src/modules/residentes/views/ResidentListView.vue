<template>
  <section class="p-4 md:p-6">
    <header class="mb-6">
      <h1 class="headline-md text-on-surface">Listagem de Residentes</h1>
      <p class="text-body-md text-on-surface-variant mt-1">
        Gerencie os perfis e prontuários ativos na instituição.
      </p>
      <div class="mt-4 flex flex-col sm:flex-row gap-2">
        <input
          v-model="searchTerm"
          type="text"
          placeholder="Buscar residente..."
          class="field flex-1"
          data-test="search-input"
        />
        <router-link
          v-if="canAddResident"
          to="/residentes/novo"
          class="btn-primary"
          data-test="btn-new-resident"
        >
          + Adicionar Residente
        </router-link>
      </div>
    </header>

    <div
      v-if="loading && residents.length === 0"
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
      aria-busy="true"
    >
      <div
        v-for="i in 6"
        :key="i"
        class="bg-surface-container-lowest rounded-xl p-4 shadow-sm animate-pulse"
      >
        <div class="flex items-start gap-3 mb-4">
          <div class="w-12 h-12 rounded-full bg-surface-container-high" />
          <div class="flex-1 space-y-2">
            <div class="h-4 bg-surface-container-high rounded w-3/4" />
            <div class="h-3 bg-surface-container-high rounded w-1/2" />
          </div>
        </div>
        <div class="space-y-2">
          <div class="h-3 bg-surface-container-high rounded" />
          <div class="h-3 bg-surface-container-high rounded w-2/3" />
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

    <div
      v-else
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
    >
      <ResidentCard
        v-for="resident in residents"
        :key="resident.id"
        :resident="resident"
      />
    </div>

    <div
      v-if="!loading && !error && pagination.total > pagination.per_page"
      class="text-body-sm text-on-surface-variant text-center mt-4"
    >
      Página {{ pagination.page }} de {{ pagination.last_page }}
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue"
import { storeToRefs } from "pinia"
import { useRouter } from "vue-router"
import { useResidentsStore } from "../store"
import { usePermission } from "@/shared/composables/usePermission"
import ResidentCard from "../components/ResidentCard.vue"
import ResidentEmptyState from "../components/ResidentEmptyState.vue"

const router = useRouter()
const { hasRole } = usePermission()
const store = useResidentsStore()
const { residents, pagination, loading, error } = storeToRefs(store)

const searchTerm = ref("")
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const canAddResident = computed(() => hasRole(["admin", "nurse"]))

onMounted(() => {
  store.loadAll()
})

watch(searchTerm, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    store.loadAll(1, value || undefined)
  }, 400)
})
</script>
