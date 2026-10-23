<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import { useMedicationsModuleStore } from "../store";
import { useTranslator } from "@/i18n";
import { useToast } from "@/shared/composables/useToast";
import { extractApiErrorLocalized, type Translator } from "@/shared/errors";
import type { StorageLocation } from "../api";
import {
  createStorageLocation as apiCreate,
  deleteStorageLocation as apiDelete,
  updateStorageLocation as apiUpdate,
} from "../api";

const { t, te } = useTranslator();
const translator = { t, te } satisfies Translator;
const store = useMedicationsModuleStore();
const { push } = useToast();

const searchQuery = ref("");
const showDialog = ref(false);
const dialogMode = ref<"create" | "edit">("create");
const editingLocation = ref<StorageLocation | null>(null);
const submitting = ref(false);

const formErrors = ref<Record<string, string>>({});

const initialForm = () => ({
  name: "",
  code: "",
  description: "",
  icon: "shelves",
  is_active: true,
});

const form = reactive(initialForm());

const { storageLocations, loading } = storeToRefs(store);

/**
 * Ícones fixos para local de armazenamento. Cobrem os 4 que o
 * StorageLocationSeeder grava (`shelves`, `kitchen`, `vpn_key`,
 * `local_pharmacy`) mais os demais casos do domínio, até o cofre.
 */
const ICON_OPTIONS = [
  { value: "shelves", labelKey: "medications.storageLocations.icons.shelves" },
  { value: "inventory_2", labelKey: "medications.storageLocations.icons.inventory" },
  { value: "kitchen", labelKey: "medications.storageLocations.icons.fridge" },
  { value: "ac_unit", labelKey: "medications.storageLocations.icons.coldRoom" },
  { value: "local_pharmacy", labelKey: "medications.storageLocations.icons.pharmacy" },
  { value: "medication", labelKey: "medications.storageLocations.icons.medication" },
  { value: "science", labelKey: "medications.storageLocations.icons.lab" },
  { value: "warehouse", labelKey: "medications.storageLocations.icons.warehouse" },
  { value: "lock", labelKey: "medications.storageLocations.icons.safe" },
  { value: "vpn_key", labelKey: "medications.storageLocations.icons.safeKey" },
] as const;

interface IconOption {
  value: string;
  labelKey: string;
}

/**
 * Um registro já salvo pode ter um ícone fora da lista. Sem este fallback o
 * `<select>` renderizaria vazio (a opção não existe) e salvar de novo trocaria
 * o ícone sem o usuário perceber.
 */
const iconSelectOptions = computed<readonly IconOption[]>(() => {
  const known = ICON_OPTIONS.some((o) => o.value === form.icon);
  if (known || !form.icon) return ICON_OPTIONS;
  return [{ value: form.icon, labelKey: form.icon }, ...ICON_OPTIONS];
});

onMounted(() => {
  store.loadStorageLocations();
});

const displayedLocations = computed(() => {
  const query = searchQuery.value.toLowerCase();
  if (!query) return [...storageLocations.value];
  return storageLocations.value.filter((l) =>
    l.name.toLowerCase().includes(query) ||
    l.code.toLowerCase().includes(query) ||
    (l.description?.toLowerCase() ?? "").includes(query),
  );
});

function openCreate() {
  dialogMode.value = "create";
  editingLocation.value = null;
  Object.assign(form, initialForm());
  formErrors.value = {};
  showDialog.value = true;
}

function openEdit(location: StorageLocation) {
  dialogMode.value = "edit";
  editingLocation.value = location;
  form.name = location.name;
  form.code = location.code;
  form.description = location.description ?? "";
  form.icon = location.icon ?? "shelves";
  form.is_active = location.is_active;
  formErrors.value = {};
  showDialog.value = true;
}

function closeDialog() {
  showDialog.value = false;
  editingLocation.value = null;
  Object.assign(form, initialForm());
  formErrors.value = {};
}

function validate(): boolean {
  const next: Record<string, string> = {};
  if (!form.name.trim()) next.name = t("medications.storageLocations.nameRequired");
  if (!form.code.trim()) next.code = t("medications.storageLocations.codeRequired");
  formErrors.value = next;
  return Object.keys(next).length === 0;
}

