<template>
  <div>
    <div class="flex items-center justify-between mb-4 flex-wrap gap-4">
      <h3 class="headline-md font-semibold text-on-surface">
        {{ t("residents.medications.title") }}
      </h3>
      <button
        v-if="canManage"
        class="bg-primary text-on-primary label-md font-semibold py-2 px-4 rounded-md shadow-sm hover:shadow-md transition-shadow flex items-center gap-2"
        data-test="btn-add-prescription"
        :title="t('residents.medications.actions.newScheduleTitle')"
        @click="
          router.push({
            name: 'medication-schedule-new',
            query: { resident: String(props.residentId) },
          })
        "
      >
        <span class="material-symbols-outlined text-sm">more_time</span>
        <span>{{ t("residents.medications.actions.newSchedule") }}</span>
      </button>
    </div>

    <section v-if="loading" aria-busy="true" class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-1">
        <div class="h-64 bg-surface-container-high rounded-xl animate-pulse" />
      </div>
      <div class="lg:col-span-2 space-y-3">
        <div class="h-16 bg-surface-container-high rounded-xl animate-pulse" />
        <div class="h-16 bg-surface-container-high rounded-xl animate-pulse" />
        <div class="h-16 bg-surface-container-high rounded-xl animate-pulse" />
      </div>
    </section>

    <section
      v-else-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="medications-error"
    >
      {{ error }}
    </section>

    <template v-else>
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- COLUNA 1: Próximo Medicamento -->
        <div class="lg:col-span-1">
          <div
            class="bg-primary-container text-on-primary-container rounded-xl p-6 shadow-sm h-full relative overflow-hidden"
          >
            <div
              class="absolute top-0 right-0 opacity-10 pointer-events-none transform translate-x-1/4 -translate-y-1/4"
            >
              <span class="material-symbols-outlined text-[80px] md:text-[120px]">medication</span>
            </div>

            <template v-if="nextDose">
              <h4 class="label-md font-semibold flex items-center gap-2 mb-4 opacity-90">
                <span class="material-symbols-outlined">schedule</span>
                {{ t("residents.medications.nextDose.title") }}
              </h4>
              <div>
                <div class="display-lg font-bold">{{ nextDose.time }}</div>
                <div class="body-lg mt-2 font-semibold">{{ nextDose.medicationName }}</div>
                <div class="body-sm opacity-80 mt-1">{{ nextDose.meta }}</div>
              </div>
              <button
                v-if="canConfirm"
                class="w-full mt-6 bg-surface-container-lowest text-primary font-semibold py-2 rounded-md hover:bg-surface-container transition-colors flex justify-center items-center gap-2"
                data-test="btn-confirm-administration"
                :disabled="pendingAdministrationIds.includes(nextDose.scheduleId) || doseTooEarly(nextDose.scheduleId)"
                @click="confirmNextDose"
              >
                <span class="material-symbols-outlined">check_circle</span>
                {{ t("residents.medications.nextDose.confirmAdministration") }}
              </button>
            </template>

            <template v-else>
              <div class="flex flex-col items-center justify-center h-full text-center py-4">
                <span class="material-symbols-outlined text-[56px] opacity-70 mb-3">
                  {{ schedules.length ? "done_all" : "event_busy" }}
                </span>
                <p class="body-md font-semibold">
                  {{
                    schedules.length
                      ? t("residents.medications.empty.allDosesAdministered")
                      : t("residents.medications.empty.noDosesToday")
                  }}
                </p>
              </div>
            </template>
          </div>
        </div>

        <!-- COLUNA 2: Medicamentos em Uso -->
        <div class="lg:col-span-2">
          <div
            class="bg-surface-container-lowest rounded-xl shadow-sm h-full flex flex-col border border-outline-variant/20"
          >
            <div
              class="p-4 border-b border-surface-container flex justify-between items-center bg-surface-container-low/50"
            >
              <h4 class="font-semibold text-on-surface">
                {{ t("residents.medications.panelTitle") }}
              </h4>
              <div class="relative">
                <button
                  class="p-1.5 text-on-primary bg-primary rounded-md transition-colors flex items-center gap-1 label-md text-xs font-semibold shadow-sm"
                  :title="t('residents.medications.filters.buttonTitle')"
                  data-test="btn-medications-filter"
                  @click="filterOpen = !filterOpen"
                >
                  <span class="material-symbols-outlined text-sm">filter_list</span>
                  <span>{{ t("residents.medications.filters.label") }}</span>
                  <span
                    v-if="hasActiveFilters"
                    class="w-1.5 h-1.5 bg-on-primary rounded-full"
                  ></span>
                </button>
                <div
                  v-if="filterOpen"
                  class="absolute right-0 mt-2 w-64 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/30 p-4 z-40 text-left space-y-4"
                  data-test="medications-filter-popover"
                >
                  <div
                    class="flex items-center justify-between border-b border-surface-container pb-2"
                  >
                    <span class="font-semibold text-sm text-on-surface flex items-center gap-1.5">
                      <span class="material-symbols-outlined text-base text-primary">tune</span>
                      {{ t("residents.medications.filters.title") }}
                    </span>
                    <button
                      class="text-xs text-outline hover:text-primary transition-colors font-semibold"
                      data-test="btn-clear-medication-filters"
                      @click="clearFilters"
                    >
                      {{ t("residents.medications.filters.clear") }}
                    </button>
                  </div>
                  <div class="space-y-2">
                    <span
                      class="text-xs font-semibold text-outline uppercase tracking-wider block"
                      >{{ t("residents.medications.filters.statusLegend") }}</span
                    >
                    <div class="space-y-1.5 body-sm">
                      <label
                        v-for="fs in statusFilters"
                        :key="fs.value"
                        class="flex items-center gap-2 text-on-surface cursor-pointer"
                      >
                        <input
                          v-model="fs.checked"
                          type="checkbox"
                          class="rounded text-primary focus:ring-0 w-4 h-4"
                          :data-test="`filter-status-${fs.value}`"
                        />
                        <span class="text-xs font-medium">{{ fs.label }}</span>
                      </label>
                    </div>
                  </div>
                  <div class="space-y-2">
                    <span
                      class="text-xs font-semibold text-outline uppercase tracking-wider block"
                      >{{ t("residents.medications.filters.typeLegend") }}</span
                    >
                    <div class="space-y-1.5 body-sm">
                      <label
                        v-for="option in typeOptions"
                        :key="option.value"
                        class="flex items-center gap-2 text-on-surface cursor-pointer"
                      >
                        <input
                          v-model="typeFilter"
                          type="radio"
                          :value="option.value"
                          class="text-primary focus:ring-0 w-4 h-4"
                          :data-test="`filter-type-${option.value}`"
                        />
                        <span class="text-xs font-medium">{{ option.label }}</span>
                      </label>
                    </div>
                  </div>
                  <div
                    class="pt-2 border-t border-surface-container flex items-center justify-end gap-2"
                  >
                    <button
                      class="px-3 py-1.5 rounded-md bg-primary text-on-primary label-md text-xs font-semibold hover:bg-primary-container transition-colors shadow-sm w-full"
                      data-test="btn-apply-medication-filters"
                      @click="applyFilters"
                    >
                      {{ t("residents.medications.filters.apply") }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex-1">
              <!-- Cards (Mobile) -->
              <div class="md:hidden divide-y divide-surface-container" data-test="medication-cards">
                <div
                  v-for="prescription in filteredPrescriptions"
                  :key="prescription.id"
                  class="p-4 space-y-3"
                  data-test="medication-card"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="font-semibold text-on-surface break-words">
                        {{ medicationName(prescription) }}
                      </p>
                      <p class="body-sm text-on-surface-variant break-words">
                        {{ prescription.dosage }} • {{ frequencyLabel(prescription) }}
                      </p>
                      <p class="body-sm text-on-surface-variant">
                        {{ routeLabel(prescription.route) }}
                      </p>
                    </div>
                    <span
                      class="px-2 py-1 rounded-full text-xs font-semibold shrink-0"
                      :class="statusBadgeClass(prescription)"
                    >
                      {{ statusLabel(prescription) }}
                    </span>
                  </div>
                  <div class="flex justify-end">
                    <div class="relative inline-block text-left">
                      <button
                        class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-full transition-colors flex items-center justify-center"
                        :title="
                          t('residents.medications.actions.menuFor', {
                            medication: medicationName(prescription),
                          })
                        "
                        :data-test="`btn-medication-menu-card-${prescription.id}`"
                        @click="openActionMenu(prescription.id, $event)"
                      >
                        <span class="material-symbols-outlined text-sm">more_vert</span>
                      </button>
                      <div
                        v-if="openMenuId === prescription.id"
                        class="fixed w-56 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/30 py-1.5 z-40 text-left"
                        :style="menuStyle"
                        data-test="medication-actions-menu-card"
                      >
                        <button
                          class="w-full px-4 py-2 body-sm text-on-surface hover:bg-surface-variant flex items-center gap-3 transition-colors"
                          @click="viewDetails(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-on-surface-variant"
                            >visibility</span
                          >
                          <span>{{ t("residents.medications.actions.viewDetails") }}</span>
                        </button>
                        <button
                          v-if="canConfirm"
                          :disabled="isAdministrationPending(prescription) || prescriptionTooEarly(prescription)"
                          class="w-full px-4 py-2 body-sm font-semibold text-primary hover:bg-primary/10 flex items-center gap-3 transition-colors"
                          @click="confirmFromMenu(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-primary"
                            >check_circle</span
                          >
                          <span>{{
                            t("residents.medications.nextDose.confirmAdministration")
                          }}</span>
                        </button>
                        <button
                          v-if="canManage"
                          class="w-full px-4 py-2 body-sm text-on-surface hover:bg-surface-variant flex items-center gap-3 transition-colors"
                          @click="editPrescription(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-on-surface-variant"
                            >edit</span
                          >
                          <span>{{ t("residents.medications.actions.editSchedule") }}</span>
                        </button>
                        <hr v-if="canManage" class="border-outline-variant/30 my-1" />
                        <button
                          v-if="canManage"
                          class="w-full px-4 py-2 body-sm text-secondary hover:bg-secondary/10 flex items-center gap-3 transition-colors"
                          :data-test="`btn-suspend-prescription-card-${prescription.id}`"
                          @click="suspend(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-secondary"
                            >pause_circle</span
                          >
                          <span>{{ t("residents.medications.actions.suspend") }}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Tabela (Desktop) -->
              <div class="hidden md:block overflow-x-auto">
              <table class="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr
                    class="border-b border-surface-container label-md text-on-surface-variant bg-surface-container-lowest"
                  >
                    <th class="p-4 font-semibold">
                      {{ t("residents.medications.table.column.medication") }}
                    </th>
                    <th class="p-4 font-semibold">
                      {{ t("residents.medications.table.column.dosage") }}
                    </th>
                    <th class="p-4 font-semibold">
                      {{ t("residents.medications.table.column.frequency") }}
                    </th>
                    <th class="p-4 font-semibold">
                      {{ t("residents.medications.table.column.route") }}
                    </th>
                    <th class="p-4 font-semibold">
                      {{ t("residents.medications.table.column.status") }}
                    </th>
                    <th class="p-4 font-semibold text-right">
                      {{ t("residents.medications.table.column.actions") }}
                    </th>
                  </tr>
                </thead>
                <tbody class="body-sm">
                  <tr
                    v-for="prescription in filteredPrescriptions"
                    :key="prescription.id"
                    class="border-b border-surface-container hover:bg-surface/50 transition-colors"
                    data-test="medication-row"
                  >
                    <td class="p-4 font-semibold text-on-surface">
                      {{ medicationName(prescription) }}
                    </td>
                    <td class="p-4 text-on-surface-variant">{{ prescription.dosage }}</td>
                    <td class="p-4 text-on-surface-variant">
                      {{ frequencyLabel(prescription) }}
                    </td>
                    <td class="p-4 text-on-surface-variant">
                      {{ routeLabel(prescription.route) }}
                    </td>
                    <td class="p-4">
                      <span
                        class="px-2 py-1 rounded-full text-xs font-semibold"
                        :class="statusBadgeClass(prescription)"
                      >
                        {{ statusLabel(prescription) }}
                      </span>
                    </td>
                    <td class="p-4 text-right">
                      <div class="relative inline-block text-left">
                        <button
                          class="text-on-surface-variant hover:text-primary hover:bg-surface-container p-1.5 rounded-full transition-colors flex items-center justify-center"
                          :title="
                            t('residents.medications.actions.menuFor', {
                              medication: medicationName(prescription),
                            })
                          "
                          :data-test="`btn-medication-menu-${prescription.id}`"
                          @click="openActionMenu(prescription.id, $event)"
                        >
                          <span class="material-symbols-outlined text-sm">more_vert</span>
                        </button>
                        <div
                          v-if="openMenuId === prescription.id"
                          class="fixed w-56 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/30 py-1.5 z-40 text-left"
                          :style="menuStyle"
                          data-test="medication-actions-menu"
                        >
                          <button
                            class="w-full px-4 py-2 body-sm text-on-surface hover:bg-surface-variant flex items-center gap-3 transition-colors"
                            @click="viewDetails(prescription)"
                          >
                            <span
                              class="material-symbols-outlined text-base text-on-surface-variant"
                              >visibility</span
                            >
                            <span>{{ t("residents.medications.actions.viewDetails") }}</span>
                          </button>
                          <button
                            v-if="canConfirm"
                            :disabled="isAdministrationPending(prescription) || prescriptionTooEarly(prescription)"
                            class="w-full px-4 py-2 body-sm font-semibold text-primary hover:bg-primary/10 flex items-center gap-3 transition-colors"
                            @click="confirmFromMenu(prescription)"
                          >
                            <span class="material-symbols-outlined text-base text-primary"
                              >check_circle</span
                            >
                            <span>{{
                              t("residents.medications.nextDose.confirmAdministration")
                            }}</span>
                          </button>
                          <button
                            v-if="canManage"
                            class="w-full px-4 py-2 body-sm text-on-surface hover:bg-surface-variant flex items-center gap-3 transition-colors"
                            @click="editPrescription(prescription)"
                          >
                            <span
                              class="material-symbols-outlined text-base text-on-surface-variant"
                              >edit</span
                            >
                            <span>{{ t("residents.medications.actions.editSchedule") }}</span>
                          </button>
                          <hr v-if="canManage" class="border-outline-variant/30 my-1" />
                          <button
                            v-if="canManage"
                            class="w-full px-4 py-2 body-sm text-secondary hover:bg-secondary/10 flex items-center gap-3 transition-colors"
                            :data-test="`btn-suspend-prescription-${prescription.id}`"
                            @click="suspend(prescription)"
                          >
                            <span class="material-symbols-outlined text-base text-secondary"
                              >pause_circle</span
                            >
                            <span>{{ t("residents.medications.actions.suspend") }}</span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>

              <div
                v-if="!filteredPrescriptions.length"
                class="flex flex-col items-center justify-center py-12 text-center px-4"
                data-test="medications-empty"
              >
                <span class="material-symbols-outlined text-[56px] text-outline mb-3"
                  >medication</span
                >
                <p class="body-md text-on-surface-variant mb-1">
                  {{ t("residents.medications.empty.title") }}
                </p>
                <p class="body-sm text-outline">
                  {{
                    hasActiveFilters
                      ? t("residents.medications.empty.adjustFilters")
                      : t("residents.medications.empty.noPrescriptions")
                  }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="detailPrescription"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        @click.self="detailPrescription = null"
      >
        <div
          class="bg-surface-container-lowest rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-outline-variant/30 flex flex-col max-h-[92vh]"
          role="dialog"
          aria-modal="true"
          :aria-label="t('residents.medications.details.ariaLabel')"
        >
          <div
            class="flex items-center justify-between p-6 border-b border-outline-variant/30 bg-surface-container-low"
          >
            <div class="flex items-center gap-3">
              <div
                class="bg-primary-container/10 p-2.5 rounded-xl flex items-center justify-center text-primary"
              >
                <span class="material-symbols-outlined text-2xl">medication</span>
              </div>
              <div>
                <h3 class="headline-md font-bold text-on-surface leading-tight">
                  {{ medicationName(detailPrescription) }}
                </h3>
                <p class="body-sm text-on-surface-variant">
                  {{ t("residents.medications.details.subtitle") }}
                </p>
              </div>
            </div>
            <button
              class="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-variant rounded-lg transition-colors"
              :title="t('common.actions.close')"
              @click="detailPrescription = null"
            >
              <span class="material-symbols-outlined text-2xl">close</span>
            </button>
          </div>
          <div class="p-6 space-y-4 overflow-y-auto flex-1">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.dosage") }}
                </p>
                <p class="body-md font-semibold text-on-surface">{{ detailPrescription.dosage }}</p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.route") }}
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ routeLabel(detailPrescription.route) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.frequency") }}
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ frequencyLabel(detailPrescription) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.status") }}
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ statusLabel(detailPrescription) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.startDate") }}
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ formatDate(detailPrescription.start_date) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  {{ t("residents.medications.details.endDate") }}
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{
                    detailPrescription.end_date
                      ? formatDate(detailPrescription.end_date)
                      : t("residents.medications.details.ongoingUse")
                  }}
                </p>
              </div>
            </div>
            <div v-if="detailPrescription.instructions">
              <p
                class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
              >
                {{ t("residents.medications.details.instructions") }}
              </p>
              <p class="body-md text-on-surface">{{ detailPrescription.instructions }}</p>
            </div>
            <div v-if="detailPrescription.prescribing_doctor">
              <p
                class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
              >
                {{ t("residents.medications.details.doctor") }}
              </p>
              <p class="body-md text-on-surface">{{ detailPrescription.prescribing_doctor }}</p>
            </div>
          </div>
          <div
            class="flex items-center justify-end gap-3 p-6 border-t border-outline-variant/30 bg-surface-container-low"
          >
            <button
              class="px-4 py-2 border border-outline-variant/50 rounded-lg label-md font-semibold text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
              @click="detailPrescription = null"
            >
              {{ t("common.actions.close") }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { usePrescriptionsStore } from "@/modules/prescriptions";
import type { Prescription } from "@/modules/prescriptions";
import { usePermission } from "@/shared/composables/usePermission";
import { useLocale } from "@/i18n";
import { parseDate } from "@/shared/utils";

const props = defineProps<{ residentId: number }>();

const router = useRouter();
const { hasRole } = usePermission();
const { t, d } = useLocale();
const store = usePrescriptionsStore();
const { prescriptions, schedules, medicationsCatalog, loading, error, pendingAdministrationIds, pendingSosIds } = storeToRefs(store);

const canManage = computed(() => hasRole(["admin", "nurse"]) && store.residentId === props.residentId);
const canConfirm = computed(() => hasRole(["admin", "nurse", "caregiver"]) && store.residentId === props.residentId);

const filterOpen = ref(false);
const openMenuId = ref<number | null>(null);

const ACTION_MENU_WIDTH = 224;
const ACTION_MENU_MARGIN = 12;
const ACTION_MENU_GAP = 8;
const ACTION_MENU_FALLBACK_HEIGHT = 220;

interface MenuViewportPosition {
  top: number;
  left: number;
}

const menuPosition = ref<MenuViewportPosition | null>(null);
const menuAnchorEl = ref<HTMLElement | null>(null);

const calculateMenuPosition = (
  anchor: DOMRect,
  menuHeight: number,
  viewport: { width: number; height: number },
): MenuViewportPosition => {
  const maxTop = Math.max(
    ACTION_MENU_MARGIN,
    viewport.height - menuHeight - ACTION_MENU_MARGIN,
  );
  let top = anchor.bottom + ACTION_MENU_GAP;
  if (top + menuHeight > viewport.height - ACTION_MENU_MARGIN) {
    const above = anchor.top - ACTION_MENU_GAP - menuHeight;
    top = above >= ACTION_MENU_MARGIN ? above : maxTop;
  }
  top = Math.min(Math.max(ACTION_MENU_MARGIN, top), maxTop);

  const maxLeft = Math.max(
    ACTION_MENU_MARGIN,
    viewport.width - ACTION_MENU_WIDTH - ACTION_MENU_MARGIN,
  );
  const left = Math.min(
    Math.max(ACTION_MENU_MARGIN, anchor.right - ACTION_MENU_WIDTH),
    maxLeft,
  );

  return { top, left };
};

const menuStyle = computed(() => {
  if (!menuPosition.value) {
    return { display: "none" };
  }
  return {
    top: `${menuPosition.value.top}px`,
    left: `${menuPosition.value.left}px`,
  };
});

const syncMenuPosition = () => {
  const anchor = menuAnchorEl.value;
  if (!anchor || openMenuId.value === null) return;

  const menuEl = anchor.parentElement?.querySelector<HTMLElement>(
    "[data-test='medication-actions-menu'], [data-test='medication-actions-menu-card']",
  );
  const menuHeight =
    menuEl?.offsetHeight ||
    menuEl?.getBoundingClientRect().height ||
    ACTION_MENU_FALLBACK_HEIGHT;

  menuPosition.value = calculateMenuPosition(
    anchor.getBoundingClientRect(),
    menuHeight,
    { width: window.innerWidth, height: window.innerHeight },
  );
};

const closeActionMenu = () => {
  openMenuId.value = null;
  menuPosition.value = null;
  menuAnchorEl.value = null;
  window.removeEventListener("resize", syncMenuPosition);
  window.removeEventListener("scroll", syncMenuPosition, true);
};

const openActionMenu = (id: number, event: Event) => {
  if (openMenuId.value === id) {
    closeActionMenu();
    return;
  }

  window.removeEventListener("resize", syncMenuPosition);
  window.removeEventListener("scroll", syncMenuPosition, true);
  openMenuId.value = id;
  menuAnchorEl.value = event.currentTarget as HTMLElement;
  syncMenuPosition();
  window.addEventListener("resize", syncMenuPosition);
  window.addEventListener("scroll", syncMenuPosition, true);
  void nextTick(syncMenuPosition);
};

onBeforeUnmount(() => {
  closeActionMenu();
});

type StatusFilterValue = "active" | "suspended" | "closed";

// `label` é getter (e não `t(...)` avaliado no setup) para o texto dos filtros
// acompanhar a troca de idioma em tempo real pelo seletor do topbar.
const statusFilters = reactive([
  {
    get label(): string {
      return t("residents.medications.filters.status.active");
    },
    value: "active" as const,
    checked: true,
  },
  {
    get label(): string {
      return t("residents.medications.filters.status.suspended");
    },
    value: "suspended" as const,
    checked: true,
  },
  {
    get label(): string {
      return t("residents.medications.filters.status.closed");
    },
    value: "closed" as const,
    checked: true,
  },
]);

const typeOptions: { label: string; value: "all" | "continuous" | "temporary" }[] = [
  {
    get label(): string {
      return t("residents.medications.filters.type.all");
    },
    value: "all",
  },
  {
    get label(): string {
      return t("residents.medications.filters.type.continuous");
    },
    value: "continuous",
  },
  {
    get label(): string {
      return t("residents.medications.filters.type.temporary");
    },
    value: "temporary",
  },
];
const typeFilter = ref<"all" | "continuous" | "temporary">("all");
const committedStatus = ref<StatusFilterValue[]>(["active", "suspended", "closed"]);
const committedType = ref<"all" | "continuous" | "temporary">("all");

const medicationMap = computed(() => {
  const map = new Map<number, string>();
  for (const med of medicationsCatalog.value) {
    map.set(med.id, med.name);
  }
  return map;
});

const medicationName = (prescription: Prescription): string => {
  return (
    medicationMap.value.get(prescription.medication_id) ??
    t("residents.medications.medicationFallback", { id: prescription.medication_id })
  );
};

const routeLabel = (route: string): string => {
  switch (route) {
    case "oral":
      return t("residents.medications.route.oral");
    case "subcutaneous":
      return t("residents.medications.route.subcutaneous");
    case "intramuscular":
      return t("residents.medications.route.intramuscular");
    case "topical":
      return t("residents.medications.route.topical");
    default:
      return t("residents.medications.route.other");
  }
};

const frequencyLabel = (prescription: Prescription): string => {
  if (prescription.frequency_type === "sos") {
    return t("residents.medications.frequency.sos");
  }
  if (prescription.interval_hours) {
    return t("residents.medications.frequency.interval", {
      interval: prescription.interval_hours,
    });
  }
  if (prescription.instructions) {
    return prescription.instructions;
  }
  if (prescription.frequency_times?.length) {
    return prescription.frequency_times.join(", ");
  }
  return t("residents.medications.frequency.notAvailable");
};

const isSos = (prescription: Prescription): boolean => prescription.frequency_type === "sos";

const statusLabel = (prescription: Prescription): string => {
  switch (prescription.status) {
    case "active":
      return t("residents.medications.status.active");
    case "suspended":
      return t("residents.medications.status.suspended");
    case "closed":
      return t("residents.medications.status.closed");
    default:
      return prescription.status;
  }
};

const statusBadgeClass = (prescription: Prescription): string => {
  switch (prescription.status) {
    case "active":
      return "bg-primary/10 text-primary";
    case "suspended":
      return "bg-secondary/10 text-secondary";
    case "closed":
      return "bg-surface-container-high text-on-surface-variant";
    default:
      return "bg-surface-container-high text-on-surface-variant";
  }
};

const typeMatches = (prescription: Prescription): boolean => {
  if (committedType.value === "all") return true;
  if (committedType.value === "continuous") {
    return prescription.end_date === null && prescription.frequency_type === "fixed";
  }
  return prescription.end_date !== null || prescription.frequency_type === "sos";
};

const filteredPrescriptions = computed(() => {
  return prescriptions.value.filter((p) => {
    const statusOk = committedStatus.value.includes(p.status);
    const typeOk = typeMatches(p);
    return statusOk && typeOk;
  });
});

const appliedFilters = computed(() => {
  const statusLen = committedStatus.value.length;
  const typeAll = committedType.value === "all";
  return statusLen !== 3 || !typeAll;
});

const hasActiveFilters = computed(() => appliedFilters.value);

const clearFilters = () => {
  statusFilters.forEach((s) => (s.checked = true));
  typeFilter.value = "all";
};

const applyFilters = () => {
  committedStatus.value = statusFilters.filter((s) => s.checked).map((s) => s.value);
  committedType.value = typeFilter.value;
  filterOpen.value = false;
};

// A single timer follows the next opening and is refreshed when the tab becomes visible.
const nowMs = ref(Date.now());
let windowTimer: number | undefined;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
const openingTime = (value?: string | null): number => value ? Date.parse(value) : Number.NaN;
const doseTooEarly = (id: number): boolean => {
  const opensAt = openingTime(schedules.value.find((schedule) => schedule.id === id)?.administrable_at);
  return Number.isFinite(opensAt) && opensAt > nowMs.value;
};
const prescriptionTooEarly = (prescription: Prescription): boolean => {
  if (isSos(prescription)) return false;
  const id = firstPendingScheduleId(prescription.id);
  return id !== null && doseTooEarly(id);
};
function scheduleNextWindow() {
  window.clearTimeout(windowTimer);
  windowTimer = undefined;
  const now = Date.now();
  nowMs.value = now;
  const next = schedules.value
    .filter((dose) => dose.status === "pending" || dose.status === "late")
    .map((dose) => openingTime(dose.administrable_at))
    .filter((time) => Number.isFinite(time) && time > now);
  if (next.length) {
    windowTimer = window.setTimeout(scheduleNextWindow, Math.min(Math.min(...next) - now + 250, MAX_TIMEOUT_MS));
  }
}
function onVisibilityChange() {
  if (document.visibilityState === "visible") scheduleNextWindow();
}
watch(schedules, scheduleNextWindow, { immediate: true, deep: true });
document.addEventListener("visibilitychange", onVisibilityChange);
onBeforeUnmount(() => {
  window.clearTimeout(windowTimer);
  document.removeEventListener("visibilitychange", onVisibilityChange);
});

// Widget "Próximo Medicamento"
interface NextDoseInfo {
  time: string;
  medicationName: string;
  meta: string;
  scheduleId: number;
  prescription: Prescription;
}

const nextDose = computed<NextDoseInfo | null>(() => {
  const pending = schedules.value
    .filter((s) => s.status === "pending" || s.status === "late")
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  const dose = pending[0];
  if (!dose) return null;

  const prescription = prescriptions.value.find((p) => p.id === dose.prescription_id);
  const name =
    dose.medication?.name ??
    medicationName(prescription ?? ({ medication_id: dose.medication_id } as Prescription));

  const parts: string[] = [];
  if (prescription?.dosage) parts.push(prescription.dosage);
  if (prescription) {
    parts.push(
      t("residents.medications.nextDose.routeMeta", { route: routeLabel(prescription.route) }),
    );
  }
  if (prescription?.instructions) parts.push(prescription.instructions);
  else if (prescription) parts.push(frequencyLabel(prescription));

  const dt = new Date(dose.scheduled_at);
  const time = Number.isNaN(dt.getTime())
    ? ""
    : d(dt, { hour: "2-digit", minute: "2-digit", hour12: false });

  return {
    time,
    medicationName: name,
    meta: parts.join(" • "),
    scheduleId: dose.id,
    prescription: prescription as Prescription,
  };
});

const confirmNextDose = async () => {
  if (!nextDose.value || store.residentId !== props.residentId || doseTooEarly(nextDose.value.scheduleId)) return;
  closeActionMenu();
  try {
    await store.confirmSchedule(nextDose.value.scheduleId);
  } catch {
    // error reflected in store
  }
};

const confirmFromMenu = async (prescription: Prescription) => {
  if (store.residentId !== props.residentId || prescriptionTooEarly(prescription)) return;
  closeActionMenu();
  if (prescription.frequency_type === "sos") {
    try {
      await store.registerSosDose(props.residentId, prescription.id);
    } catch {
      // error reflected in store
    }
    return;
  }
  try {
    const scheduleId = firstPendingScheduleId(prescription.id);
    if (scheduleId === null) {
      store.error = t("residents.medications.messages.noPendingDose");
      return;
    }
    await store.confirmSchedule(scheduleId);
  } catch {
    // error reflected in store
  }
};

const isAdministrationPending = (prescription: Prescription): boolean => {
  if (prescription.frequency_type === "sos") return pendingSosIds.value.includes(prescription.id);
  const id = firstPendingScheduleId(prescription.id);
  return id !== null && pendingAdministrationIds.value.includes(id);
};

const firstPendingScheduleId = (prescriptionId: number): number | null => {
  const eligible = schedules.value
    .filter(
      (s) =>
        s.prescription_id === prescriptionId &&
        (s.status === "pending" || s.status === "late"),
    )
    .sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    );
  return eligible.length ? eligible[0].id : null;
};

const suspend = async (prescription: Prescription) => {
  closeActionMenu();
  const confirmed = window.confirm(
    t("residents.medications.messages.confirmSuspend", {
      medication: medicationName(prescription),
    }),
  );
  if (!confirmed) return;
  try {
    await store.suspendPrescription(props.residentId, prescription.id);
  } catch {
    // error reflected in store
  }
};

const viewDetails = (prescription: Prescription) => {
  closeActionMenu();
  detailPrescription.value = prescription;
};

const editPrescription = (prescription: Prescription) => {
  closeActionMenu();
  void router.push({
    name: "medication-schedule-edit",
    params: { residentId: props.residentId, id: prescription.id },
  });
};

const detailPrescription = ref<Prescription | null>(null);

// `start_date`/`end_date` chegam como data pura ("2021-03-15"): `parseDate` evita
// o dia anterior que `new Date()` devolveria ao ler isso como UTC.
const formatDate = (value: string): string => {
  const date = parseDate(value);
  return date ? d(date, { day: "2-digit", month: "2-digit", year: "numeric" }) : t("residents.messages.unknownValue");
};

onMounted(() => {
  store.loadAll(props.residentId).catch(() => {});
});
</script>
