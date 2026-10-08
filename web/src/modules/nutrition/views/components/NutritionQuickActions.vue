<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { useLocale } from "@/i18n";
import { NUTRITION_ROUTES } from "../../constants";

const router = useRouter();
const { t } = useLocale();

// Atalhos para os módulos vizinhos do SeniorNutri. As rotas de destino
// (prescrição/Mapa da Cozinha/ingestão) serão registradas pelas tasks
// seguintes — enquanto `hasRoute` seja falso (mesmo guard do Home.vue),
// o botão fica desabilitado com o selo "Em breve", sem navegação morta.
// Assim que a rota existir, o atalho se habilita sem mudar este componente.
const actions = [
  {
    routeName: NUTRITION_ROUTES.prescriptionNew,
    labelKey: "nutrition.dashboard.quickActions.newPrescription",
    hintKey: "nutrition.dashboard.quickActions.newPrescriptionHint",
    icon: "note_add",
  },
  {
    routeName: NUTRITION_ROUTES.kitchenMap,
    labelKey: "nutrition.dashboard.quickActions.kitchenMap",
    hintKey: "nutrition.dashboard.quickActions.kitchenMapHint",
    icon: "kitchen",
  },
  {
    routeName: NUTRITION_ROUTES.intakeRegister,
    labelKey: "nutrition.dashboard.quickActions.registerIntake",
    hintKey: "nutrition.dashboard.quickActions.registerIntakeHint",
    icon: "edit_note",
  },
] as const;

const availability = computed(() =>
  actions.map((action) => ({
    ...action,
    available: router.hasRoute(action.routeName),
  })),
);

function go(routeName: string) {
  if (router.hasRoute(routeName)) {
    router.push({ name: routeName });
  }
}
</script>

<template>
  <section
    class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8 h-fit"
    data-test="quick-actions"
  >
    <h3 class="headline-md text-on-surface mb-6 flex items-center gap-2">
      <span class="material-symbols-outlined text-primary">bolt</span>
      {{ t("nutrition.dashboard.quickActions.sectionTitle") }}
    </h3>

    <ul class="space-y-3">
      <li v-for="action in availability" :key="action.routeName">
        <button
          type="button"
          class="w-full text-left rounded-lg border border-primary/20 bg-surface-container-low hover:bg-primary/5 transition-colors p-4 flex items-start gap-3 focus-ring"
          :class="action.available ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'"
          :disabled="!action.available"
          :aria-disabled="!action.available"
          :data-test="`quick-action-${action.routeName}`"
          @click="go(action.routeName)"
        >
          <span class="material-symbols-outlined text-primary mt-0.5">
            {{ action.icon }}
          </span>
          <span class="min-w-0">
            <span class="block text-[15px] font-semibold text-on-surface">
              {{ t(action.labelKey) }}
            </span>
            <span class="block body-sm text-on-surface-variant mt-0.5">
              {{ t(action.hintKey) }}
            </span>
          </span>
          <span
            v-if="!action.available"
            class="badge-muted label-sm whitespace-nowrap ml-auto self-center"
            data-test="quick-action-coming-soon"
          >
            {{ t("nutrition.dashboard.quickActions.comingSoon") }}
          </span>
          <span
            v-else
            class="material-symbols-outlined text-outline ml-auto self-center"
          >arrow_forward</span>
        </button>
      </li>
    </ul>
  </section>
</template>
