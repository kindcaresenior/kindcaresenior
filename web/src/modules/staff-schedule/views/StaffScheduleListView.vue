<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useLocale, useTranslator } from "@/i18n";
import { employeeInitials } from "@/modules/funcionarios/domain";
import { roleLabelKey } from "@/shared/composables/usePermission";
import { fetchStaffMembers } from "../api";
import { scheduleErrorMessage } from "../errors";
import type { StaffMember } from "../types";

const router = useRouter();
const { t } = useLocale();
const translator = useTranslator();

const members = ref<StaffMember[]>([]);
const loading = ref(true);
const loadError = ref<string | null>(null);
const search = ref("");

async function load() {
  loading.value = true;
  loadError.value = null;

  try {
    members.value = await fetchStaffMembers();
  } catch (error: unknown) {
    loadError.value = scheduleErrorMessage(translator, error, "staff.schedule.list.error");
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// Busca sem acento e sem diferença de maiúsculas ("jose" acha "José").
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Cargo do cadastro de funcionário, ou o papel de acesso quando não há cadastro.
const subtitleOf = (member: StaffMember) =>
  member.employee?.position ?? (member.roles[0] ? t(roleLabelKey(member.roles[0])) : "");

const visible = computed(() => {
  const term = plain(search.value.trim());

  return members.value
    .filter(
      (member) => term === "" || plain(member.name).includes(term) || plain(subtitleOf(member)).includes(term),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
});

const countLabel = computed(() =>
  t(visible.value.length === 1 ? "staff.schedule.list.countOne" : "staff.schedule.list.count", {
    count: visible.value.length,
  }),
);

function open(member: StaffMember) {
  router.push({ name: "staff-schedule", params: { userId: member.id } });
}
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="staff-schedule-list">
    <header>
      <h1 class="headline-md text-on-surface font-bold">{{ t("staff.schedule.list.title") }}</h1>
      <p class="mt-1 text-on-surface-variant body-md">{{ t("staff.schedule.list.subtitle") }}</p>
    </header>

    <div v-if="loading" aria-busy="true" class="space-y-3" data-test="loading">
      <div v-for="n in 4" :key="n" class="h-20 bg-surface-container-high rounded-xl animate-pulse" />
    </div>

    <div
      v-else-if="loadError"
      class="rounded-xl p-6 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="load-error"
    >
      <div class="flex items-start gap-3">
        <span class="material-symbols-outlined" aria-hidden="true">error</span>
        <div>
          <p>{{ loadError }}</p>
          <button class="mt-4 btn-secondary" data-test="retry" @click="load">
            {{ t("common.actions.retry") }}
          </button>
        </div>
      </div>
    </div>

    <template v-else>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="relative w-full sm:max-w-sm">
          <label for="schedule-search" class="sr-only">{{ t("staff.schedule.list.searchLabel") }}</label>
          <span
            class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-xl pointer-events-none"
            aria-hidden="true"
            >search</span
          >
          <input
            id="schedule-search"
            v-model="search"
            type="search"
            autocomplete="off"
            :placeholder="t('staff.schedule.list.searchPlaceholder')"
            class="w-full rounded-field border border-outline-variant bg-surface-input pl-10 pr-3 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            data-test="search"
          />
        </div>
        <p class="text-sm text-on-surface-variant" aria-live="polite" data-test="count">{{ countLabel }}</p>
      </div>

      <p
        v-if="visible.length === 0"
        class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-8 text-center text-on-surface-variant"
        data-test="empty"
      >
        {{ members.length > 0 ? t("staff.schedule.list.emptySearch") : t("staff.schedule.list.empty") }}
      </p>

      <ul v-else class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <li
          v-for="member in visible"
          :key="member.id"
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 flex flex-col gap-4"
          data-test="member-card"
        >
          <div class="flex items-center gap-3 min-w-0">
            <img
              v-if="member.photo_url"
              :src="member.photo_url"
              :alt="member.name"
              class="w-12 h-12 rounded-full object-cover shrink-0 border border-surface-variant"
            />
            <div
              v-else
              class="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold shrink-0"
              aria-hidden="true"
            >
              {{ employeeInitials(member.name) }}
            </div>

            <div class="min-w-0">
              <p class="font-bold text-on-surface truncate" data-test="member-name">{{ member.name }}</p>
              <p class="text-xs text-on-surface-variant truncate" data-test="member-role">{{ subtitleOf(member) }}</p>
              <p v-if="member.employee?.registry" class="text-xs text-outline truncate">
                {{ member.employee.registry }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="btn-secondary w-full"
            :aria-label="t('staff.schedule.list.openFor', { name: member.name })"
            data-test="open-schedule"
            @click="open(member)"
          >
            <span class="material-symbols-outlined" aria-hidden="true">calendar_month</span>
            {{ t("staff.schedule.list.open") }}
          </button>
        </li>
      </ul>

      <p class="text-xs text-on-surface-variant" data-test="hint">{{ t("staff.schedule.list.hint") }}</p>
    </template>
  </section>
</template>
