<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import EmergencyTabs from "../components/EmergencyTabs.vue";
import OnCallShiftEditModal from "../components/OnCallShiftEditModal.vue";
import ShiftDraftRow from "../components/ShiftDraftRow.vue";
import { EMERGENCY_MANAGER_ROLES } from "../constants";
import { schedulableDoctors } from "../domain";
import { useEmergencyStore } from "../store";
import type { OnCallShift } from "../types";
import { useEmergencyFormat } from "../useEmergencyFormat";

const store = useEmergencyStore();
const { t } = useLocale();
const { hasRole } = usePermission();
const toast = useToast();
const { dateTime, dayLabel, period, duration } = useEmergencyFormat();

const canManage = computed(() => hasRole(EMERGENCY_MANAGER_ROLES));
const doctors = computed(() => schedulableDoctors(store.doctors));
const rangeError = ref(false);
const editing = ref<OnCallShift | null>(null);
const pendingDelete = ref<OnCallShift | null>(null);
const deleting = ref(false);

const groups = computed(() => {
  const result: Array<{ day: string; shifts: OnCallShift[] }> = [];

  for (const shift of store.shifts) {
    const day = shift.starts_at.slice(0, 10);
    const group = result[result.length - 1];
    if (group?.day === day) group.shifts.push(shift);
    else result.push({ day, shifts: [shift] });
  }

  return result;
});

const doctorName = (shift: OnCallShift) => shift.contact_name ?? t("emergency.onCall.unknownDoctor");

onMounted(() => store.loadOnCallList(canManage.value));

function applyFilters() {
  rangeError.value = !!store.shiftsFrom && !!store.shiftsTo && store.shiftsTo < store.shiftsFrom;
  if (!rangeError.value) store.loadShifts(1);
}

async function saveList() {
  if (await store.saveDrafts()) toast.push(t("emergency.onCall.saved"));
}

