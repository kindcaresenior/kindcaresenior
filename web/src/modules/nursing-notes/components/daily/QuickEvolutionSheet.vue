<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useLocale } from "@/i18n";
import { ageFromBirthDate } from "@/shared/utils/age";
import VitalSignsFields from "@/modules/vital-signs/components/VitalSignsFields.vue";
import {
  VITAL_SIGN_FIELDS,
  emptyVitalSignsForm,
  type VitalSignField,
  type VitalSignsForm,
  type VitalSignsValues,
} from "@/modules/vital-signs/domain/fields";
import { hasAnyVitalSigns, toVitalSignsPayload, validateVitalSignsForm } from "@/modules/vital-signs/domain/payload";
import { vitalSignErrorParams } from "@/modules/vital-signs/domain/ranges";
import type { DailyOverviewItem, NursingNotePayload } from "../../api";
import { CATEGORY_OPTION_LABEL_KEYS, SHIFT_OPTION_LABEL_KEYS } from "../../domain/labels";
import { NOTE_CATEGORIES, buildNoteFromForm, emptyNoteForm, type NoteCategory } from "../../domain/note-format";
import { suggestShift } from "../../domain/shift";
import NoteAssessmentChips from "../NoteAssessmentChips.vue";

const props = defineProps<{
  item: DailyOverviewItem;
  saving: boolean;
  /** Mensagem já traduzida do último erro de gravação. */
  error: string | null;
  /** Erros de `vital_signs.<campo>` da API, já traduzidos. */
  vitalErrors?: Partial<Record<VitalSignField, string>>;
}>();

const emit = defineEmits<{
  close: [];
  save: [payload: NursingNotePayload];
  "clear-error": [];
}>();

const { t, n } = useLocale();

const resident = computed(() => props.item.resident);
const age = computed(() => ageFromBirthDate(resident.value.birth_date));
const isComplement = computed(() => props.item.status === "completed");

// Formulário novo a cada abertura: o componente é recriado por residente (`:key`).
const form = reactive({ ...emptyNoteForm(), shift: suggestShift(new Date()) as string, vitals: emptyVitalSignsForm() as VitalSignsForm });
const clientErrors = ref<Partial<Record<VitalSignField, string>>>({});
const dialog = ref<HTMLElement | null>(null);
const vitalFieldsRef = ref<InstanceType<typeof VitalSignsFields> | null>(null);

const shownVitalErrors = computed(() => ({ ...clientErrors.value, ...(props.vitalErrors ?? {}) }));
const vitalPlaceholders = computed(() => ({
  systolic_pressure: n(120),
  diastolic_pressure: n(80),
  heart_rate: n(72),
  temperature: n(36.5),
  oxygen_saturation: n(98),
  respiratory_rate: n(16),
  blood_glucose: n(95),
}));

const QUICK_PHRASES = ["diet", "noPain", "repositioning", "sleep"] as const;

const hasStructured = computed(
  () => hasAnyVitalSigns(form.vitals) || form.generalCondition !== null || form.consciousness !== null,
);
// A categoria não conta: ela tem padrão.
const canSave = computed(() => form.text.trim() !== "" || hasStructured.value);
const dirty = computed(
  () => canSave.value || form.category !== "routine",
);

function onVitalsUpdate(value: VitalSignsForm) {
  for (const field of VITAL_SIGN_FIELDS) {
    if (value[field] !== form.vitals[field] && shownVitalErrors.value[field]) {
      const rest = { ...clientErrors.value };
      delete rest[field];
      clientErrors.value = rest;
    }
  }
  form.vitals = value;
  emit("clear-error");
}

function addPhrase(key: (typeof QUICK_PHRASES)[number]) {
  const phrase = t(`nursingNotes.daily.quickPhrases.${key}`);
  const current = form.text.trimEnd();
  form.text = current ? `${current} ${phrase}` : phrase;
}

function requestClose() {
  if (props.saving) return;
  if (dirty.value && !window.confirm(t("nursingNotes.daily.form.discardConfirm"))) return;
  emit("close");
}

