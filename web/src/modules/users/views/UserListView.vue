<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { AVAILABLE_ROLES, roleLabelKey, usePermission } from "@/shared/composables/usePermission";
import { useToast } from "@/shared/composables/useToast";
import { useUsersStore } from "../store";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { useAuthStore } from "@/shared/stores/auth";
import FacilitySelect from "@/modules/facilities/components/FacilitySelect.vue";
import { useTranslator } from "@/i18n";
import { extractApiErrorLocalized } from "@/shared/errors";
import type { User } from "../api";
import { canResendInvitation, canRevokeInvitation, invitationBadgeClass, invitationStatusKey, isInvitationPending } from "../invitation";

const store = useUsersStore();
const { isAdmin } = usePermission();
const { push } = useToast();
const translator = useTranslator();
const { t, te } = translator;

// Rótulo de enum com queda para o valor cru: status novo da API não pode virar
// caminho de chave na tela.
function statusLabel(status: string): string {
  const key = `users.status.${status}`;
  return te(key) ? t(key) : status;
}

const PAGE_SIZE = 8;

// Status da API — os valores seguem em inglês; só o rótulo vem do catálogo.
const USER_STATUSES = ["active", "inactive"] as const;

const authStore = useAuthStore();

/* ---------- E-mail invitation (TASK-781c) ---------- */
const invitationsEnabled = computed(() => authStore.user?.features?.invitations === true);
const invitationBusy = ref<number | null>(null);
const canResend = (user: User) => canResendInvitation(user, invitationsEnabled.value);

async function changeInvitation(user: User, action: "resend" | "revoke") {
  if (invitationBusy.value !== null) return;
  invitationBusy.value = user.id;
  try {
    await (action === "resend" ? store.resendInvitation(user.id) : store.revokeInvitation(user.id));
    const message = user.invitation ? "users.invitation.resent" : "users.invitation.queued";
    push(t(action === "resend" ? message : "users.invitation.revoked"), "success");
  } catch (failure) {
    push(extractApiErrorLocalized(translator, failure, "users.invitation.failed"), "error");
  } finally {
    invitationBusy.value = null;
  }
}

const facilityId = ref<number | null>(authStore.user?.facility_id ?? null);
const loadUsers = () => store.loadAll(facilityId.value);

onMounted(() => {
  if (isAdmin.value) {
    loadUsers();
  }
});

watch(facilityId, () => {
  page.value = 1;
  loadUsers();
});

/* ---------- Search (client-side, debounced) ---------- */
const searchInput = ref("");
const search = ref("");

let debounceTimer: ReturnType<typeof setTimeout> | undefined;
watch(searchInput, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    search.value = value;
    page.value = 1;
  }, 300);
});

/* ---------- Filters (client-side) ---------- */
const showFilters = ref(false);
const filters = reactive<{ status: string; role: string; invitation: string }>({ status: "", role: "", invitation: "" });

watch(filters, () => {
  page.value = 1;
}, { deep: true });

function clearFilters() {
  filters.status = "";
  filters.role = "";
  filters.invitation = "";
  searchInput.value = "";
  search.value = "";
  page.value = 1;
}

const hasActiveFilters = computed(
  () => !!search.value.trim() || !!filters.status || !!filters.role || !!filters.invitation,
);

const showInvitationFilter = computed(
  () => invitationsEnabled.value || !!filters.invitation || store.items.some((user) => isInvitationPending(user.invitation)),
);

/* ---------- Derived list + pagination ---------- */
const page = ref(1);

const filtered = computed(() => {
  let list = store.items;
  const query = search.value.trim().toLowerCase();
  if (query) {
    list = list.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query),
    );
  }
  if (filters.status) {
    list = list.filter((user) => user.status === filters.status);
  }
  if (filters.role) {
    list = list.filter((user) => (user.roles[0] ?? "") === filters.role);
  }
  if (filters.invitation) {
    list = list.filter((user) => isInvitationPending(user.invitation));
  }
  return [...list].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
});

const total = computed(() => filtered.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));

watch(totalPages, (value) => {
  if (page.value > value) page.value = value;
});