async function confirmDelete() {
  const shift = pendingDelete.value;
  if (!shift || deleting.value) return;

  deleting.value = true;
  const error = await store.removeShift(shift.id);
  deleting.value = false;
  pendingDelete.value = null;

  toast.push(error ?? t("emergency.onCall.deleted"), error ? "error" : "success");
}
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-test="on-call-list">
    <header>
      <h1 class="headline-lg text-on-surface">{{ t("emergency.onCall.title") }}</h1>
      <p class="body-md text-on-surface-variant mt-1">{{ t("emergency.onCall.subtitle") }}</p>
    </header>

    <EmergencyTabs active="onCall" />

    <section
      v-if="canManage"
      class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-soft p-4 sm:p-6 space-y-4"
      data-test="draft-builder"
    >
      <div>
        <h2 class="title-sm text-on-surface">{{ t("emergency.onCall.builderTitle") }}</h2>
        <p class="body-sm text-on-surface-variant mt-1">{{ t("emergency.onCall.builderHint") }}</p>
      </div>

      <div v-if="store.doctorsLoading" class="h-24 rounded-xl bg-surface-container-high animate-pulse" aria-busy="true" />

      <div
        v-else-if="store.doctorsError"
        class="rounded-xl p-4 bg-error-container text-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        role="alert"
        data-test="doctors-error"
      >
        <p class="body-md">{{ store.doctorsError }}</p>
        <button type="button" class="btn-secondary" @click="store.loadDoctors">
          {{ t("common.actions.retry") }}
        </button>
      </div>

      <div
        v-else-if="doctors.length === 0"
        class="rounded-xl bg-surface-container-low p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        data-test="no-doctors"
      >
        <p class="body-md text-on-surface-variant">{{ t("emergency.onCall.noDoctors") }}</p>
        <RouterLink :to="{ name: 'emergency-contact-new' }" class="btn-primary">
          {{ t("emergency.contacts.new") }}
        </RouterLink>
      </div>

      <form v-else novalidate @submit.prevent="saveList">
        <fieldset class="space-y-4 min-w-0" :disabled="store.savingDrafts" data-test="draft-fields">
        <ul class="space-y-3">
          <ShiftDraftRow
            v-for="(draft, index) in store.drafts"
            :key="draft.key"
            :draft="draft"
            :number="index + 1"
            :doctors="doctors"
            :errors="store.draftErrors[draft.key] ?? {}"
            :server-errors="store.serverDraftErrors[draft.key] ?? {}"
            @update="(field, value) => store.updateDraft(draft.key, field, value)"
            @remove="store.removeDraft(draft.key)"
          />
        </ul>

        <p
          v-if="store.draftsError"
          class="rounded-field p-3 bg-error-container text-on-error-container body-sm"
          role="alert"
          data-test="drafts-error"
        >
          {{ store.draftsError }}
        </p>

        <div class="flex flex-col sm:flex-row justify-between gap-3">
          <button
            type="button"
            class="btn-secondary"
            :disabled="!store.canAddDraft"
            data-test="add-draft"
            @click="store.addDraft"
          >
            <span class="material-symbols-outlined" aria-hidden="true">add</span>
            {{ t("emergency.onCall.addDraft") }}
          </button>
          <button type="submit" class="btn-primary" :disabled="store.savingDrafts" data-test="save-drafts">
            <span class="material-symbols-outlined" aria-hidden="true">save</span>
            {{ t(store.savingDrafts ? "emergency.onCall.saving" : "emergency.onCall.saveList") }}
          </button>
        </div>
        </fieldset>
      </form>
    </section>

    <aside
      v-if="store.coverageGaps.length"
      class="rounded-xl bg-tertiary-fixed text-on-tertiary-fixed p-4 flex gap-3"
      data-test="coverage-gaps"
    >
      <span class="material-symbols-outlined" aria-hidden="true">warning</span>
      <div class="min-w-0">
        <h2 class="font-bold">{{ t("emergency.onCall.gapsTitle") }}</h2>
        <ul class="body-sm mt-1 space-y-1 tabular-nums">
          <li v-for="gap in store.coverageGaps" :key="gap.starts_at" data-test="coverage-gap">
            {{ t("emergency.onCall.gap", { start: dateTime(gap.starts_at), end: dateTime(gap.ends_at) }) }}
          </li>
        </ul>
        <p v-if="canManage" class="body-sm mt-1">{{ t("emergency.onCall.gapHint") }}</p>
      </div>
    </aside>

    <section
      class="rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-soft p-4 sm:p-6 space-y-4"
      data-test="shift-list"
    >
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <h2 class="title-sm text-on-surface">{{ t("emergency.onCall.listTitle") }}</h2>
        <div class="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
          <div class="min-w-0">
            <label for="shift-from" class="field-label">{{ t("emergency.onCall.from") }}</label>
            <input id="shift-from" v-model="store.shiftsFrom" class="field min-w-0" type="date" data-test="filter-from" @change="applyFilters" />
          </div>
          <div class="min-w-0">
            <label for="shift-to" class="field-label">{{ t("emergency.onCall.to") }}</label>
            <input id="shift-to" v-model="store.shiftsTo" class="field min-w-0" type="date" data-test="filter-to" @change="applyFilters" />
          </div>
        </div>
      </div>

      <p v-if="rangeError" class="body-sm text-error" role="alert" data-test="range-error">
        {{ t("emergency.onCall.invalidRange") }}
      </p>

      <div v-if="store.shiftsLoading" class="space-y-3" aria-busy="true" data-test="shifts-loading">
        <div v-for="n in 3" :key="n" class="h-20 rounded-xl bg-surface-container-high animate-pulse" />
      </div>

      <div
        v-else-if="store.shiftsError"
        class="rounded-xl p-4 bg-error-container text-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        role="alert"
        data-test="shifts-error"
      >
        <p class="body-md">{{ store.shiftsError }}</p>
        <button type="button" class="btn-secondary" data-test="shifts-retry" @click="store.loadShifts()">
          {{ t("common.actions.retry") }}
        </button>
      </div>

      <p v-else-if="store.shifts.length === 0" class="body-md text-on-surface-variant py-6 text-center" data-test="shifts-empty">
        {{ t("emergency.onCall.empty") }}
      </p>

      <template v-else>
        <div v-for="group in groups" :key="group.day" class="space-y-2" data-test="shift-day">
          <h3 class="label-md text-on-surface-variant first-letter:uppercase">{{ dayLabel(`${group.day} 00:00`) }}</h3>
          <ul class="space-y-2">
            <li
              v-for="shift in group.shifts"
              :key="shift.id"
              class="rounded-xl bg-surface-container-low p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0"
              data-test="shift-row"
            >
              <div class="min-w-0">
                <p class="flex flex-wrap items-center gap-2 font-semibold text-on-surface">
                  <span class="break-words min-w-0">{{ doctorName(shift) }}</span>
                  <span v-if="shift.id === store.currentShift?.id" class="badge badge-success" data-test="now-badge">
                    {{ t("emergency.onCall.now") }}
                  </span>
                </p>
                <p v-if="shift.crm" class="body-sm text-on-surface-variant">
                  {{ t("emergency.onCall.crm", { crm: shift.crm }) }}
                </p>
              </div>

              <div class="flex items-center justify-between md:justify-end gap-3">
                <div class="body-sm text-on-surface-variant tabular-nums md:text-right">
                  <p data-test="shift-period">{{ period(shift) }}</p>
                  <p data-test="shift-duration">{{ duration(shift) }}</p>
                </div>
                <div v-if="canManage" class="flex shrink-0" data-test="shift-manage">
                  <button
                    type="button"
                    class="w-11 h-11 inline-flex items-center justify-center rounded-field text-on-surface-variant hover:bg-surface-container"
                    :aria-label="t('emergency.onCall.editName', { name: doctorName(shift) })"
                    data-test="edit-shift"
                    @click="editing = shift"
                  >
                    <span class="material-symbols-outlined" aria-hidden="true">edit</span>
                  </button>
                  <button
                    type="button"
                    class="w-11 h-11 inline-flex items-center justify-center rounded-field text-error hover:bg-error-container"
                    :aria-label="t('emergency.onCall.deleteName', { name: doctorName(shift) })"
                    data-test="delete-shift"
                    @click="pendingDelete = shift"
                  >
                    <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </div>

        <div v-if="store.lastPage > 1" class="flex items-center justify-between gap-2 pt-2" data-test="pagination">
          <button type="button" class="btn-secondary" :disabled="store.page <= 1" data-test="page-previous" @click="store.loadShifts(store.page - 1)">
            {{ t("emergency.onCall.previous") }}
          </button>
          <span class="body-sm text-on-surface-variant">
            {{ t("emergency.onCall.pageStatus", { page: store.page, last: store.lastPage }) }}
          </span>
          <button type="button" class="btn-secondary" :disabled="store.page >= store.lastPage" data-test="page-next" @click="store.loadShifts(store.page + 1)">
            {{ t("emergency.onCall.next") }}
          </button>
        </div>
      </template>
    </section>

    <OnCallShiftEditModal
      v-if="canManage"
      :shift="editing"
      :doctors="doctors"
      :shifts="store.shifts"
      @close="editing = null"
    />

    <AppConfirmDialog
      :open="pendingDelete !== null"
      :title="t('emergency.onCall.deleteTitle')"
      :message="
        pendingDelete
          ? t('emergency.onCall.deleteMessage', { name: doctorName(pendingDelete), period: period(pendingDelete) })
          : ''
      "
      :confirm-text="t('common.actions.delete')"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    />
  </section>
</template>