function onSubmit() {
  if (props.saving || !canSave.value) return;

  const errors = validateVitalSignsForm(form.vitals);
  const invalid = VITAL_SIGN_FIELDS.find((field) => errors[field]);
  if (invalid) {
    clientErrors.value = Object.fromEntries(
      VITAL_SIGN_FIELDS.filter((field) => errors[field]).map((field) => [
        field,
        t(errors[field]!, vitalSignErrorParams(field)),
      ]),
    );
    void nextTick(() => vitalFieldsRef.value?.focusField(invalid));
    return;
  }
  clientErrors.value = {};

  const payload: NursingNotePayload = {
    note: buildNoteFromForm({ ...form, text: form.text.trim() }),
    shift: form.shift,
    recorded_at: new Date().toISOString(),
  };
  const vitalSigns: VitalSignsValues | null = toVitalSignsPayload(form.vitals);
  if (vitalSigns) payload.vital_signs = vitalSigns;
  emit("save", payload);
}

// Foco preso no diálogo (Tab/Shift+Tab) e Esc fecha.
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.stopPropagation();
    requestClose();
    return;
  }
  if (event.key !== "Tab" || !dialog.value) return;
  const focusable = [
    ...dialog.value.querySelectorAll<HTMLElement>("button, input, select, textarea, [tabindex]:not([tabindex='-1'])"),
  ].filter((el) => !el.hasAttribute("disabled"));
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }
  if (document.activeElement === dialog.value) {
    event.preventDefault();
    (event.shiftKey ? focusable.at(-1) : focusable[0])?.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

let previousOverflow = "";
onMounted(async () => {
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onKeydown);
  await nextTick();
  vitalFieldsRef.value?.focusField("systolic_pressure");
});
onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow;
  document.removeEventListener("keydown", onKeydown);
});

const categoryChange = (value: NoteCategory) => {
  form.category = value;
  form.hadCategoryTag = true;
};

