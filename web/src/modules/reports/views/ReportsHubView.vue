<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { usePermission } from "@/shared/composables/usePermission";
import { useLocale } from "@/i18n";
import { HISTORY_ROLES, REPORT_CARDS } from "../constants";

/**
 * Central de Relatórios (TASK-312).
 *
 * Mostra apenas os cards cujo papel está na lista do card — mesma restrição
 * que a `ReportPolicy` aplica no backend (a policy continua sendo a
 * autoridade; esconder o card é só UX). Nenhum dado é carregado aqui: cada
 * relatório busca na sua própria tela.
 */
const { hasRole } = usePermission();
const { t } = useLocale();

const visibleCards = computed(() =>
  REPORT_CARDS.filter((card) => hasRole(card.roles)),
);

const canSeeHistory = computed(() => hasRole(HISTORY_ROLES));

function cardTitle(slug: string): string {
  return t(`reports.hub.cards.${slug}.title`);
}

function cardDescription(slug: string): string {
  return t(`reports.hub.cards.${slug}.description`);
}

/** CTA do card — a chave completa é montada aqui para o used-keys test ver. */
function cardCta(slug: string): string {
  return t(`reports.hub.cards.${slug}.title`);
}
</script>

<template>
  <div
    class="reports-hub max-w-7xl mx-auto w-full px-4 py-8 md:px-10 md:py-12"
    data-test="reports-hub"
  >
    <!-- Cabeçalho -->
    <div class="mb-8">
      <span
        class="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold"
        data-test="module-badge"
      >
        <span class="material-symbols-outlined text-sm">bar_chart</span>
        {{ t("reports.hub.badge") }}
      </span>
      <h1 class="headline-lg text-on-background m-0 mt-2" data-test="page-title">
        {{ t("reports.hub.title") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-1" data-test="page-subtitle">
        {{ t("reports.hub.subtitle") }}
      </p>
    </div>

    <!-- Grid de relatórios permitidos ao papel -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <RouterLink
        v-for="card in visibleCards"
        :key="card.slug"
        :to="{ name: card.routeName }"
        class="bg-surface-container-lowest rounded-2xl p-6 border border-surface-variant shadow-sm transition-all relative overflow-hidden group flex flex-col justify-between hover:border-primary hover:shadow-[0_6px_16px_rgba(13,148,136,0.15)] focus-visible:outline-2 focus-visible:outline-primary"
        :data-test="`report-card-${card.slug}`"
      >
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 class="headline-sm text-on-surface m-0">
              {{ cardTitle(card.slug) }}
            </h2>
            <p class="body-md text-on-surface-variant mt-2">
              {{ cardDescription(card.slug) }}
            </p>
          </div>
          <span
            class="material-symbols-outlined text-3xl text-primary shrink-0"
            aria-hidden="true"
          >
            {{ card.icon }}
          </span>
        </div>

        <span
          class="inline-flex items-center gap-1 label-md text-primary mt-4"
          aria-hidden="true"
        >
          {{ cardCta(card.slug) }}
          <span class="material-symbols-outlined text-lg transition-transform group-hover:translate-x-1">
            arrow_forward
          </span>
        </span>
      </RouterLink>
    </div>

    <!-- Link secundário para o histórico (não é relatório, já existe) -->
    <div
      v-if="canSeeHistory"
      class="mt-8 rounded-2xl border border-surface-variant bg-surface-container-low p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
      data-test="reports-history-link"
    >
      <div>
        <p class="label-md text-on-surface m-0">
          {{ t("reports.actions.viewHistory") }}
        </p>
        <p class="body-sm text-on-surface-variant mt-1">
          {{ t("reports.hub.historyHint") }}
        </p>
      </div>
      <RouterLink
        :to="{ name: 'dashboard-history' }"
        class="inline-flex items-center gap-2 border border-surface-variant text-on-surface label-md px-4 py-2.5 rounded-lg hover:bg-surface-container-lowest transition-all focus-visible:outline-2 focus-visible:outline-primary"
        data-test="reports-history-cta"
      >
        <span class="material-symbols-outlined text-lg" aria-hidden="true">
          history
        </span>
        {{ t("reports.actions.viewHistory") }}
      </RouterLink>
    </div>
  </div>
</template>
