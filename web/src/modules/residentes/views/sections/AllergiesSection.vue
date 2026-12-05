<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import AppModal from "@/shared/components/AppModal.vue";
import { useAllergiesStore } from "@/modules/allergies";
import { listAllergyCatalog, type AllergyCatalogItem } from "@/modules/allergies/api";
import { usePermission } from "@/shared/composables/usePermission";
import { useTranslator } from "@/i18n";

const props = defineProps<{ residentId: number }>();

const { t } = useTranslator();
const { hasRole } = usePermission();
const store = useAllergiesStore();
const { allergies, loading, error } = storeToRefs(store);

const canWrite = computed(() => hasRole(["admin", "nurse"]));

const severityOptions = ["mild", "moderate", "severe"] as const;

const showForm = ref(false);
const catalog = ref<AllergyCatalogItem[]>([]);
let catalogRequest = 0;
const form = reactive({ name: "", severity: "mild", notes: "", identified_at: "" });

const openForm = () => {
  store.clearError();
  form.name = "";
  form.notes = "";
  form.severity = "mild";
  form.identified_at = "";
  showForm.value = true;
  catalog.value = [];
  const request = ++catalogRequest;
  listAllergyCatalog().then((items) => {
    if (request === catalogRequest) catalog.value = items;
  }).catch(() => {});
};

const closeForm = () => {
  showForm.value = false;
  catalogRequest++;
  store.clearError();
};

const severityLabel = (severity: string | null) =>
  t(`residents.allergies.severity.${severity ?? "unknown"}`);

const severityCardClass = (severity: string | null) => {
  switch (severity) {
    case "severe":
      return "bg-error-container/30 border border-error/20";
    case "moderate":
      return "bg-tertiary-fixed/30 border border-tertiary/20";
    case "mild":
      return "bg-primary-container/10 border border-primary/20";
    default:
      return "bg-surface-container-high border border-outline/20";
  }
};

const severityIconBgClass = (severity: string | null) => {
  switch (severity) {
    case "severe":
      return "bg-error text-on-error";
    case "moderate":
      return "bg-tertiary text-on-tertiary";
    case "mild":
      return "bg-primary text-on-primary";
    default:
      return "bg-outline text-on-surface";
  }
};

const severityIcon = (severity: string | null) => {
  switch (severity) {
    case "severe":
      return "warning";
    case "moderate":
      return "medical_information";
    case "mild":
      return "info";
    default:
      return "help";
  }
};

const severityNameClass = (severity: string | null) => {
  switch (severity) {
    case "severe":
      return "text-on-error-container";
    case "moderate":
      return "text-on-tertiary-fixed-variant";
    case "mild":
      return "text-on-primary-fixed-variant";
    default:
      return "text-on-surface";
  }
};

const severityBadgeClass = (severity: string | null) => {
  switch (severity) {
    case "severe":
      return "bg-error text-on-error";
    case "moderate":
      return "bg-tertiary-container text-on-tertiary-container";
    case "mild":
      return "bg-primary-container/20 text-primary-container border border-primary-container/30";
    default:
      return "bg-outline-container text-on-outline-container";
  }
};

const onSubmit = async () => {
  const normalize = (value: string) => value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const normalizedName = normalize(form.name);
  const matches = catalog.value.filter((item) => normalize(item.name) === normalizedName);
  try {
    await store.add(props.residentId, {
      ...(matches.length === 1 ? { allergy_id: matches[0]!.id } : { name: form.name }),
      severity: form.severity,
      notes: form.notes || null,
      identified_at: form.identified_at || null,
    });
    form.name = "";
    form.notes = "";
    form.severity = "mild";
    form.identified_at = "";
    closeForm();
  } catch {
    // erro refletido em error
  }
};

const onRemove = async (allergyId: number) => {
  if (!window.confirm(t("residents.allergies.messages.confirmRemove"))) return;
  try {
    await store.remove(props.residentId, allergyId);
  } catch {
    // erro refletido em error
  }
};