const paged = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;
  return filtered.value.slice(start, start + PAGE_SIZE);
});

const rangeStart = computed(() => (total.value === 0 ? 0 : (page.value - 1) * PAGE_SIZE + 1));
const rangeEnd = computed(() => Math.min(page.value * PAGE_SIZE, total.value));

/* ---------- Helpers ---------- */
function primaryRole(roles: string[] | undefined): string {
  return roles && roles.length > 0 ? roles[0] : "";
}

function initials(name: string | undefined): string {
  const safe = (name ?? "").trim();
  return (
    safe
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("") || "?"
  );
}

function roleBadgeClass(role: string): string {
  switch (role) {
    case "admin":
      return "badge badge-danger";
    case "head_nurse":
    case "nurse":
      return "badge badge-success";
    case "caregiver":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}

function statusBadgeClass(status: string): string {
  return status === "active" ? "badge badge-success" : "badge badge-muted";
}

const router = useRouter();

/* ---------- Create / Edit pages ---------- */
function openCreate() {
  router.push({ name: "user-new" });
}

/* ---------- Activate / Deactivate confirmation ---------- */
const confirm = reactive<{ open: boolean; userId: number | null; mode: "deactivate" | "reactivate" }>({
  open: false,
  userId: null,
  mode: "deactivate",
});

const confirmTitle = computed(() =>
  confirm.mode === "deactivate"
    ? t("users.confirm.deactivateTitle")
    : t("users.confirm.reactivateTitle"),
);
const confirmMessage = computed(() =>
  confirm.mode === "deactivate"
    ? t("users.confirm.deactivateMessage")
    : t("users.confirm.reactivateMessage"),
);

function askDeactivate(id: number) {
  confirm.userId = id;
  confirm.mode = "deactivate";
  confirm.open = true;
}

function askReactivate(id: number) {
  confirm.userId = id;
  confirm.mode = "reactivate";
  confirm.open = true;
}

function closeConfirm() {
  confirm.open = false;
  confirm.userId = null;
}

async function confirmStatusChange() {
  const id = confirm.userId;
  const mode = confirm.mode;
  closeConfirm();
  if (id === null) return;

  const status = mode === "deactivate" ? "inactive" : "active";
  try {
    await store.setStatus(id, status);
    push(
      status === "inactive"
        ? t("users.messages.deactivated")
        : t("users.messages.reactivated"),
      "success",
    );
  } catch {
    push(t("users.messages.statusFailed"), "error");
  }
}
</script>

<template>
  <section class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-10">

    <!-- Access denied for non-admin -->
    <div v-if="!isAdmin" class="flex flex-col items-center justify-center py-24 text-center">
      <span class="material-symbols-outlined text-6xl text-outline mb-4">lock</span>
      <h1 class="headline-md text-on-surface">
        {{ t("users.access.noPermissionTitle") }}
      </h1>
      <p class="body-md text-on-surface-variant mt-2">
        {{ t("users.access.noPermissionMessage") }}
      </p>
    </div>

    <template v-else>
    <header class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div>
        <h1 class="headline-md text-on-surface">{{ t("users.list.title") }}</h1>
        <p class="body-md text-on-surface-variant mt-1">
          {{ t("users.list.subtitle") }}
        </p>
      </div>
      <button class="btn-primary" data-test="new-user" @click="openCreate">
        <span class="material-symbols-outlined">add</span>
        {{ t("users.list.new") }}
      </button>
    </header>

    <FacilitySelect id="facility-filter" v-model="facilityId" class="mt-6 sm:max-w-xs" />

    <!-- Toolbar -->
    <div class="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="relative flex-1">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          >search</span
        >
        <input
          v-model="searchInput"
          type="search"
          data-test="search-input"
          :aria-label="t('users.list.searchAriaLabel')"
          :placeholder="t('users.list.searchPlaceholder')"
          class="field pl-10"
        />
      </div>
      <button class="btn-secondary" data-test="filter-btn" @click="showFilters = !showFilters">
        <span class="material-symbols-outlined">filter_list</span>
        {{ t("users.list.filters") }}
      </button>
    </div>

    <!-- Filter panel -->
    <div
      v-if="showFilters"
      class="mt-3 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 flex flex-wrap gap-4 items-end"
    >
      <div>
        <label class="field-label" for="filter-status">
          {{ t("users.list.filter.status") }}
        </label>
        <select id="filter-status" v-model="filters.status" class="field" data-test="filter-status">
          <option value="">{{ t("users.list.filter.all") }}</option>
          <option v-for="status in USER_STATUSES" :key="status" :value="status">
            {{ statusLabel(status) }}
          </option>
        </select>
      </div>
      <div>
        <label class="field-label" for="filter-role">
          {{ t("users.list.filter.role") }}
        </label>
        <select id="filter-role" v-model="filters.role" class="field" data-test="filter-role">
          <option value="">{{ t("users.list.filter.allRoles") }}</option>
          <option v-for="role in AVAILABLE_ROLES" :key="role" :value="role">
            {{ t(roleLabelKey(role)) }}
          </option>
        </select>
      </div>
      <div v-if="showInvitationFilter">
        <label class="field-label" for="filter-invitation">
          {{ t("users.invitation.filter.label") }}
        </label>
        <select id="filter-invitation" v-model="filters.invitation" class="field" data-test="filter-invitation">
          <option value="">{{ t("users.list.filter.all") }}</option>
          <option value="open">{{ t("users.invitation.filter.open") }}</option>
        </select>
      </div>
      <button class="btn-tertiary" data-test="clear-filters" @click="clearFilters">
        {{ t("users.list.clearFilters") }}
      </button>
    </div>

    <!-- Error state -->
    <div
      v-if="store.error"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
    >
      <span class="material-symbols-outlined text-error text-4xl">error</span>
      <p class="mt-2 body-md text-on-surface-variant">
        {{ t("users.list.error") }}
      </p>
      <button class="btn-primary mx-auto mt-4" data-test="retry" @click="loadUsers()">
        {{ t("users.list.retry") }}
      </button>
    </div>

    <!-- Loading state -->
    <div
      v-else-if="store.loading"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-hidden"
    >
      <div class="divide-y divide-outline-variant/40">
        <div v-for="n in 6" :key="n" class="flex items-center gap-4 px-4 py-4">
          <div class="w-10 h-10 rounded-full bg-surface-container-high animate-pulse"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 w-40 bg-surface-container-high animate-pulse rounded"></div>
            <div class="h-3 w-56 bg-surface-container-high animate-pulse rounded"></div>
          </div>
          <div class="h-6 w-20 bg-surface-container-high animate-pulse rounded-full"></div>
          <div class="h-6 w-16 bg-surface-container-high animate-pulse rounded-full"></div>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-else-if="paged.length === 0"
      class="mt-6 bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
    >
      <span class="material-symbols-outlined text-on-surface-variant text-4xl">group_off</span>
      <p class="mt-2 body-md text-on-surface-variant">{{ t("users.list.empty") }}</p>
      <button
        v-if="hasActiveFilters"
        class="btn-secondary mx-auto mt-4"
        data-test="clear-filters-empty"
        @click="clearFilters"
      >
        {{ t("users.list.clearFilters") }}
      </button>
    </div>

    <!-- Table (Desktop >= 768px) -->
    <div
      v-else-if="paged.length > 0"
      class="mt-6"
    >
      <!-- Mobile Cards List (< 768px) -->
      <div
        class="space-y-3 md:hidden"
        data-test="user-cards"
      >
        <div
          v-for="user in paged"
          :key="user.id"
          data-test="user-card"
          class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-4 space-y-3"
        >
          <!-- Header: Avatar, Name & Actions -->
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <img
                v-if="user.photo_url"
                :src="user.photo_url"
                :alt="user.name"
                class="w-10 h-10 rounded-full object-cover flex-shrink-0"
              />
              <div
                v-else
                class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold flex-shrink-0"
                aria-hidden="true"
              >
                {{ initials(user.name) }}
              </div>
              <div class="min-w-0">
                <p class="body-md font-bold text-on-surface truncate">{{ user.name }}</p>
                <p class="body-sm text-on-surface-variant truncate">{{ user.email }}</p>
              </div>
            </div>
            <!-- Actions -->
            <div class="flex items-center gap-1 flex-shrink-0">
              <button
                v-if="canResend(user)"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                :aria-label="t(user.invitation ? 'users.invitation.resendAria' : 'users.invitation.sendAria', { name: user.name })"
                :title="t(user.invitation ? 'users.invitation.resend' : 'users.invitation.send')"
                :disabled="invitationBusy !== null"
                :data-test="`resend-invitation-card-${user.id}`"
                @click="changeInvitation(user, 'resend')"
              >
                <span class="material-symbols-outlined text-lg">forward_to_inbox</span>
              </button>
              <button
                v-if="canRevokeInvitation(user.invitation)"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                :aria-label="t('users.invitation.revokeAria', { name: user.name })"
                :title="t('users.invitation.revoke')"
                :disabled="invitationBusy !== null"
                :data-test="`revoke-invitation-card-${user.id}`"
                @click="changeInvitation(user, 'revoke')"
              >
                <span class="material-symbols-outlined text-lg">cancel_schedule_send</span>
              </button>
              <RouterLink
                :to="{ name: 'user-edit', params: { id: user.id } }"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                :aria-label="t('users.list.aria.edit', { name: user.name })"
                :data-test="`edit-user-card-${user.id}`"
              >
                <span class="material-symbols-outlined text-lg">edit</span>
              </RouterLink>
              <button
                v-if="user.status === 'active'"
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                :aria-label="t('users.list.aria.deactivate', { name: user.name })"
                :data-test="`deactivate-user-card-${user.id}`"
                @click="askDeactivate(user.id)"
              >
                <span class="material-symbols-outlined text-lg">block</span>
              </button>
              <button
                v-else
                class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                :aria-label="t('users.list.aria.reactivate', { name: user.name })"
                :data-test="`reactivate-user-card-${user.id}`"
                @click="askReactivate(user.id)"
              >
                <span class="material-symbols-outlined text-lg">settings_backup_restore</span>
              </button>
            </div>
          </div>

          <!-- Footer details -->
          <div class="pt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between text-xs gap-2">
            <span :class="roleBadgeClass(primaryRole(user.roles))">
              {{ t(roleLabelKey(primaryRole(user.roles))) }}
            </span>
            <span :class="statusBadgeClass(user.status)">
              <span
                class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                :class="user.status === 'active' ? 'bg-primary' : 'bg-outline'"
              ></span>
              {{ statusLabel(user.status) }}
            </span>
            <span
              v-if="user.invitation"
              :class="invitationBadgeClass(user.invitation.status)"
              :data-test="`invitation-status-card-${user.id}`"
            >
              {{ t(invitationStatusKey(user.invitation.status)) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Desktop Table (>= 768px) -->
      <div class="hidden md:block bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-x-auto">
        <table data-test="user-table" class="w-full text-left border-collapse">
          <thead>
            <tr class="text-on-surface-variant body-sm uppercase">
              <th class="px-4 py-3 font-semibold">
                {{ t("users.list.table.name") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("users.list.table.email") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("users.list.table.role") }}
              </th>
              <th class="px-4 py-3 font-semibold">
                {{ t("users.list.table.status") }}
              </th>
              <th class="px-4 py-3 font-semibold text-right">
                {{ t("users.list.table.actions") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="user in paged"
              :key="user.id"
              data-test="user-row"
              class="border-t border-outline-variant/40"
            >
              <td class="px-4 py-4">
                <div class="flex items-center gap-3">
                  <img
                    v-if="user.photo_url"
                    :src="user.photo_url"
                    :alt="user.name"
                    class="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  />
                  <div
                    v-else
                    class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold flex-shrink-0"
                    aria-hidden="true"
                  >
                    {{ initials(user.name) }}
                  </div>
                  <span class="body-md text-on-surface truncate">{{ user.name }}</span>
                </div>
              </td>
              <td class="px-4 py-4 body-md text-on-surface-variant max-w-[16rem] truncate">
                {{ user.email }}
              </td>
              <td class="px-4 py-4 body-md">
                <span :class="roleBadgeClass(primaryRole(user.roles))">
                  {{ t(roleLabelKey(primaryRole(user.roles))) }}
                </span>
              </td>
              <td class="px-4 py-4 body-md">
                <span :class="statusBadgeClass(user.status)">
                  <span
                    class="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                    :class="user.status === 'active' ? 'bg-primary' : 'bg-outline'"
                  ></span>
                  {{ statusLabel(user.status) }}
                </span>
                <span
                  v-if="user.invitation"
                  class="ml-2"
                  :class="invitationBadgeClass(user.invitation.status)"
                  :data-test="`invitation-status-${user.id}`"
                >
                  {{ t(invitationStatusKey(user.invitation.status)) }}
                </span>
              </td>
              <td class="px-4 py-4 text-right whitespace-nowrap">
                <button
                  v-if="canResend(user)"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t(user.invitation ? 'users.invitation.resendAria' : 'users.invitation.sendAria', { name: user.name })"
                  :title="t(user.invitation ? 'users.invitation.resend' : 'users.invitation.send')"
                  :disabled="invitationBusy !== null"
                  :data-test="`resend-invitation-${user.id}`"
                  @click="changeInvitation(user, 'resend')"
                >
                  <span class="material-symbols-outlined">forward_to_inbox</span>
                </button>
                <button
                  v-if="canRevokeInvitation(user.invitation)"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t('users.invitation.revokeAria', { name: user.name })"
                  :title="t('users.invitation.revoke')"
                  :disabled="invitationBusy !== null"
                  :data-test="`revoke-invitation-${user.id}`"
                  @click="changeInvitation(user, 'revoke')"
                >
                  <span class="material-symbols-outlined">cancel_schedule_send</span>
                </button>
                <RouterLink
                  :to="{ name: 'user-edit', params: { id: user.id } }"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t('users.list.aria.edit', { name: user.name })"
                  :data-test="`edit-user-${user.id}`"
                >
                  <span class="material-symbols-outlined">edit</span>
                </RouterLink>
                <button
                  v-if="user.status === 'active'"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                  :aria-label="t('users.list.aria.deactivate', { name: user.name })"
                  :data-test="`deactivate-user-${user.id}`"
                  @click="askDeactivate(user.id)"
                >
                  <span class="material-symbols-outlined">block</span>
                </button>
                <button
                  v-else
                  class="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
                  :aria-label="t('users.list.aria.reactivate', { name: user.name })"
                  :data-test="`reactivate-user-${user.id}`"
                  @click="askReactivate(user.id)"
                >
                  <span class="material-symbols-outlined">settings_backup_restore</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pagination -->
    <div
      v-if="!store.loading && !store.error && paged.length > 0"
      class="mt-4 flex items-center justify-between"
    >
      <p data-test="pagination-info" class="body-sm text-on-surface-variant">
        {{
          t("users.list.pagination.summary", {
            start: rangeStart,
            end: rangeEnd,
            total,
          })
        }}
      </p>
      <div class="flex gap-2">
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="prev-page"
          :aria-label="t('users.list.pagination.previousAriaLabel')"
          :disabled="page <= 1"
          @click="page--"
        >
          <span class="material-symbols-outlined">chevron_left</span>
        </button>
        <button
          class="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          data-test="next-page"
          :aria-label="t('users.list.pagination.nextAriaLabel')"
          :disabled="page >= totalPages"
          @click="page++"
        >
          <span class="material-symbols-outlined">chevron_right</span>
        </button>
      </div>
    </div>

    <!-- Activate / Deactivate confirmation -->
    <AppConfirmDialog
      :open="confirm.open"
      :title="confirmTitle"
      :message="confirmMessage"
      :confirm-text="
        confirm.mode === 'deactivate'
          ? t('users.confirm.deactivateAction')
          : t('users.confirm.reactivateAction')
      "
      @confirm="confirmStatusChange"
      @close="closeConfirm"
    />
    </template>
  </section>
</template>