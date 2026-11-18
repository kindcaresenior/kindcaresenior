<script setup lang="ts">
import { useLocale } from "@/i18n";
import type { OnCallShift } from "../types";
import { useEmergencyFormat } from "../useEmergencyFormat";
import ContactActions from "./ContactActions.vue";

defineProps<{
  current: OnCallShift | null;
  upcoming: OnCallShift[];
  loading: boolean;
  error: string | null;
}>();

const emit = defineEmits<{ retry: [] }>();

const { t } = useLocale();
const { period } = useEmergencyFormat();
</script>

<template>
  <section :aria-label="t('emergency.onCallNow.title')" data-test="on-call-card">
    <div
      v-if="loading"
      class="h-40 rounded-xl bg-surface-container-high animate-pulse"
      aria-busy="true"
      data-test="on-call-loading"
    />

    <div
      v-else-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      role="alert"
      data-test="on-call-error"
    >
      <p class="body-md">{{ error }}</p>
      <button type="button" class="btn-secondary" data-test="on-call-retry" @click="emit('retry')">
        {{ t("common.actions.retry") }}
      </button>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4">
      <article
        v-if="current"
        class="rounded-xl border border-primary/30 bg-surface-container-lowest shadow-soft p-4 sm:p-6 space-y-4 min-w-0"
        data-test="current-shift"
      >
        <div class="min-w-0">
          <p class="label-md text-primary">{{ t("emergency.onCallNow.title") }}</p>
          <h2 class="headline-md text-on-surface mt-1 break-words" data-test="current-name">
            {{ current.contact_name }}
          </h2>
          <p class="body-md text-on-surface-variant break-words">
            <template v-if="current.crm">{{ t("emergency.contacts.crm", { crm: current.crm }) }}</template>
            <template v-if="current.crm && current.specialty"> · </template>
            {{ current.specialty }}
          </p>
          <p class="body-sm text-on-surface-variant mt-2 tabular-nums" data-test="current-period">
            {{ period(current) }}
          </p>
        </div>
        <ContactActions
          v-if="current.phone"
          :name="current.contact_name ?? ''"
          :phone="current.phone"
          :whatsapp="current.whatsapp"
        />
      </article>

      <article
        v-else
        class="rounded-xl bg-error-container text-on-error-container p-4 sm:p-6 flex gap-3"
        role="status"
        data-test="no-current-shift"
      >
        <span class="material-symbols-outlined" aria-hidden="true">warning</span>
        <div>
          <h2 class="font-bold">{{ t("emergency.onCallNow.noneTitle") }}</h2>
          <p class="body-md mt-1">{{ t("emergency.onCallNow.noneHint") }}</p>
          <RouterLink
            :to="{ name: 'on-call-list' }"
            class="inline-flex min-h-11 items-center font-semibold underline"
            data-test="open-on-call-list"
          >
            {{ t("emergency.onCallNow.openList") }}
          </RouterLink>
        </div>
      </article>

      <aside
        class="rounded-xl border border-outline-variant/40 bg-surface-container-low p-4 sm:p-6 min-w-0"
        data-test="upcoming-shifts"
      >
        <h2 class="title-sm text-on-surface">{{ t("emergency.onCallNow.upcoming") }}</h2>
        <ul v-if="upcoming.length" class="mt-3 space-y-3">
          <li v-for="shift in upcoming" :key="shift.id" class="min-w-0" data-test="upcoming-shift">
            <p class="font-semibold text-on-surface break-words">{{ shift.contact_name }}</p>
            <p class="body-sm text-on-surface-variant tabular-nums">{{ period(shift) }}</p>
          </li>
        </ul>
        <p v-else class="body-md text-on-surface-variant mt-3">
          {{ t("emergency.onCallNow.noUpcoming") }}
        </p>
        <RouterLink
          :to="{ name: 'on-call-list' }"
          class="inline-flex min-h-11 items-center text-primary font-semibold hover:underline"
        >
          {{ t("emergency.onCallNow.viewList") }}
        </RouterLink>
      </aside>
    </div>
  </section>
</template>