onMounted(() => {
  store.loadAll(props.residentId).catch(() => {});
});
</script>
<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <h2 class="title-md text-on-surface">{{ t("residents.allergies.title") }}</h2>
      <button
        v-if="canWrite"
        class="btn-primary !min-h-0 !py-2 !px-3 text-sm"
        data-test="btn-add-allergy"
        @click="openForm"
      >
        {{ t("residents.allergies.actions.add") }}
      </button>
    </div>

    <section v-if="loading" aria-busy="true">
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-3" />
      <div class="h-12 bg-surface-container-high rounded animate-pulse mb-3" />
    </section>

    <section
      v-else-if="error"
      class="rounded-lg p-4 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="allergies-error"
    >
      {{ error }}
    </section>

    <template v-else-if="allergies.length">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="allergy in allergies"
          :key="allergy.id"
          :class="severityCardClass(allergy.severity)"
          class="rounded-xl p-4 flex flex-col gap-2 hover:shadow-md transition-shadow relative"
          data-test="allergy-item"
        >
          <div class="flex flex-col gap-2">
            <div class="flex items-center gap-2 pr-16">
              <div
                :class="severityIconBgClass(allergy.severity)"
                class="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              >
                <span class="material-symbols-outlined text-[18px]">{{
                  severityIcon(allergy.severity)
                }}</span>
              </div>
              <h3
                :class="severityNameClass(allergy.severity)"
                class="text-[20px] font-bold truncate"
              >
                {{ allergy.name }}
              </h3>
            </div>
            <div class="absolute top-4 right-4">
              <span
                :class="severityBadgeClass(allergy.severity)"
                class="font-bold text-[12px] py-[2px] px-2 rounded-full"
                >{{ severityLabel(allergy.severity) }}</span
              >
            </div>
          </div>
          <div v-if="allergy.notes" class="mt-2">
            <p class="font-bold text-[14px] text-on-surface-variant mb-1">
              {{ t("residents.allergies.reactionLabel") }}
            </p>
            <p class="text-[16px] text-on-surface bg-surface/50 p-2 rounded-md">
              {{ allergy.notes }}
            </p>
          </div>
          <button
            v-if="canWrite"
            class="btn-tertiary !min-h-0 !py-1 !px-2 text-xs mt-auto self-end"
            data-test="btn-remove-allergy"
            @click="onRemove(allergy.id)"
          >
            {{ t("common.actions.remove") }}
          </button>
        </div>
      </div>
    </template>

    <p v-else class="body-md text-on-surface-variant">{{ t("residents.allergies.empty") }}</p>

    <AppModal
      :open="showForm"
      :title="t('residents.allergies.modal.title')"
      @close="closeForm"
    >
      <form data-test="allergy-form" class="flex flex-col gap-4" @submit.prevent="onSubmit">
        <div class="form-group">
          <label class="field-label" for="allergy-name">
            {{ t("residents.allergies.modal.fields.name") }}
          </label>
          <input
            id="allergy-name"
            v-model="form.name"
            type="text"
            list="allergy-catalog"
            class="field"
            :placeholder="t('residents.allergies.modal.fields.namePlaceholder')"
            required
            autofocus
          />
          <datalist id="allergy-catalog">
            <option v-for="item in catalog" :key="item.id" :value="item.name" />
          </datalist>
        </div>

        <div class="form-group">
          <label class="field-label" for="allergy-severity">
            {{ t("residents.allergies.modal.fields.severity") }}
          </label>
          <select id="allergy-severity" v-model="form.severity" class="field" required>
            <option
              v-for="option in severityOptions"
              :key="option"
              :value="option"
            >
              {{ t(`residents.allergies.severity.${option}`) }}
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="field-label" for="allergy-identified-at">
            {{ t("residents.allergies.modal.fields.identifiedAt") }}
          </label>
          <input
            id="allergy-identified-at"
            v-model="form.identified_at"
            type="date"
            class="field"
          />
        </div>

        <div class="form-group">
          <label class="field-label" for="allergy-notes">
            {{ t("residents.allergies.modal.fields.notes") }}
          </label>
          <textarea
            id="allergy-notes"
            v-model="form.notes"
            class="field resize-none"
            rows="3"
            :placeholder="t('residents.allergies.modal.fields.notesPlaceholder')"
          />
        </div>

        <div
          v-if="error"
          class="rounded-lg bg-error-container text-on-error-container body-sm p-3"
          role="alert"
          data-test="allergies-modal-error"
        >
          {{ error }}
        </div>

        <div class="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
          <button
            type="button"
            class="btn-secondary w-full sm:w-auto"
            @click="closeForm"
          >
            {{ t("common.actions.cancel") }}
          </button>
          <button
            type="submit"
            class="btn-primary w-full sm:w-auto"
            :disabled="loading"
            data-test="submit-allergy"
          >
            {{ loading ? t("residents.actions.saving") : t("common.actions.save") }}
          </button>
        </div>
      </form>
    </AppModal>
  </div>
</template>
