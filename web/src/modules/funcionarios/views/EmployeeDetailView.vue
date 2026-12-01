<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useEmployeeStore } from "@/modules/funcionarios";
import { roleLabelKey, usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import { i18n } from "@/i18n";
import { formatDate, parseDate } from "@/shared/utils";
import type { EmployeeStatus } from "@/modules/funcionarios/types";
import { useLocale } from "@/i18n";
import {
  employeeCpfLabel,
  employeeInitials,
  employeePositionBadgeClass,
  employeeStatusBadgeClass,
  employeeStatusDotClass,
  employeeStatusLabelKey,
} from "@/modules/funcionarios/domain";

const route = useRoute();
const router = useRouter();
const store = useEmployeeStore();
const { t, te, d, locale } = useLocale();
const { push } = useToast();
const { isAdmin, hasRole } = usePermission();

const translator: Translator = { t: i18n.global.t, te: i18n.global.te };

const employeeId = computed(() => Number(route.params.id));

const loading = ref(false);
const loadError = ref<string | null>(null);
const toggling = ref(false);

const employee = computed(() => store.currentEmployee);

const loadEmployee = async () => {
  loading.value = true;
  loadError.value = null;
  try {
    await store.fetchOne(employeeId.value);
  } catch (e: unknown) {
    loadError.value = extractApiErrorLocalized(translator, e, "employees.messages.notFound");
  } finally {
    loading.value = false;
  }
};

onMounted(loadEmployee);

watch(
  () => route.params.id,
  () => {
    loadEmployee();
  },
);

const nextStatus = computed<EmployeeStatus>(() =>
  employee.value?.status === "active" ? "inactive" : "active",
);

const toggleLabel = computed(() =>
  nextStatus.value === "active"
    ? t("employees.detail.toggle.activate")
    : t("employees.detail.toggle.deactivate"),
);

// Rótulo de enum com queda para o valor cru.
function statusLabel(status: string): string {
  const key = employeeStatusLabelKey(status);
  return te(key) ? t(key) : status;
}

// Datas formatadas na view (nunca no domain) para respeitar o locale ativo.
function dateLabel(value: string | null | undefined): string {
  const date = value ? parseDate(value) : null;
  return date ? d(date) : "—";
}

const toggleStatus = async () => {
  if (!employee.value || toggling.value) return;
  toggling.value = true;
  const target = nextStatus.value;
  try {
    await store.update(employee.value.id, { status: target });
    push(
      target === "active"
        ? t("employees.messages.activated")
        : t("employees.messages.deactivated"),
      "success",
    );
  } catch (e: unknown) {
    push(extractApiErrorLocalized(translator, e, "employees.messages.statusFailed"), "error");
  } finally {
    toggling.value = false;
  }
};

const goToEdit = () => {
  router.push({ name: "funcionarios-edit", params: { id: employeeId.value } });
};

// Escala semanal (TASK-703): mesmos papéis da rota `staff-schedule`. A escala é
// do USUÁRIO, então só quem tem acesso ao sistema (`user_id`) pode ter uma.
const canManageSchedule = computed(
  () => hasRole(["admin", "nurse"]) && employee.value?.user_id != null,
);

const goToSchedule = () => {
  if (employee.value?.user_id == null) return;
  router.push({ name: "staff-schedule", params: { userId: employee.value.user_id } });
};

const goBack = () => {
  router.push({ name: "funcionarios-list" });
};
</script>

<template>
  <section class="w-full max-w-5xl mx-auto px-4 sm:px-6 py-10" data-test="employee-detail">
    <!-- Breadcrumb -->
    <nav
      class="mb-6 flex items-center text-on-surface-variant body-sm"
      :aria-label="t('employees.form.breadcrumbAriaLabel')"
    >
      <button
        @click="goBack"
        class="hover:text-primary transition-colors flex items-center gap-1 font-medium"
      >
        {{ t("employees.list.title") }}
      </button>
      <span class="material-symbols-outlined mx-2 text-[16px] text-outline">chevron_right</span>
      <span class="font-bold text-on-surface">
        {{ employee?.name || t("employees.detail.loading") }}
      </span>
    </nav>

    <!-- Loading -->
    <div v-if="loading" aria-busy="true" class="space-y-6">
      <div class="h-40 bg-surface-container-high rounded-xl animate-pulse" />
      <div class="h-12 bg-surface-container-high rounded-lg animate-pulse w-1/2" />
      <div class="h-40 bg-surface-container-high rounded-xl animate-pulse" />
    </div>

    <!-- Error -->
    <div
      v-else-if="loadError"
      class="rounded-xl p-6 bg-error-container text-on-error-container body-md"
      role="alert"
    >
      <div class="flex items-start gap-3">
        <span class="material-symbols-outlined">error</span>
        <div>
          <p>{{ loadError }}</p>
          <button class="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-error-container/10 text-on-error-container font-semibold" @click="loadEmployee">
            {{ t("employees.detail.retry") }}
          </button>
        </div>
      </div>
    </div>

    <!-- Content -->
    <template v-else-if="employee">
      <!-- Header -->
      <header class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div class="flex items-center gap-4">
          <img
            v-if="employee.photo_url"
            :src="employee.photo_url"
            :alt="employee.name"
            class="w-16 h-16 rounded-full object-cover flex-shrink-0 border border-surface-variant"
          />
          <div
            v-else
            class="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-xl flex-shrink-0"
            aria-hidden="true"
          >
            {{ employeeInitials(employee.name) }}
          </div>
          <div>
            <h1 class="headline-md text-on-surface font-bold" data-test="employee-name">
              {{ employee.name }}
            </h1>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <span
                v-if="employee.position"
                :class="employeePositionBadgeClass(employee.position.name)"
                data-test="position-badge"
              >
                {{ employee.position.name }}
              </span>
              <span :class="employeeStatusBadgeClass(employee.status)" data-test="status-badge">
                <span
                  class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                  :class="employeeStatusDotClass(employee.status)"
                ></span>
                {{ statusLabel(employee.status) }}
              </span>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <button
            v-if="canManageSchedule"
            class="btn-secondary inline-flex items-center gap-2"
            data-test="open-schedule"
            @click="goToSchedule"
          >
            <span class="material-symbols-outlined">calendar_month</span>
            {{ t("staff.schedule.entry") }}
          </button>
          <button v-if="isAdmin" class="btn-primary inline-flex items-center gap-2" data-test="edit-employee" @click="goToEdit">
            <span class="material-symbols-outlined">edit</span>
            {{ t("employees.detail.edit") }}
          </button>
        </div>
      </header>

      <!-- Informações Principais -->
      <section class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-6 mb-6">
        <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">contact_page</span>
          {{ t("employees.detail.sections.main") }}
        </h2>
        <dl class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">person</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.name") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold">{{ employee.name }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">email</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.email") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold break-all" data-test="employee-email">{{ employee.email }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">phone</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.phone") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-phone">{{ employee.phone || "—" }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">cake</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.birthDate") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-birth-date">{{ dateLabel(employee.birth_date) }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">fingerprint</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.cpf") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-cpf">{{ employeeCpfLabel(employee.cpf) }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">badge</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.position") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-position">{{ employee.position?.name || "—" }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">meeting_room</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.wing") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-wing">
                {{ employee.wing ? employee.wing.name : "—" }}
              </dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">today</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.admission") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-admission-date">{{ dateLabel(employee.admission_date) }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">clinical_notes</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.registry") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-registry">{{ employee.registry || "—" }}</dd>
            </div>
          </div>
        </dl>
      </section>

      <!-- Vínculo de Acesso -->
        <section class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-6 mb-6">
          <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
            <span class="material-symbols-outlined">lock_person</span>
            {{ t("employees.detail.sections.access") }}
          </h2>
          <div v-if="employee.access" class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">alternate_email</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.linkedLogin") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold break-all" data-test="employee-access-email">{{ employee.access.email }}</dd>
              <dd class="body-sm text-on-surface-variant mt-1" data-test="employee-access-role">
                {{ employee.access.role ? t(roleLabelKey(employee.access.role)) : t("employees.form.access.noRole") }}
              </dd>
            </div>
          </div>
          <div v-else class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">person_off</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.accessAccount") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold mt-1" data-test="employee-no-access">
                {{ t("employees.detail.noAccessAccount") }}
              </dd>
            </div>
          </div>
        </section>

      <!-- Status + Ações Rápidas -->
      <section class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-6">
        <h2 class="headline-sm font-semibold text-primary mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined">toggle_on</span>
          {{ t("employees.detail.sections.status") }}
        </h2>
        <dl class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">schedule</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.createdAt") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-created-at">{{ formatDate(employee.created_at, locale) }}</dd>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-on-surface-variant">update</span>
            <div>
              <dt class="label-sm text-on-surface-variant">
                {{ t("employees.detail.labels.updatedAt") }}
              </dt>
              <dd class="body-md text-on-surface font-semibold" data-test="employee-updated-at">{{ formatDate(employee.updated_at, locale) }}</dd>
            </div>
          </div>
        </dl>

        <!-- Ações Rápidas -->
        <div v-if="isAdmin" class="mt-6 pt-6 border-t border-outline-variant/40">
          <h3 class="body-md font-semibold text-on-surface mb-3">
            {{ t("employees.detail.sections.quickActions") }}
          </h3>
          <button
            class="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-colors"
            :class="
              nextStatus === 'active'
                ? 'btn-secondary'
                : 'bg-error-container text-on-error-container hover:bg-error/20'
            "
            :disabled="toggling"
            :data-test="`toggle-status-${employee.status}`"
            @click="toggleStatus"
          >
            <span class="material-symbols-outlined">{{ nextStatus === "active" ? "check_circle" : "block" }}</span>
            {{ toggling ? t("employees.form.actions.saving") : toggleLabel }}
          </button>
        </div>
      </section>
    </template>
  </section>
</template>
