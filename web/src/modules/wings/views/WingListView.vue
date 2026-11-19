<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useLocale, useTranslator } from "@/i18n";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized } from "@/shared/errors";
import { deactivateWing, listWings } from "../api";
import type { Wing } from "../types";

const { t } = useLocale();
const translator = useTranslator();
const { isAdmin } = usePermission();
const { push } = useToast();

const wings = ref<Wing[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const pending = ref<Wing | null>(null);

async function load() {
  loading.value = true;
  error.value = null;
  try {
    wings.value = await listWings();
  } catch (e) {
    error.value = extractApiErrorLocalized(translator, e, "wings.list.loadError");
  } finally {
    loading.value = false;
  }
}

async function confirmDeactivate() {
  const wing = pending.value;
  pending.value = null;
  if (!wing) return;
  try {
    await deactivateWing(wing.id);
    wing.status = "inactive";
    push(t("wings.messages.deactivated"), "success");
  } catch {
    push(t("wings.messages.deactivateError"), "error");
  }
}

const statusClass = (wing: Wing) => (wing.status === "active" ? "badge badge-success" : "badge badge-muted");

onMounted(load);
</script>

<template>
  <section class="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="wing-list">
    <header class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div>
        <h1 class="headline-md text-on-surface">{{ t("wings.list.title") }}</h1>
        <p class="body-md text-on-surface-variant mt-1">{{ t("wings.list.subtitle") }}</p>
      </div>
      <RouterLink :to="{ name: 'wings-new' }" class="btn-primary w-full sm:w-auto" data-test="new-wing">
        <span class="material-symbols-outlined" aria-hidden="true">add</span>
        {{ t("wings.list.new") }}
      </RouterLink>
    </header>

    <div v-if="loading" class="space-y-3" aria-busy="true" data-test="wings-loading">
      <div v-for="n in 3" :key="n" class="h-16 rounded-xl bg-surface-container-high animate-pulse" />
    </div>

    <div v-else-if="error" class="rounded-xl p-4 bg-error-container text-on-error-container space-y-3" role="alert" data-test="wings-error">
      <p class="body-md">{{ error }}</p>
      <button type="button" class="btn-secondary" data-test="wings-retry" @click="load">{{ t("common.actions.retry") }}</button>
    </div>

    <p v-else-if="wings.length === 0" class="rounded-xl bg-surface-container-lowest p-6 text-center body-md text-on-surface-variant" data-test="wings-empty">
      {{ t("wings.list.empty") }}
    </p>

    <ul v-else class="space-y-3" :aria-label="t('wings.list.title')">
      <li
        v-for="wing in wings"
        :key="wing.id"
        class="rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 flex flex-wrap items-center justify-between gap-3"
        data-test="wing-row"
      >
        <div class="min-w-0">
          <p class="body-md font-bold text-on-surface break-words">{{ wing.name }}</p>
          <p class="body-sm text-on-surface-variant">
            {{ t(`wings.types.${wing.type}`) }} · {{ wing.floor || t("wings.list.noFloor") }}
          </p>
        </div>
        <div class="flex items-center gap-2">
          <span :class="statusClass(wing)" data-test="wing-status">{{ t(`wings.status.${wing.status}`) }}</span>
          <RouterLink
            :to="{ name: 'wings-edit', params: { id: wing.id } }"
            class="inline-flex items-center justify-center size-11 rounded-lg text-on-surface-variant hover:bg-surface-variant"
            :aria-label="t('wings.list.edit', { name: wing.name })"
            :data-test="`edit-wing-${wing.id}`"
          >
            <span class="material-symbols-outlined" aria-hidden="true">edit</span>
          </RouterLink>
          <button
            v-if="isAdmin && wing.status === 'active'"
            type="button"
            class="inline-flex items-center justify-center size-11 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
            :aria-label="t('wings.list.deactivate', { name: wing.name })"
            :data-test="`deactivate-wing-${wing.id}`"
            @click="pending = wing"
          >
            <span class="material-symbols-outlined" aria-hidden="true">block</span>
          </button>
        </div>
      </li>
    </ul>

    <AppConfirmDialog
      :open="pending !== null"
      :title="t('wings.confirm.title')"
      :message="t('wings.confirm.message')"
      :confirm-text="t('wings.confirm.action')"
      @confirm="confirmDeactivate"
      @close="pending = null"
    />
  </section>
</template>