async function submit() {
  if (!validate() || submitting.value) return;
  submitting.value = true;
  try {
    if (dialogMode.value === "create") {
      await apiCreate({
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim() || null,
        icon: form.icon,
        is_active: form.is_active,
      });
      push(t("medications.storageLocations.createSuccess"), "success");
    } else if (dialogMode.value === "edit" && editingLocation.value) {
      await apiUpdate(editingLocation.value.id, {
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim() || null,
        icon: form.icon,
        is_active: form.is_active,
      });
      push(t("medications.storageLocations.updateSuccess"), "success");
    }
    closeDialog();
    await store.loadStorageLocations();
  } catch (e) {
    const msg = extractApiErrorLocalized(translator, e, "medications.messages.medicationUpdateError");
    const fieldErrors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })
      ?.response?.data?.errors;
    if (fieldErrors?.code?.length) {
      formErrors.value.code = t("medications.storageLocations.codeTaken");
      push(t("medications.storageLocations.codeTaken"), "error");
    } else {
      push(msg, "error");
    }
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(location: StorageLocation) {
  if (!confirm(t("medications.storageLocations.confirmDelete"))) return;
  try {
    await apiDelete(location.id);
    push(t("medications.storageLocations.deleteSuccess"), "success");
    await store.loadStorageLocations();
  } catch (e) {
    push(
      extractApiErrorLocalized(
        translator,
        e,
        "medications.storageLocations.deleteError",
      ),
      "error",
    );
  }
}

function iconFor(location: StorageLocation): string {
  return location.icon || "shelves";
}

/**
 * Rótulo de uma opção de ícone. Ícone legado fora da lista não tem chave no
 * catálogo — cai para o valor cru para não imprimir caminho de chave na tela.
 */
function iconOptionLabel(labelKey: string): string {
  return te(labelKey) ? t(labelKey) : labelKey;
}
</script>

