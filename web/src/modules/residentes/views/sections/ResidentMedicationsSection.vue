<template>
  <div>
    <div class="flex items-center justify-between mb-4 flex-wrap gap-4">
      <h3 class="headline-md font-semibold text-on-surface">Gestão de Medicamentos</h3>
      <button
        v-if="canManage"
        class="bg-primary text-on-primary label-md font-semibold py-2 px-4 rounded-md shadow-sm hover:shadow-md transition-shadow flex items-center gap-2"
        data-test="btn-add-prescription"
        title="Criar agendamento de medicamento"
        @click="
          router.push({
            name: 'medication-schedule-new',
            query: { resident: String(props.residentId) },
          })
        "
      >
        <span class="material-symbols-outlined text-sm">more_time</span>
        <span>Novo Agendamento</span>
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
                Próximo Medicamento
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
                @click="confirmNextDose"
              >
                <span class="material-symbols-outlined">check_circle</span>
                Confirmar Administração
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
                      ? "Todas as doses de hoje foram administradas"
                      : "Nenhuma dose agendada para hoje."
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
              <h4 class="font-semibold text-on-surface">Medicamentos em Uso</h4>
              <div class="relative">
                <button
                  class="p-1.5 text-on-primary bg-primary rounded-md transition-colors flex items-center gap-1 label-md text-xs font-semibold shadow-sm"
                  title="Filtrar Medicamentos"
                  data-test="btn-medications-filter"
                  @click="filterOpen = !filterOpen"
                >
                  <span class="material-symbols-outlined text-sm">filter_list</span>
                  <span>Filtros</span>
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
                      Filtrar Lista
                    </span>
                    <button
                      class="text-xs text-outline hover:text-primary transition-colors font-semibold"
                      data-test="btn-clear-medication-filters"
                      @click="clearFilters"
                    >
                      Limpar
                    </button>
                  </div>
                  <div class="space-y-2">
                    <span class="text-xs font-semibold text-outline uppercase tracking-wider block"
                      >Status</span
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
                    <span class="text-xs font-semibold text-outline uppercase tracking-wider block"
                      >Tipo</span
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
                      Aplicar Filtros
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
                        :title="`Ações para ${medicationName(prescription)}`"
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
                          <span>Visualizar Detalhes</span>
                        </button>
                        <button
                          v-if="canConfirm"
                          class="w-full px-4 py-2 body-sm font-semibold text-primary hover:bg-primary/10 flex items-center gap-3 transition-colors"
                          @click="confirmFromMenu(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-primary"
                            >check_circle</span
                          >
                          <span>Confirmar Administração</span>
                        </button>
                        <button
                          v-if="canManage"
                          class="w-full px-4 py-2 body-sm text-on-surface hover:bg-surface-variant flex items-center gap-3 transition-colors"
                          @click="editPrescription(prescription)"
                        >
                          <span class="material-symbols-outlined text-base text-on-surface-variant"
                            >edit</span
                          >
                          <span>Editar Agendamento</span>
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
                          <span>Suspender Medicamento</span>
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
                    <th class="p-4 font-semibold">Medicamento</th>
                    <th class="p-4 font-semibold">Dosagem</th>
                    <th class="p-4 font-semibold">Frequência</th>
                    <th class="p-4 font-semibold">Via</th>
                    <th class="p-4 font-semibold">Status</th>
                    <th class="p-4 font-semibold text-right">Ações</th>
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
                          :title="`Ações para ${medicationName(prescription)}`"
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
                            <span>Visualizar Detalhes</span>
                          </button>
                          <button
                            v-if="canConfirm"
                            class="w-full px-4 py-2 body-sm font-semibold text-primary hover:bg-primary/10 flex items-center gap-3 transition-colors"
                            @click="confirmFromMenu(prescription)"
                          >
                            <span class="material-symbols-outlined text-base text-primary"
                              >check_circle</span
                            >
                            <span>Confirmar Administração</span>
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
                            <span>Editar Agendamento</span>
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
                            <span>Suspender Medicamento</span>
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
                <p class="body-md text-on-surface-variant mb-1">Nenhum medicamento encontrado</p>
                <p class="body-sm text-outline">
                  {{
                    hasActiveFilters
                      ? "Ajuste os filtros para encontrar prescrições."
                      : "Nenhuma prescrição registrada para este residente."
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
          aria-label="Detalhes do Medicamento"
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
                <p class="body-sm text-on-surface-variant">Detalhes da prescrição</p>
              </div>
            </div>
            <button
              class="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-variant rounded-lg transition-colors"
              title="Fechar"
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
                  Dosagem
                </p>
                <p class="body-md font-semibold text-on-surface">{{ detailPrescription.dosage }}</p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  Via
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ routeLabel(detailPrescription.route) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  Frequência
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ frequencyLabel(detailPrescription) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  Status
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ statusLabel(detailPrescription) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  Início
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{ formatDate(detailPrescription.start_date) }}
                </p>
              </div>
              <div>
                <p
                  class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
                >
                  Fim
                </p>
                <p class="body-md font-semibold text-on-surface">
                  {{
                    detailPrescription.end_date
                      ? formatDate(detailPrescription.end_date)
                      : "Uso Contínuo"
                  }}
                </p>
              </div>
            </div>
            <div v-if="detailPrescription.instructions">
              <p
                class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
              >
                Instruções
              </p>
              <p class="body-md text-on-surface">{{ detailPrescription.instructions }}</p>
            </div>
            <div v-if="detailPrescription.prescribing_doctor">
              <p
                class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1"
              >
                Médico Prescritor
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
              Fechar
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { usePrescriptionsStore } from "@/modules/prescriptions";
import type { Prescription } from "@/modules/prescriptions";
import { usePermission } from "@/shared/composables/usePermission";

const props = defineProps<{ residentId: number }>();

const router = useRouter();
const { hasRole } = usePermission();
const store = usePrescriptionsStore();
const { prescriptions, schedules, medicationsCatalog, loading, error } = storeToRefs(store);

const canManage = computed(() => hasRole(["admin", "nurse"]));
const canConfirm = computed(() => hasRole(["admin", "nurse", "caregiver"]));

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

const statusFilters = reactive([
  { label: "Ativos", value: "active" as const, checked: true },
  { label: "Suspensos", value: "suspended" as const, checked: true },
  { label: "Concluídos", value: "closed" as const, checked: true },
]);

const typeOptions: { label: string; value: "all" | "continuous" | "temporary" }[] = [
  { label: "Todos", value: "all" },
  { label: "Contínuo", value: "continuous" },
  { label: "Temporário (SOS)", value: "temporary" },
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
    `Medicamento #${prescription.medication_id}`
  );
};