watch(() => props.saving, (busy) => {
  if (busy) dialog.value?.focus();
}, { flush: "post" });
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-end md:items-center md:justify-center bg-black/50"
      data-test="quick-sheet-backdrop"
      @click.self="requestClose"
    >
      <div
        ref="dialog"
        class="bg-surface-container-lowest w-full md:max-w-xl rounded-t-3xl md:rounded-2xl shadow-xl border border-outline-variant/30 flex flex-col max-h-[92vh]"
        role="dialog"
        tabindex="-1"
        :aria-busy="saving || undefined"
        aria-modal="true"
        :aria-labelledby="'quick-sheet-title'"
        data-test="quick-sheet"
      >
        <header class="flex items-start justify-between gap-3 p-4 border-b border-outline-variant/30">
          <div class="min-w-0">
            <h2 id="quick-sheet-title" class="font-bold text-on-surface leading-tight">
              {{ isComplement ? t("nursingNotes.daily.form.titleComplement") : t("nursingNotes.daily.form.title") }}
            </h2>
            <p class="text-sm text-on-surface truncate" data-test="sheet-resident">{{ resident.name }}</p>
            <p class="text-xs text-on-surface-variant">
              <template v-if="age !== null">{{ t("nursingNotes.daily.card.age", { age }) }} · </template>
              {{ resident.room ? t("nursingNotes.daily.card.room", { room: resident.room }) : t("nursingNotes.daily.card.noRoom") }}
            </p>
          </div>
          <button
            type="button"
            class="w-11 h-11 -mr-2 -mt-1 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-variant shrink-0"
            :aria-label="t('nursingNotes.daily.form.close')"
            :disabled="saving"
            data-test="sheet-close"
            @click="requestClose"
          >
            <span class="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </header>

        <form id="quick-evolution-form" class="p-4 space-y-5 overflow-y-auto flex-1" data-test="quick-form" @submit.prevent="onSubmit">
          <section>
            <h3 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">
              {{ t("nursingNotes.daily.form.vitals") }}
            </h3>
            <VitalSignsFields
              ref="vitalFieldsRef"
              id-prefix="quick-vital"
              large
              :model-value="form.vitals"
              :disabled="saving"
              :placeholders="vitalPlaceholders"
              :errors="shownVitalErrors"
              @update:model-value="onVitalsUpdate"
            />
          </section>

          <section class="space-y-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              {{ t("nursingNotes.daily.form.assessment") }}
            </h3>
            <NoteAssessmentChips
              v-model:general-condition="form.generalCondition"
              v-model:consciousness="form.consciousness"
              id-prefix="quick"
              :disabled="saving"
            />
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block label-md font-semibold text-on-surface mb-1" for="quick-category">
                  {{ t("residents.nursingNotes.fields.category") }}
                </label>
                <select
                  id="quick-category"
                  :value="form.category"
                  class="w-full min-h-11 bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-2 body-md text-on-surface"
                  :disabled="saving"
                  data-test="quick-category"
                  @change="categoryChange(($event.target as HTMLSelectElement).value as NoteCategory)"
                >
                  <option v-for="value in NOTE_CATEGORIES" :key="value" :value="value">
                    {{ t(CATEGORY_OPTION_LABEL_KEYS[value]) }}
                  </option>
                </select>
              </div>
              <div>
                <label class="block label-md font-semibold text-on-surface mb-1" for="quick-shift">
                  {{ t("nursingNotes.daily.form.shift") }}
                </label>
                <select
                  id="quick-shift"
                  v-model="form.shift"
                  class="w-full min-h-11 bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-2 body-md text-on-surface"
                  :disabled="saving"
                  data-test="quick-shift"
                >
                  <option v-for="(key, value) in SHIFT_OPTION_LABEL_KEYS" :key="value" :value="value">
                    {{ t(key) }}
                  </option>
                </select>
              </div>
            </div>
          </section>

          <section>
            <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-2" for="quick-text">
              {{ t("nursingNotes.daily.form.description") }}
            </label>
            <div class="flex flex-wrap gap-2 mb-2" role="group" :aria-label="t('nursingNotes.daily.form.quickPhrasesLabel')">
              <button
                v-for="key in QUICK_PHRASES"
                :key="key"
                type="button"
                class="min-h-11 px-3 rounded-full border border-outline-variant/50 text-sm text-on-surface-variant hover:bg-surface-variant"
                :data-test="`phrase-${key}`"
                :disabled="saving"
                @click="addPhrase(key)"
              >
                {{ t(`nursingNotes.daily.quickPhrases.${key}`) }}
              </button>
            </div>
            <textarea
              id="quick-text"
              v-model="form.text"
              rows="4"
              class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-3 body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary resize-none"
              :disabled="saving"
              :placeholder="t('nursingNotes.daily.form.placeholder')"
              data-test="quick-text"
              @input="emit('clear-error')"
            />
          </section>
        </form>

        <div
          v-if="error"
          class="mx-4 mb-2 rounded-lg bg-error-container text-on-error-container body-sm p-3"
          role="alert"
          data-test="quick-error"
        >
          {{ error }}
        </div>

        <footer class="p-4 border-t border-outline-variant/30 space-y-2" style="padding-bottom: max(1rem, env(safe-area-inset-bottom, 0px));">
          <p v-if="!canSave" class="text-xs text-on-surface-variant" data-test="quick-empty-hint">
            {{ t("nursingNotes.daily.form.emptyHint") }}
          </p>
          <div class="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button
              type="button"
              class="min-h-12 px-4 rounded-xl border border-outline-variant/50 font-semibold text-on-surface-variant hover:bg-surface-variant"
              data-test="quick-cancel"
              :disabled="saving"
              @click="requestClose"
            >
              {{ t("nursingNotes.daily.form.cancel") }}
            </button>
            <button
              type="submit"
              form="quick-evolution-form"
              class="min-h-12 px-5 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-2 hover:bg-primary-container disabled:opacity-50"
              :disabled="!canSave || saving"
              data-test="quick-save"
            >
              <span v-if="saving" class="material-symbols-outlined text-lg animate-spin" aria-hidden="true">progress_activity</span>
              {{ saving ? t("nursingNotes.daily.form.saving") : t("nursingNotes.daily.form.save") }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
