<script setup lang="ts">
import { watch } from "vue";
import AppModal from "@/shared/components/AppModal.vue";
import { useLocale } from "@/i18n";
import { useKitchenProductionStore } from "../../kitchenStore";

// Modal de impressão de etiquetas de bandeja (TASK-308). As etiquetas só são
// buscadas quando o modal abre (`loadLabels`), e a impressão usa a janela do
// SO via `window.print()` — nenhuma lib nova.
const props = defineProps<{ open: boolean }>();

const emit = defineEmits<{ (e: "close"): void }>();

const { t } = useLocale();
const store = useKitchenProductionStore();

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      void store.loadLabels();
    }
  },
);

function print() {
  // Guarda `typeof`: `window.print` não existe em todo ambiente (SSR/jsdom),
  // e o `if` permite espionar a função no teste.
  if (typeof window !== "undefined" && typeof window.print === "function") {
    window.print();
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="t('nutrition.kitchen.labels.title')"
    class="tray-print-modal"
    data-test="tray-labels-modal"
    @close="emit('close')"
  >
    <!-- Toolbar: não imprime. -->
    <div class="tray-print-toolbar flex flex-col sm:flex-row gap-3 mb-5">
      <button
        type="button"
        class="btn-primary flex-1 sm:flex-none"
        data-test="tray-labels-print"
        :disabled="store.labels.length === 0"
        @click="print"
      >
        <span class="material-symbols-outlined">print</span>
        {{ t("nutrition.kitchen.labels.print") }}
      </button>
      <button
        type="button"
        class="btn-secondary flex-1 sm:flex-none"
        data-test="tray-labels-close"
        @click="emit('close')"
      >
        {{ t("nutrition.kitchen.labels.close") }}
      </button>
    </div>

    <!-- Estado de erro -->
    <div
      v-if="store.labelsError"
      class="tray-print-toolbar flex flex-col md:flex-row md:items-center gap-3 bg-error-container/40 border border-error/30 rounded-md p-4 text-error"
      data-test="tray-labels-error"
      role="alert"
    >
      <span class="material-symbols-outlined text-[22px] flex-shrink-0">error_outline</span>
      <p class="body-md flex-1">{{ store.labelsError }}</p>
      <button
        type="button"
        class="btn-primary self-start md:self-auto"
        data-test="tray-labels-retry"
        @click="store.loadLabels()"
      >
        <span class="material-symbols-outlined">refresh</span>
        {{ t("nutrition.kitchen.labels.retry") }}
      </button>
    </div>

    <!-- Estado de carregamento -->
    <div
      v-else-if="store.labelsLoading"
      class="tray-print-toolbar space-y-3"
      data-test="tray-labels-loading"
      role="status"
      :aria-label="t('nutrition.kitchen.labels.loading')"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="rounded-md border border-outline-variant/40 p-4 space-y-2"
      >
        <div class="h-5 w-40 bg-surface-container-highest animate-pulse rounded"></div>
        <div class="h-4 w-56 bg-surface-container-highest animate-pulse rounded"></div>
      </div>
    </div>

    <!-- Área impressa: apenas ela fica visível em @media print. -->
    <div v-else class="tray-print-area" data-test="tray-labels-list">
      <p
        v-if="store.labels.length === 0"
        class="body-md text-on-surface-variant text-center py-8"
        data-test="tray-labels-empty"
      >
        {{ t("nutrition.kitchen.labels.empty") }}
      </p>

      <ul v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <li
          v-for="(label, index) in store.labels"
          :key="index"
          class="tray-label-card rounded-md border-2 border-on-surface/30 bg-surface-container-lowest p-4 space-y-2"
          data-test="tray-label-card"
        >
          <div class="flex items-center justify-between gap-2">
            <span
              v-if="label.room"
              class="badge-muted label-md"
              data-test="tray-label-room"
            >
              {{ t("nutrition.kitchen.exceptions.room", { room: label.room }) }}
            </span>
            <span class="label-sm uppercase tracking-wide text-primary font-semibold">
              {{ t(`nutrition.kitchen.mealType.types.${label.meal_type}`) }}
            </span>
          </div>

          <h3 class="title-lg text-on-surface" data-test="tray-label-resident">
            {{ label.resident_name }}
          </h3>

          <dl class="grid grid-cols-2 gap-x-3 gap-y-1 body-sm">
            <div>
              <dt class="text-on-surface-variant">{{ t("nutrition.kitchen.labels.diet") }}</dt>
              <dd class="text-on-surface font-semibold">
                {{ t(`nutrition.kitchen.dietTypes.${label.diet_type}`) }}
              </dd>
            </div>
            <div>
              <dt class="text-on-surface-variant">{{ t("nutrition.kitchen.labels.thickening") }}</dt>
              <dd class="text-on-surface font-semibold">
                {{ t(`nutrition.kitchen.thickeningLevels.${label.thickening_level}`) }}
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-on-surface-variant">{{ t("nutrition.kitchen.labels.route") }}</dt>
              <dd class="text-on-surface font-semibold">
                {{ t(`nutrition.kitchen.routes.${label.route}`) }}
              </dd>
            </div>
          </dl>

          <!-- Alergias: sempre presentes, com destaque. -->
          <div class="pt-2 border-t border-outline-variant/40">
            <p class="label-sm uppercase tracking-wide text-secondary font-semibold mb-1">
              {{ t("nutrition.kitchen.labels.allergies") }}
            </p>
            <ul v-if="label.allergies.length > 0" class="flex flex-wrap gap-1.5">
              <li
                v-for="allergy in label.allergies"
                :key="allergy"
                class="badge-danger label-sm"
                data-test="tray-label-allergy"
              >
                {{ allergy }}
              </li>
            </ul>
            <p v-else class="body-sm text-on-surface-variant" data-test="tray-label-no-allergies">
              {{ t("nutrition.kitchen.labels.noAllergies") }}
            </p>
          </div>

          <!-- Substituições: só quando existem. -->
          <div v-if="label.substitutions.length > 0">
            <p class="label-sm uppercase tracking-wide text-tertiary font-semibold mb-1">
              {{ t("nutrition.kitchen.labels.substitutions") }}
            </p>
            <ul class="list-disc list-inside body-sm text-on-surface space-y-0.5">
              <li
                v-for="substitution in label.substitutions"
                :key="substitution"
                data-test="tray-label-substitution"
              >
                {{ substitution }}
              </li>
            </ul>
          </div>
        </li>
      </ul>
    </div>
  </AppModal>
</template>

<!--
  Estilo NÃO escopado de propósito: os seletores precisam alcançar `body` para
  isolar o que vai para o papel. Prefixado com `.tray-print-*` para não vazar
  regras para o resto do app, e condicionado a `body:has(.tray-print-area)` —
  só faz efeito enquanto o modal está aberto, então imprimir outra tela com o
  app carregado não é afetado.

  `display: none` (não `visibility: hidden`): `visibility` preserva o layout
  dos elementos escondidos, o que gera páginas em branco proporcionais ao
  conteúdo da tela KDS no papel.
-->
<style>
  @media print {
    /* Sai da página tudo que não é a área de etiquetas nem um ancestral dela
       (ancestrais precisam existir — é por eles que a área vem ao mundo). */
    body:has(.tray-print-area)
      *:not(.tray-print-area):not(.tray-print-area *):not(:has(.tray-print-area)) {
      display: none !important;
    }

    /* `min-h-screen` (quando ainda existir) na raiz do app ou na view mapeia
       para uma página inteira na impressão: zera nos ancestrais para não
       estender o fluxo. */
    body:has(.tray-print-area) :has(.tray-print-area) {
      min-height: 0 !important;
    }

    /* O overlay do AppModal é ancestral (fica), mas seu cromo não vai para o
       papel: sem fundo preto, sem altura máxima/rolagem que recorte etiquetas
       e sem `fixed` (elementos fixed repetem em cada página quebrada). */
    .tray-print-modal {
      position: static !important;
      background: transparent !important;
      padding: 0 !important;
      z-index: auto !important;
    }

    .tray-print-modal [role="dialog"] {
      position: static !important;
      max-width: none !important;
      max-height: none !important;
      overflow: visible !important;
      background: transparent !important;
      border: 0 !important;
      box-shadow: none !important;
      display: block !important;
    }

    /* Slot do modal (a divisória do cabeçalho é escondida regra acima). */
    .tray-print-modal [role="dialog"] > div {
      max-height: none !important;
      overflow: visible !important;
      padding: 0 !important;
      margin: 0 !important;
    }

    .tray-print-toolbar {
      display: none !important;
    }

    .tray-print-area {
      width: 100% !important;
      max-height: none !important;
      overflow: visible !important;
    }

    /* Uma etiqueta nunca quebra no meio da página. */
    .tray-label-card {
      break-inside: avoid;
      page-break-inside: avoid;
      border: 1px solid #000;
      margin-top: 12px;
    }

    /* Coluna única: cabe em impressora térmica de etiqueta. */
    .tray-print-area ul {
      display: block !important;
    }
  }
</style>