const routeLabel = (route: string): string => {
  switch (route) {
    case "oral":
      return "Oral";
    case "subcutaneous":
      return "Subcutânea";
    case "intramuscular":
      return "Intramuscular";
    case "topical":
      return "Tópica";
    default:
      return "Outra";
  }
};

const frequencyLabel = (prescription: Prescription): string => {
  if (prescription.frequency_type === "sos") {
    return "Se dor (SOS)";
  }
  if (prescription.interval_hours) {
    return `${prescription.interval_hours}/${prescription.interval_hours}h`;
  }
  if (prescription.instructions) {
    return prescription.instructions;
  }
  if (prescription.frequency_times?.length) {
    return prescription.frequency_times.join(", ");
  }
  return "—";
};

const isSos = (prescription: Prescription): boolean => prescription.frequency_type === "sos";

const statusLabel = (prescription: Prescription): string => {
  if (isSos(prescription)) return "Condicional";
  switch (prescription.status) {
    case "active":
      return "Ativo";
    case "suspended":
      return "Suspenso";
    case "closed":
      return "Concluído";
    default:
      return prescription.status;
  }
};

const statusBadgeClass = (prescription: Prescription): string => {
  if (isSos(prescription)) return "bg-tertiary/10 text-tertiary";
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
  if (prescription) parts.push(`Via ${routeLabel(prescription.route)}`);
  if (prescription?.instructions) parts.push(prescription.instructions);
  else if (prescription) parts.push(frequencyLabel(prescription));

  const dt = new Date(dose.scheduled_at);
  const time = Number.isNaN(dt.getTime())
    ? ""
    : dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false });

  return {
    time,
    medicationName: name,
    meta: parts.join(" • "),
    scheduleId: dose.id,
    prescription: prescription as Prescription,
  };
});

const confirmNextDose = async () => {
  if (!nextDose.value) return;
  closeActionMenu();
  try {
    await store.confirmSchedule(nextDose.value.scheduleId);
  } catch {
    // error reflected in store
  }
};

const confirmFromMenu = async (prescription: Prescription) => {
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
      store.error = "Não há dose pendente para confirmar neste agendamento.";
      return;
    }
    await store.confirmSchedule(scheduleId);
  } catch {
    // error reflected in store
  }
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
  const confirmed = window.confirm(`Suspender o medicamento ${medicationName(prescription)}?`);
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

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

onMounted(() => {
  store.loadAll(props.residentId).catch(() => {});
});
</script>
