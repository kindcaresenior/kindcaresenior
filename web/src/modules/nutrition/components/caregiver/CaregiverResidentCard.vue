<script setup lang="ts">
import { computed, ref } from "vue";
import { useLocale } from "@/i18n";
import type { CaregiverCard } from "../../caregiverStore";
import type { IntakeKind } from "../../constants";

// Cartão do utente na visão mobile do cuidador (TASK-309). Só o que o
// cuidador precisa à beira do leito: identificação + tags de SEGURANÇA
// (alergia e espessamento) + as duas ações de 1 toque. Sem dado clínico
// sensível (peso/IMC/diagnóstico não existem neste fluxo).
const props = defineProps<{
  card: CaregiverCard;
  // Total do dia, preenchido depois que o modal de hidratação carrega/salva.
  todayMl?: number | null;
  // Only this record's button (TASK-779); null shows both.
  only?: IntakeKind | null;
}>();

const emit = defineEmits<{
  (e: "register-meal"): void;
  (e: "register-hydration"): void;
}>();

const { t } = useLocale();
const photoFailed = ref(false);

const initials = computed(() =>
  props.card.resident.name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase(),
);

// Máximo de duas tags de alergia visíveis; o resto vira "+N".
const MAX_VISIBLE_ALLERGIES = 2;
// `null` = unknown (the lookup failed): no tags, but the "unavailable" warning.
const visibleAllergies = computed(() =>
  (props.card.allergies ?? []).slice(0, MAX_VISIBLE_ALLERGIES),
);
const extraAllergies = computed(
  () => (props.card.allergies?.length ?? 0) - MAX_VISIBLE_ALLERGIES,
);

const dietLabel = computed(() =>
  props.card.prescription
    ? t(`nutrition.clinical.dietTypes.${props.card.prescription.diet_type}`)
    : null,
);

// "Líquido Espessado - Nível 3": só mostra o nível quando ele difere de
// `none` (espessamento é irrelevante para dietas normais).
const thickeningLabel = computed(() => {
  const level = props.card.prescription?.thickening_level;
  if (!level || level === "none") return null;
  return t(`nutrition.clinical.thickeningLevels.${level}`);
});
</script>

<template>
  <article
    class="bg-surface-container-lowest rounded-md shadow-sm p-4 border border-outline-variant/40"
    data-test="caregiver-resident-card"
    :data-resident-id="card.resident.id"
  >
    <div class="flex items-start gap-3">
      <!-- Foto do utente (ou iniciais, se não houver/falhar) -->
      <div class="flex-shrink-0" data-test="caregiver-card-avatar">
        <img
          v-if="card.resident.photo_url && !photoFailed"
          :src="card.resident.photo_url"
          :alt="card.resident.name"
          class="w-14 h-14 rounded-full object-cover bg-surface-container-highest"
          data-test="caregiver-card-photo"
          @error="photoFailed = true"
        />
        <div
          v-else
          class="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center title-lg font-semibold"
          data-test="caregiver-card-initials"
          aria-hidden="true"
        >
          {{ initials }}
        </div>
      </div>

      <div class="min-w-0 flex-1">
        <h2
          class="title-lg text-on-surface truncate m-0"
          data-test="caregiver-card-name"
        >
          {{ card.resident.name }}
        </h2>
        <p class="body-sm text-on-surface-variant mt-0.5" data-test="caregiver-card-room">
          {{ card.resident.room ? t("nutrition.caregiver.card.room", { room: card.resident.room }) : t("nutrition.caregiver.card.noRoom") }}
        </p>

        <!-- Tags de segurança: primeiro as alergias, depois a dieta -->
        <div class="flex flex-wrap gap-1.5 mt-2" data-test="caregiver-card-tags">
          <span
            v-for="allergy in visibleAllergies"
            :key="allergy.id"
            class="badge badge-danger label-sm"
            data-test="caregiver-card-allergy"
          >
            {{ t("nutrition.caregiver.card.allergyTag", { name: allergy.name }) }}
          </span>
          <span
            v-if="card.allergies === null && card.allergiesPending"
            class="badge badge-muted label-sm"
            data-test="caregiver-card-allergies-pending"
          >
            {{ t("nutrition.caregiver.card.allergiesPending") }}
          </span>
          <span
            v-else-if="card.allergies === null"
            class="badge badge-warning label-sm"
            data-test="caregiver-card-allergies-unavailable"
          >
            {{ t("nutrition.caregiver.card.allergiesUnavailable") }}
          </span>
          <span
            v-if="extraAllergies > 0"
            class="badge badge-danger label-sm"
            data-test="caregiver-card-allergies-more"
          >
            {{ t("nutrition.caregiver.card.moreAllergies", { total: extraAllergies }) }}
          </span>

          <span
            v-if="dietLabel"
            class="badge badge-success label-sm"
            data-test="caregiver-card-diet"
          >
            {{ dietLabel }}
          </span>
          <span
            v-if="thickeningLabel"
            class="badge badge-warning label-sm"
            data-test="caregiver-card-thickening"
          >
            {{ t("nutrition.caregiver.card.thickenedTag", { level: thickeningLabel }) }}
          </span>
          <!-- The no-prescription tag only when the list of active
               prescriptions came complete; otherwise, "not confirmed". -->
          <span
            v-if="!card.prescription && card.prescriptionConfirmed"
            class="badge badge-muted label-sm"
            data-test="caregiver-card-no-prescription"
          >
            {{ t("nutrition.caregiver.card.noPrescription") }}
          </span>
          <span
            v-else-if="!card.prescription"
            class="badge badge-warning label-sm"
            data-test="caregiver-card-prescription-unconfirmed"
          >
            {{ t("nutrition.caregiver.card.prescriptionUnconfirmed") }}
          </span>
        </div>
      </div>
    </div>

    <!-- Total do dia (só aparece depois que o modal busca o daily-total) -->
    <p
      v-if="todayMl != null"
      class="body-sm text-on-surface-variant mt-3 flex items-center gap-1.5"
      data-test="caregiver-card-today-ml"
    >
      <span class="material-symbols-outlined text-[18px] text-primary">water_drop</span>
      {{ t("nutrition.caregiver.card.todayHydration", { ml: todayMl }) }}
    </p>

    <!-- Ações de 1 toque: alvos grandes para dedo (min-h 52px) -->
    <div class="grid grid-cols-1 gap-2 mt-3" :class="{ 'sm:grid-cols-2': !only }">
      <button
        v-if="only !== 'hydration'"
        type="button"
        class="btn-primary min-h-[52px] justify-center"
        data-test="caregiver-card-register-meal"
        @click="emit('register-meal')"
      >
        <span class="material-symbols-outlined">restaurant</span>
        {{ t("nutrition.caregiver.card.registerMeal") }}
      </button>
      <button
        v-if="only !== 'meal'"
        type="button"
        class="btn-secondary min-h-[52px] justify-center"
        data-test="caregiver-card-register-hydration"
        @click="emit('register-hydration')"
      >
        <span class="material-symbols-outlined">water_drop</span>
        {{ t("nutrition.caregiver.card.registerHydration") }}
      </button>
    </div>
  </article>
</template>
