<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import {
  useCaregiverNutritionStore,
  UNKNOWN_FLOOR,
  type CaregiverCard,
} from "../caregiverStore";
import CaregiverResidentCard from "../components/caregiver/CaregiverResidentCard.vue";
import MealIngestionModal from "../components/caregiver/MealIngestionModal.vue";
import HydrationTrackerModal from "../components/caregiver/HydrationTrackerModal.vue";
import { getSystemDay, type MealIngestionLogPayload } from "../api";
import { INTAKE_KIND_QUERY, NUTRITION_ROUTES, intakeKindFrom } from "../constants";
import { useLocale } from "@/i18n";
import { useToast } from "@/shared/composables/useToast";

// Registro do Cuidador & Enfermagem (TASK-309) — visão mobile/tablet à beira
// do leito: lista de residentes com busca, filtro por pavimento (derivado do
// quarto; a ala do residente é opcional e não entra neste filtro) e duas
// ações de 1 toque.
// O POST e o toast são daqui (o modal só emite o payload), como no wizard da
// Visão Clínica.
const { t } = useLocale();
const { push: toast } = useToast();
const store = useCaregiverNutritionStore();
const route = useRoute();

// Record chosen in the dashboard quick access (TASK-779). Changing only the
// query keeps this screen mounted: nothing is loaded again.
const onlyKind = computed(() => intakeKindFrom(route.query[INTAKE_KIND_QUERY]));
const showBoth = computed(() => {
  const query = { ...route.query };
  delete query[INTAKE_KIND_QUERY];
  return { name: NUTRITION_ROUTES.intakeRegister, query };
});

const mealOpen = ref(false);
const hydrationOpen = ref(false);
const activeCard = ref<CaregiverCard | null>(null);
const submittingMeal = ref(false);
const submittingHydration = ref(false);
const mealTimezone = ref<string | null>(null);
let mealOpening = 0;

onMounted(() => {
  store.load();
});

function openMeal(card: CaregiverCard) {
  const opening = ++mealOpening;
  activeCard.value = card;
  mealTimezone.value = null;
  mealOpen.value = true;
  if (card.prescription?.meals?.length) {
    void getSystemDay().then(
      ({ timezone }) => {
        if (mealOpen.value && opening === mealOpening) mealTimezone.value = timezone;
      },
      () => { /* Manual selection stays available. */ },
    );
  }
}

function openHydration(card: CaregiverCard) {
  activeCard.value = card;
  hydrationOpen.value = true;
  // O total do dia só é buscado quando o modal abre: uma chamada por utente,
  // não uma por residente da lista.
  void store.loadDailyTotal(card.resident.id);
}

function floorLabel(floor: string): string {
  return floor === UNKNOWN_FLOOR
    ? t("nutrition.caregiver.filters.floors.unknown")
    : t("nutrition.caregiver.filters.floors.value", { n: floor });
}

async function onMealSubmit(payload: MealIngestionLogPayload) {
  submittingMeal.value = true;
  try {
    await store.submitMealIngestion(payload);
    toast(
      t("nutrition.caregiver.meal.success", {
        name: activeCard.value?.resident.name ?? "",
      }),
      "success",
    );
    mealOpen.value = false;
  } catch (e) {
    // O store já localizou via `extractApiErrorLocalized`; um erro 422
    // (ex.: campos de prescrição inválidos) sobe como mensagem pronta.
    toast(String(e), "error");
  } finally {
    submittingMeal.value = false;
  }
}

async function onHydrationSubmit(amountMl: number) {
  if (!activeCard.value) return;
  const name = activeCard.value.resident.name;
  const residentId = activeCard.value.resident.id;
  submittingHydration.value = true;
  try {
    await store.submitHydration(residentId, amountMl);
    toast(
      t("nutrition.caregiver.hydration.success", { ml: amountMl, name }),
      "success",
    );
    hydrationOpen.value = false;
  } catch (e) {
    toast(String(e), "error");
  } finally {
    submittingHydration.value = false;
  }
}
</script>