<template>
  <div class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-10" data-test="storage-locations-page">
    <!-- Header -->
    <header class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
      <div>
        <h1 class="text-2xl md:text-3xl font-bold text-on-surface" data-test="page-title">
          {{ t("medications.storageLocations.title") }}
        </h1>
        <p class="text-sm text-on-surface-variant mt-1" data-test="page-subtitle">
          {{ t("medications.storageLocations.subtitle") }}
        </p>
      </div>
      <button
        type="button"
        data-test="btn-add"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors shadow-sm"
        @click="openCreate"
      >
        <span class="material-symbols-outlined text-[18px]">add</span>
        {{ t("medications.storageLocations.addButton") }}
      </button>
    </header>

    <!-- Loading -->
    <div
      v-if="loading"
      class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] overflow-hidden"
      data-test="loading"
    >
      <div class="divide-y divide-outline-variant/40">
        <div v-for="n in 6" :key="n" class="flex items-center gap-4 px-4 py-3">
          <div class="h-4 bg-surface-container-high animate-pulse rounded w-1/4"></div>
          <div class="h-4 bg-surface-container-high animate-pulse rounded w-1/3"></div>
          <div class="h-4 bg-surface-container-high animate-pulse rounded w-1/6"></div>
          <div class="h-4 bg-surface-container-high animate-pulse rounded w-1/12"></div>
        </div>
      </div>
    </div>

    <!-- Error -->
    <div
      v-else-if="store.error && displayedLocations.length === 0"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
      data-test="error"
    >
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined">error</span>
        <span>{{ store.error }}</span>
      </div>
    </div>

    <!-- Table -->
    <div
      v-else-if="displayedLocations.length > 0"
      class="mt-6 overflow-x-auto"
    >
      <table class="w-full divide-y divide-outline-variant/40" data-test="locations-table">
        <thead>
          <tr>
            <th class="px-4 py-2 text-left text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {{ t("medications.storageLocations.nameLabel") }}
            </th>
            <th class="px-4 py-2 text-left text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {{ t("medications.storageLocations.codeLabel") }}
            </th>
            <th class="px-4 py-2 text-left text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {{ t("medications.storageLocations.iconLabel") }}
            </th>
            <th class="px-4 py-2 text-left text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {{ t("medications.storageLocations.activeLabel") }}
            </th>
            <th class="px-4 py-2 text-right text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              —
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant/40">
          <tr
            v-for="loc in displayedLocations"
            :key="loc.id"
            :data-test="`location-row-${loc.id}`"
          >
            <td class="px-4 py-3 text-sm text-on-surface">{{ loc.name }}</td>
            <td class="px-4 py-3 text-sm text-on-surface-variant">{{ loc.code }}</td>
            <td class="px-4 py-3 text-sm text-on-surface-variant">
              <span class="material-symbols-outlined text-[18px]">{{ iconFor(loc) }}</span>
            </td>
            <td class="px-4 py-3 text-sm">
              <span
                :class="loc.is_active ? 'text-green-600' : 'text-outline-variant'"
                class="font-medium"
              >
                {{ loc.is_active ? t("medications.storageLocations.activeLabel") : t("medications.storageLocations.inactiveLabel") }}
              </span>
            </td>
            <td class="px-4 py-3 text-right space-x-1">
              <button
                type="button"
                :data-test="`edit-${loc.id}`"
                class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-variant hover:bg-surface-variant transition-colors"
                @click="openEdit(loc)"
              >
                <span class="material-symbols-outlined text-sm">edit</span>
              </button>
              <button
                type="button"
                :data-test="`delete-${loc.id}`"
                class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                @click="handleDelete(loc)"
              >
                <span class="material-symbols-outlined text-sm">delete</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Empty state -->
    <div
      v-else
      class="mt-6 bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-[var(--shadow-soft)] p-10 text-center"
      data-test="empty"
    >
      <span class="material-symbols-outlined text-on-surface-variant text-4xl">shelves</span>
      <p class="mt-2 body-md text-on-surface-variant">
        {{ t("medications.storageLocations.emptyText") }}
      </p>
      <button
        class="btn-primary mx-auto mt-4"
        data-test="btn-add-empty"
        @click="openCreate"
      >
        {{ t("medications.storageLocations.addButton") }}
      </button>
    </div>

    <!-- Dialog overlay -->
    <div
      v-if="showDialog"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      data-test="dialog-overlay"
      @click.self="closeDialog"
    >
      <div
        class="bg-surface-container-lowest rounded-2xl shadow-xl w-full max-w-lg mx-4 p-6"
        data-test="storage-location-dialog"
      >
        <h2 class="text-xl font-bold text-on-surface mb-4">
          {{
            dialogMode === "create"
              ? t("medications.storageLocations.addButton")
              : t("medications.storageLocations.editButton")
          }}
        </h2>

        <form
          class="space-y-4"
          @submit.prevent="submit"
          data-test="storage-location-form"
        >
          <!-- Name -->
          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-semibold text-on-surface">
              {{ t("medications.storageLocations.nameLabel") }} <span class="text-error">*</span>
            </label>
            <input
              v-model="form.name"
              type="text"
              data-test="field-name"
              :placeholder="t('medications.storageLocations.namePlaceholder')"
              class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
            />
            <p v-if="formErrors.name" class="text-xs text-error">{{ formErrors.name }}</p>
          </div>

          <!-- Code -->
          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-semibold text-on-surface">
              {{ t("medications.storageLocations.codeLabel") }} <span class="text-error">*</span>
            </label>
            <input
              v-model="form.code"
              type="text"
              data-test="field-code"
              :placeholder="t('medications.storageLocations.codePlaceholder')"
              class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent font-mono"
            />
            <p class="text-xs text-on-surface-variant">
              {{ t("medications.storageLocations.codeHelp") }}
            </p>
            <p v-if="formErrors.code" class="text-xs text-error">{{ formErrors.code }}</p>
          </div>

          <!-- Description -->
          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-semibold text-on-surface">
              {{ t("medications.storageLocations.descriptionLabel") }}
            </label>
            <textarea
              v-model="form.description"
              rows="2"
              data-test="field-description"
              :placeholder="t('medications.storageLocations.descriptionPlaceholder')"
              class="w-full bg-surface-container-low text-on-surface text-sm px-4 py-3 rounded-xl placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary border border-transparent resize-none"
            ></textarea>
          </div>

          <!-- Icon -->
          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-semibold text-on-surface">
              {{ t("medications.storageLocations.iconLabel") }}
            </label>
            <div class="relative">
              <span
                class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
                >{{ form.icon }}</span
              >
              <select
                v-model="form.icon"
                data-test="field-icon"
                class="w-full bg-surface-container-low text-on-surface text-sm pl-11 pr-10 py-3 rounded-xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary border border-transparent"
              >
                <option
                  v-for="opt in iconSelectOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ iconOptionLabel(opt.labelKey) }}
                </option>
              </select>
              <span
                class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-outline text-[20px] pointer-events-none"
                >expand_more</span
              >
            </div>
            <p class="text-xs text-on-surface-variant">
              {{ t("medications.storageLocations.iconHelp") }}
            </p>
          </div>

          <!-- Active toggle -->
          <div class="flex items-center gap-3">
            <input
              v-model="form.is_active"
              id="field-active"
              type="checkbox"
              data-test="field-active"
              class="w-5 h-5 rounded accent-primary cursor-pointer"
            />
            <label for="field-active" class="text-sm font-semibold text-on-surface cursor-pointer">
              {{ t("medications.storageLocations.activeLabel") }}
            </label>
          </div>

          <p class="text-xs text-on-surface-variant">
            {{ t("medications.storageLocations.activeHint") }}
          </p>
        </form>

        <!-- Actions -->
        <div class="mt-6 flex justify-end gap-3 border-t border-outline-variant/40 pt-4">
          <button
            type="button"
            data-test="btn-cancel"
            class="px-5 py-2.5 rounded-xl border border-outline-variant bg-surface text-on-surface-variant text-sm font-semibold hover:bg-surface-container transition-colors"
            @click="closeDialog"
          >
            {{ t("medications.storageLocations.cancel") }}
          </button>
          <button
            type="button"
            data-test="btn-save"
            :disabled="submitting"
            class="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors disabled:opacity-60"
            @click="submit"
          >
            <span v-if="submitting" class="material-symbols-outlined text-[18px] mr-1">hourglass_top</span>
            {{ dialogMode === "create" ? t("medications.storageLocations.save") : t("medications.storageLocations.saveChanges") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