<template>
  <section class="flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-2xl mx-auto w-full flex-1">
      <header class="mb-6">
        <p
          class="label-sm uppercase tracking-widest text-primary font-semibold mb-1"
          data-test="module-badge"
        >
          SeniorNutri
        </p>
        <h1 class="headline-lg text-on-surface m-0" data-test="page-title">
          {{ onlyKind ? t(`nutrition.caregiver.titleByKind.${onlyKind}`) : t("nutrition.caregiver.title") }}
        </h1>
        <p class="body-lg text-on-surface-variant mt-2" data-test="page-subtitle">
          {{ t("nutrition.caregiver.subtitle") }}
        </p>
        <RouterLink
          v-if="onlyKind"
          :to="showBoth"
          class="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
          data-test="caregiver-show-both"
        >
          {{ t("nutrition.caregiver.showBoth") }}
        </RouterLink>
      </header>

      <!-- Busca + pavimento: alvos grandes, no topo para reach de polegar -->
      <div
        class="bg-surface-container-lowest rounded-md shadow-sm p-4 mb-6 space-y-3"
        data-test="caregiver-filters"
      >
        <div class="form-group mb-0">
          <label class="field-label" for="caregiver-search">
            {{ t("nutrition.caregiver.filters.searchLabel") }}
          </label>
          <input
            id="caregiver-search"
            v-model="store.search"
            type="search"
            class="field min-h-[48px]"
            :placeholder="t('nutrition.caregiver.filters.searchPlaceholder')"
            data-test="caregiver-search"
          />
        </div>
        <div class="form-group mb-0 max-w-xs">
          <label class="field-label" for="caregiver-floor">
            {{ t("nutrition.caregiver.filters.floor") }}
          </label>
          <select
            id="caregiver-floor"
            v-model="store.floorFilter"
            class="field appearance-none min-h-[48px]"
            data-test="caregiver-floor-filter"
          >
            <option value="">
              {{ t("nutrition.caregiver.filters.floors.all") }}
            </option>
            <option v-for="floor in store.floors" :key="floor" :value="floor">
              {{ floorLabel(floor) }}
            </option>
          </select>
        </div>
      </div>

      <!-- Erro de carregamento -->
      <div
        v-if="store.error"
        class="mb-6 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
        data-test="caregiver-error"
        role="alert"
      >
        <span class="material-symbols-outlined text-[22px] flex-shrink-0">error_outline</span>
        <p class="body-md flex-1">{{ store.error }}</p>
        <button
          type="button"
          class="btn-primary self-start md:self-auto min-h-[48px]"
          data-test="caregiver-retry"
          @click="store.load()"
        >
          <span class="material-symbols-outlined">refresh</span>
          {{ t("nutrition.caregiver.retry") }}
        </button>
      </div>

      <!-- Skeleton -->
      <div
        v-else-if="store.loading"
        class="space-y-4"
        data-test="caregiver-loading"
        role="status"
        :aria-label="t('nutrition.caregiver.loading')"
      >
        <div
          v-for="i in 3"
          :key="i"
          class="bg-surface-container-lowest rounded-md shadow-sm p-4 space-y-3"
        >
          <div class="h-5 w-40 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-4 w-24 bg-surface-container-highest animate-pulse rounded"></div>
          <div class="h-12 w-full bg-surface-container-highest animate-pulse rounded"></div>
        </div>
      </div>

      <!-- Lista -->
      <template v-else>
        <!-- Incomplete data warnings (TASK-727b): a card without allergy
             tags or without a prescription only counts with complete data. -->
        <div
          v-if="store.allergiesUnavailable"
          class="mb-4 flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
          data-test="caregiver-allergies-warning"
          role="alert"
        >
          <span class="material-symbols-outlined text-[22px] flex-shrink-0">warning</span>
          <p class="body-md flex-1">{{ t("nutrition.caregiver.notices.allergiesUnavailable") }}</p>
          <button
            type="button"
            class="btn-secondary self-start md:self-auto min-h-[48px]"
            :disabled="store.retryingAllergies"
            data-test="caregiver-allergies-retry"
            @click="store.retryAllergies()"
          >
            <span class="material-symbols-outlined">refresh</span>
            {{ t("nutrition.caregiver.retry") }}
          </button>
        </div>
        <p
          v-if="store.residentsTruncated"
          class="mb-4 rounded-md border border-outline-variant/40 bg-surface-container-low p-4 body-md text-on-surface"
          data-test="caregiver-residents-truncated"
          role="status"
        >
          {{ t("nutrition.caregiver.notices.residentsTruncated", { count: store.residents.length }) }}
        </p>
        <p
          v-if="store.prescriptionsTruncated"
          class="mb-4 rounded-md border border-outline-variant/40 bg-surface-container-low p-4 body-md text-on-surface"
          data-test="caregiver-prescriptions-truncated"
          role="status"
        >
          {{ t("nutrition.caregiver.notices.prescriptionsTruncated") }}
        </p>

        <p
          v-if="store.filteredCards.length === 0"
          class="body-md text-on-surface-variant text-center py-10"
          data-test="caregiver-empty"
        >
          {{ t("nutrition.caregiver.empty") }}
        </p>

        <ul v-else class="space-y-4 list-none p-0 m-0" data-test="caregiver-list">
          <li v-for="card in store.filteredCards" :key="card.resident.id">
            <CaregiverResidentCard
              :card="card"
              :today-ml="store.dailyTotals[card.resident.id] ?? null"
              :only="onlyKind"
              @register-meal="openMeal(card)"
              @register-hydration="openHydration(card)"
            />
          </li>
        </ul>
      </template>
    </div>

    <MealIngestionModal
      :open="mealOpen"
      :resident="activeCard?.resident ?? null"
      :meals="activeCard?.prescription?.meals"
      :prescription-confirmed="activeCard?.prescriptionConfirmed ?? false"
      :timezone="mealTimezone"
      :submitting="submittingMeal"
      @close="mealOpen = false"
      @submit="onMealSubmit"
    />

    <HydrationTrackerModal
      :open="hydrationOpen"
      :resident="activeCard?.resident ?? null"
      :goal-ml="activeCard?.prescription?.hydration_target_ml ?? null"
      :today-ml="store.dailyTotals[activeCard?.resident.id ?? -1] ?? null"
      :submitting="submittingHydration"
      @close="hydrationOpen = false"
      @submit="onHydrationSubmit"
    />
  </section>
</template>
