<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useNursingNotesStore } from "@/modules/nursing-notes";
import type { NursingNote, NursingNotePayload } from "@/modules/nursing-notes";
import {
  extractLegacyBlocks,
  legacyToStructured,
  parseVitalSignsFromNote,
  resolveNoteVitals,
  type LegacyVitalItem,
} from "@/modules/nursing-notes/domain/vitals";
import { useVitalSignsStore } from "@/modules/vital-signs";
import VitalSignsFields from "@/modules/vital-signs/components/VitalSignsFields.vue";
import VitalSignsList from "@/modules/vital-signs/components/VitalSignsList.vue";
import {
  VITAL_SIGN_FIELDS,
  emptyVitalSignsForm,
  type VitalSignField,
  type VitalSignsForm,
} from "@/modules/vital-signs/domain/fields";
import { vitalSignErrorParams } from "@/modules/vital-signs/domain/ranges";
import {
  fromVitalSigns,
  hasAnyVitalSigns,
  toVitalSignsPayload,
  validateVitalSignsForm,
} from "@/modules/vital-signs/domain/payload";
import { vitalSignsFieldErrorsFromApi } from "@/modules/vital-signs/domain/api-errors";
import {
  valuesToDisplayItems,
  type VitalSignDisplayItem,
} from "@/modules/vital-signs/domain/display";
import { usePermission } from "@/shared/composables/usePermission";
import { useAuthStore } from "@/shared/stores/auth";
import { useLocale, useTranslator } from "@/i18n";
import { parseDate } from "@/shared/utils";

const props = defineProps<{ residentId: number }>();

const { hasRole } = usePermission();
const { t, d, n } = useLocale();
const translator = useTranslator();
const store = useNursingNotesStore();
const vitalSignsStore = useVitalSignsStore();
const { notes, loading, loadingMore, error, page, lastPage } = storeToRefs(store);
const authStore = useAuthStore();

const canWrite = computed(() => hasRole(["admin", "nurse", "caregiver"]));
const canManage = computed(() => hasRole(["admin", "nurse"]));

const showModal = ref(false);
const editingId = ref<number | null>(null);
const viewing = ref(false);
const viewingId = ref<number | null>(null);
const dateFilter = ref("");

const form = reactive({
  note: "",
  shift: "morning",
  recorded_at: "",
  category: "routine",
  consciousness: "lucid",
  vitals: emptyVitalSignsForm() as VitalSignsForm,
});

// Mensagens (já traduzidas) de erro por campo de sinal vital: do cliente ou
// de um 422 `vital_signs.<campo>` da API.
const vitalErrors = ref<Partial<Record<VitalSignField, string>>>({});
const vitalFieldsRef = ref<InstanceType<typeof VitalSignsFields> | null>(null);

type LegacyNotice =
  | { kind: "prefilled" }
  | { kind: "notConverted"; values: string }
  | null;
const legacyNotice = ref<LegacyNotice>(null);

// Contexto da nota em edição. O bloco legado `[SINAIS_VITAIS]` nunca sai do
// texto: o campo de texto não o mostra, mas ele é devolvido byte a byte ao `note`.
interface EditContext {
  status: "recorded" | "removed" | "none";
  originalNote: string;
  legacyBlocks: string[];
  initialText: string;
  initialCategory: string;
  initialConsciousness: string;
}
const editContext = ref<EditContext | null>(null);
const hasLegacyBlocks = computed(() => (editContext.value?.legacyBlocks.length ?? 0) > 0);

const userName = computed(
  () => authStore.user?.name ?? t("residents.nursingNotes.defaults.professional"),
);
const userInitials = computed(() => {
  const name = authStore.user?.name ?? "";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
});

const shiftLabel = (shift: string) => {
  switch (shift) {
    case "morning":
      return t("residents.nursingNotes.shift.morning");
    case "afternoon":
      return t("residents.nursingNotes.shift.afternoon");
    case "night":
      return t("residents.nursingNotes.shift.night");
    default:
      return shift;
  }
};

// A chave do catálogo é camelCase; o enum da API chega em snake_case.
const categoryLabel = (category: string) => {
  switch (category) {
    case "routine":
      return t("residents.nursingNotes.category.routine");
    case "clinical_incident":
      return t("residents.nursingNotes.category.clinicalIncident");
    case "complaint":
      return t("residents.nursingNotes.category.complaint");
    case "post_medication":
      return t("residents.nursingNotes.category.postMedication");
    case "other":
      return t("residents.nursingNotes.category.other");
    default:
      return category;
  }
};


const authorDisplay = (note: NursingNote): string =>
  note.author?.name ||
  t("residents.nursingNotes.defaults.unknownAuthor", { id: note.author_id });

const formatNoteDateTime = (value: string): string => {
  if (!value) return "";
  const date = parseDate(value);
  if (!date) return "";
  const datePart = d(date, { day: "2-digit", month: "2-digit", year: "numeric" });
  const timePart = d(date, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${datePart} - ${timePart}`;
};

const numberFormat = (value: number): string => n(value, { useGrouping: false });

// A lista e o detalhe exibem o que `resolveNoteVitals` decide: aferição
// estruturada, registro legado (rotulado) ou nada.
const noteVitals = (note: NursingNote): { items: VitalSignDisplayItem[]; legacy: boolean } => {
  const resolved = resolveNoteVitals(note);
  if (resolved.kind === "structured") {
    return { items: valuesToDisplayItems(resolved.values, numberFormat), legacy: false };
  }
  if (resolved.kind === "legacy") {
    return { items: legacyItemsToDisplay(resolved.items), legacy: true };
  }
  return { items: [], legacy: false };
};

const legacyItemsToDisplay = (items: LegacyVitalItem[]): VitalSignDisplayItem[] =>
  items.map((item) => ({ key: item.key, value: item.raw, raw: true }));

// Detalhe de uma nota com aferição removida: o bloco em texto aparece só como histórico.
const noteLegacyHistory = (note: NursingNote): VitalSignDisplayItem[] => {
  const resolved = resolveNoteVitals(note);
  return resolved.kind === "none" && resolved.legacyHistory
    ? legacyItemsToDisplay(resolved.legacyHistory)
    : [];
};

const extractCategory = (noteText: string): string | null => {
  const match = noteText.match(/\[CATEGORIA\](.*?)\[\/CATEGORIA\]/s);
  if (!match) return null;
  return categoryLabel(match[1].trim());
};

const cleanNoteText = (noteText: string): string => {
  return noteText
    .replace(/\[SINAIS_VITAIS\]([\s\S]*?)\[\/SINAIS_VITAIS\]/g, "")
    .replace(/\[CATEGORIA\]([\s\S]*?)\[\/CATEGORIA\]/g, "")
    .replace(/\[CONSCIENCIA\]([\s\S]*?)\[\/CONSCIENCIA\]/g, "")
    .trim();
};

const noteTitle = (noteText: string): string => {
  const [first] = cleanNoteText(noteText).split("\n");
  return first?.trim() ?? "";
};

const noteBody = (noteText: string): string => {
  const parts = cleanNoteText(noteText).split("\n");
  return parts.length > 1 ? parts.slice(1).join("\n").trim() : "";
};

// `d` aqui é o parâmetro Date, não o formatador do `useLocale` (não é usado
// para formatar nada).
const toFilterDate = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const shiftDateFilter = (days: number) => {
  const base = dateFilter.value
    ? new Date(`${dateFilter.value}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + days);
  dateFilter.value = toFilterDate(base);
};

const nowLocal = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toLocalDateTime = (value: string): string => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIso = (value: string): string => {
  if (!value) return "";
  return new Date(value).toISOString();
};

// Monta o `note`. Sem mudar texto, categoria nem consciência, devolve o `note`
// original intacto; senão reinsere o(s) bloco(s) legado(s) byte a byte. Nunca
// devolve texto vazio para uma nota que já existia.
const buildNote = (): string => {
  const ctx = editContext.value;
  if (
    ctx &&
    form.note === ctx.initialText &&
    form.category === ctx.initialCategory &&
    form.consciousness === ctx.initialConsciousness
  ) {
    return ctx.originalNote;
  }
  let text = "";
  if (form.category) {
    text += `[CATEGORIA]${form.category}[/CATEGORIA]\n`;
  }
  if (form.consciousness) {
    text += `[CONSCIENCIA]${form.consciousness}[/CONSCIENCIA]\n`;
  }
  if (ctx?.legacyBlocks.length) {
    text += `${ctx.legacyBlocks.join("\n")}\n`;
  }
  text += form.note;
  return ctx && text.trim() === "" ? ctx.originalNote : text;
};

const extractFormFromNote = (noteText: string) => {
  const categoryMatch = noteText.match(/\[CATEGORIA\](.*?)\[\/CATEGORIA\]/s);
  const consciousnessMatch = noteText.match(/\[CONSCIENCIA\](.*?)\[\/CONSCIENCIA\]/s);

  let category = "routine";
  let consciousness = "lucid";

  if (categoryMatch) {
    const val = categoryMatch[1].trim();
    if (["routine", "clinical_incident", "complaint", "post_medication", "other"].includes(val)) {
      category = val;
    }
  }

  if (consciousnessMatch) {
    const val = consciousnessMatch[1].trim();
    if (["lucid", "drowsy", "agitated", "attention"].includes(val)) {
      consciousness = val;
    }
  }

  return { category, consciousness };
};

// Valores iniciais dos campos de sinais vitais ao abrir uma nota existente.
const initialVitalsFor = (note: NursingNote): { vitals: VitalSignsForm; notice: LegacyNotice } => {
  const status = note.vital_signs_status ?? "none";
  if (status === "recorded" && note.vital_signs) {
    return { vitals: fromVitalSigns(note.vital_signs), notice: null };
  }
  // `removed`: a aferição foi removida de propósito, o bloco legado não volta.
  if (status !== "none" || parseVitalSignsFromNote(note.note).length === 0) {
    return { vitals: emptyVitalSignsForm(), notice: null };
  }
  // Tudo ou nada: se algum valor legado não converter, nada é preenchido.
  const { values, failures } = legacyToStructured(note.note);
  if (failures.length > 0) {
    return {
      vitals: emptyVitalSignsForm(),
      notice: {
        kind: "notConverted",
        values: failures.map((f) => `${t(`vitalSigns.abbreviations.${f.key}`)} ${f.raw}`).join(", "),
      },
    };
  }
  const vitals = fromVitalSigns(values);
  return { vitals, notice: hasAnyVitalSigns(vitals) ? { kind: "prefilled" } : null };
};

const resetVitalFeedback = () => {
  vitalErrors.value = {};
  legacyNotice.value = null;
};

const onVitalsUpdate = (value: VitalSignsForm) => {
  // Limpa o erro dos campos alterados; o resto continua visível.
  for (const field of VITAL_SIGN_FIELDS) {
    if (value[field] !== form.vitals[field] && vitalErrors.value[field]) {
      const rest = { ...vitalErrors.value };
      delete rest[field];
      vitalErrors.value = rest;
    }
  }
  form.vitals = value;
};

const openCreate = () => {
  editingId.value = null;
  viewing.value = false;
  viewingId.value = null;
  editContext.value = null;
  resetVitalFeedback();
  store.clearError();
  form.note = "";
  form.shift = "morning";
  form.recorded_at = nowLocal();
  form.category = "routine";
  form.consciousness = "lucid";
  form.vitals = emptyVitalSignsForm();
  showModal.value = true;
};

const loadNoteIntoForm = (note: NursingNote) => {
  form.recorded_at = toLocalDateTime(note.recorded_at);
  form.shift = note.shift;
  const extracted = extractFormFromNote(note.note);
  form.category = extracted.category;
  form.consciousness = extracted.consciousness;
  form.note = cleanNoteText(note.note);
};

const openEdit = (note: NursingNote) => {
  editingId.value = note.id;
  viewing.value = false;
  viewingId.value = null;
  resetVitalFeedback();
  store.clearError();
  loadNoteIntoForm(note);
  const initial = initialVitalsFor(note);
  form.vitals = initial.vitals;
  legacyNotice.value = initial.notice;
  editContext.value = {
    status: note.vital_signs_status ?? "none",
    originalNote: note.note,
    legacyBlocks: extractLegacyBlocks(note.note),
    initialText: form.note,
    initialCategory: form.category,
    initialConsciousness: form.consciousness,
  };
  showModal.value = true;
};

const viewNote = (note: NursingNote) => {
  editingId.value = null;
  viewing.value = true;
  viewingId.value = note.id;
  editContext.value = null;
  resetVitalFeedback();
  store.clearError();
  loadNoteIntoForm(note);
  form.vitals = emptyVitalSignsForm();
  showModal.value = true;
};

const viewedNote = computed(() =>
  viewing.value ? (notes.value.find((n) => n.id === viewingId.value) ?? null) : null,
);

const viewedVitals = computed(() =>
  viewedNote.value ? noteVitals(viewedNote.value) : { items: [], legacy: false },
);
const viewedHistory = computed(() =>
  viewedNote.value ? noteLegacyHistory(viewedNote.value) : [],
);

const editFromView = () => {
  const note = notes.value.find((n) => n.id === viewingId.value);
  if (note) openEdit(note);
};

const closeModal = () => {
  showModal.value = false;
  editingId.value = null;
  viewing.value = false;
  viewingId.value = null;
  editContext.value = null;
  resetVitalFeedback();
  store.clearError();
};

const modalTitle = computed(() => {
  if (viewing.value) return t("residents.nursingNotes.modal.titleView");
  return editingId.value
    ? t("residents.nursingNotes.modal.titleEdit")
    : t("residents.nursingNotes.modal.titleCreate");
});

const focusVitalField = async (field: VitalSignField | undefined) => {
  if (!field) return;
  await nextTick();
  vitalFieldsRef.value?.focusField(field);
};

const firstVitalField = (errors: Partial<Record<VitalSignField, unknown>>) =>
  VITAL_SIGN_FIELDS.find((field) => errors[field]);

const onSubmit = async () => {
  if (viewing.value) return;

  const clientErrors = validateVitalSignsForm(form.vitals);
  const invalid = firstVitalField(clientErrors);
  if (invalid) {
    vitalErrors.value = Object.fromEntries(
      VITAL_SIGN_FIELDS.filter((field) => clientErrors[field]).map((field) => [
        field,
        t(clientErrors[field]!, vitalSignErrorParams(field)),
      ]),
    );
    await focusVitalField(invalid);
    return;
  }
  vitalErrors.value = {};

  // Criação: omite `vital_signs` sem sinais. Edição: a API substitui a aferição
  // inteira, então envia o objeto completo, ou `null` ao esvaziar uma nota que
  // já tinha aferição ativa. Esvaziar uma nota sem aferição não cria um
  // "removed" artificial: a chave é omitida.
  const vitalSigns = toVitalSignsPayload(form.vitals);
  const payload: NursingNotePayload = {
    note: buildNote(),
    shift: form.shift,
    recorded_at: toIso(form.recorded_at),
  };
  if (vitalSigns) {
    payload.vital_signs = vitalSigns;
  } else if (editingId.value && editContext.value?.status === "recorded") {
    payload.vital_signs = null;
  }

  try {
    if (editingId.value) {
      await store.update(props.residentId, editingId.value, payload);
    } else {
      await store.create(props.residentId, payload);
    }
    closeModal();
    void vitalSignsStore.refresh();
    if (dateFilter.value && store.residentId === props.residentId) {
      await store.loadAll(props.residentId, dateFilter.value);
    }
  } catch (e) {
    // O erro geral aparece no modal (store). Os 422 de `vital_signs.<campo>`
    // vão para o input correspondente, e o que foi digitado é mantido.
    const api = vitalSignsFieldErrorsFromApi(translator, e);
    const field = firstVitalField(api.fields);
    if (field) {
      vitalErrors.value = api.fields;
      if (!api.hasOther) store.clearError();
      await focusVitalField(field);
    }
  }
};

const onRemove = async (noteId: number) => {
  if (!window.confirm(t("residents.nursingNotes.messages.confirmDelete"))) return;
  try {
    await store.remove(props.residentId, noteId);
    void vitalSignsStore.refresh();
    if (dateFilter.value && store.residentId === props.residentId) {
      await store.loadAll(props.residentId, dateFilter.value);
    }
  } catch {
    // error reflected in store error
  }
};

onMounted(() => {
  store.loadAll(props.residentId);
});

watch(dateFilter, (date) => {
  store.loadAll(props.residentId, date || undefined);
});
</script>

<template>
  <div>
    <div class="mb-4">
      <div class="flex flex-col">
        <h3 class="text-xl md:text-2xl font-extrabold tracking-tight text-on-surface">
          {{ t("residents.nursingNotes.title") }}
        </h3>
        <p class="text-xs md:text-sm text-on-surface-variant mt-0.5">
          {{ t("residents.nursingNotes.subtitle") }}
        </p>
      </div>
      <div class="mt-4 flex items-center gap-2">
        <div
          class="flex items-center flex-1 bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-0.5 shadow-xs focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all"
        >
          <button
            :aria-label="t('residents.nursingNotes.actions.prevDay')"
            :title="t('residents.nursingNotes.actions.prevDay')"
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
            data-test="btn-prev-day"
            @click="shiftDateFilter(-1)"
          >
            <span class="material-symbols-outlined text-xl">chevron_left</span>
          </button>
          <input
            v-model="dateFilter"
            class="w-full text-center py-1.5 text-xs font-medium text-on-surface bg-transparent border-0 focus:outline-none"
            type="date"
            data-test="date-filter"
          />
          <button
            v-if="dateFilter"
            :aria-label="t('residents.nursingNotes.actions.clearFilter')"
            :title="t('residents.nursingNotes.actions.clearFilter')"
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
            data-test="btn-clear-filter"
            @click="dateFilter = ''"
          >
            <span class="material-symbols-outlined text-base">close</span>
          </button>
          <span
            v-else
            class="material-symbols-outlined text-base text-outline pointer-events-none shrink-0 pr-2"
            >calendar_month</span
          >
          <button
            :aria-label="t('residents.nursingNotes.actions.nextDay')"
            :title="t('residents.nursingNotes.actions.nextDay')"
            type="button"
            class="w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
            data-test="btn-next-day"
            @click="shiftDateFilter(1)"
          >
            <span class="material-symbols-outlined text-xl">chevron_right</span>
          </button>
        </div>
        <button
          v-if="canWrite"
          class="shrink-0 bg-primary hover:bg-primary-container text-on-primary font-bold text-xs md:text-sm h-10 px-3.5 md:px-4 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
          data-test="btn-add-nursing-note"
          @click="openCreate"
        >
          <span class="hidden md:inline material-symbols-outlined text-base">add</span>
          {{ t("residents.nursingNotes.actions.addNote") }}
        </button>
      </div>
    </div>

    <section v-if="loading" aria-busy="true" class="space-y-4">
      <div
        v-for="i in 3"
        :key="i"
        class="h-24 bg-surface-container-high rounded-xl animate-pulse"
      />
    </section>

    <section
      v-else-if="error"
      class="rounded-xl p-4 bg-error-container text-on-error-container body-md"
      role="alert"
      data-test="notes-error"
    >
      {{ error }}
    </section>

    <template v-else>
      <div class="space-y-4">
        <div
          v-for="note in notes"
          :key="note.id"
          class="bg-surface-container-lowest rounded-2xl shadow-sm p-4 md:p-5 border border-outline-variant/30 hover:border-primary/40 transition-all space-y-3.5"
          data-test="nursing-note-item"
        >
          <div class="flex items-start justify-between min-w-0">
            <div class="flex items-start gap-3 min-w-0">
              <div
                class="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0"
              >
                <span class="material-symbols-outlined text-[20px]"
                  >edit_document</span
                >
              </div>
              <div class="min-w-0">
                <p class="text-sm md:text-base font-bold text-on-surface leading-tight truncate">
                  {{ authorDisplay(note) }}
                </p>
                <p class="text-[11px] md:text-xs text-on-surface-variant mt-0.5">
                  {{ formatNoteDateTime(note.recorded_at) }}
                </p>
                <div class="flex flex-wrap gap-1.5 mt-1.5">
                  <span
                    v-if="note.shift"
                    class="px-2 py-0.5 rounded-md text-[10px] md:text-[11px] font-semibold bg-surface-container-high text-on-surface-variant"
                  >
                    {{ shiftLabel(note.shift) }}
                  </span>
                  <span
                    v-if="extractCategory(note.note)"
                    class="px-2 py-0.5 rounded-md text-[10px] md:text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20"
                  >
                    {{ extractCategory(note.note) }}
                  </span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-0.5 shrink-0">
              <button
                class="p-1.5 text-outline hover:text-primary hover:bg-primary-container/10 rounded-lg transition-colors"
                :title="t('residents.nursingNotes.actions.view')"
                data-test="btn-view-note"
                @click="viewNote(note)"
              >
                <span class="material-symbols-outlined text-lg">visibility</span>
              </button>
              <button
                v-if="canManage"
                class="p-1.5 text-outline hover:text-primary hover:bg-primary-container/10 rounded-lg transition-colors"
                :title="t('residents.nursingNotes.actions.edit')"
                data-test="btn-edit-note"
                @click="openEdit(note)"
              >
                <span class="material-symbols-outlined text-lg">edit</span>
              </button>
              <button
                v-if="canManage"
                class="p-1.5 text-outline hover:text-secondary hover:bg-error-container/30 rounded-lg transition-colors"
                :title="t('residents.nursingNotes.actions.remove')"
                data-test="btn-remove-note"
                @click="onRemove(note.id)"
              >
                <span class="material-symbols-outlined text-lg">delete</span>
              </button>
            </div>
          </div>
          <div
            class="text-xs md:text-base leading-relaxed bg-surface-container-low/40 p-2.5 rounded-xl border border-outline-variant/20"
          >
            <p class="font-medium text-on-surface">{{ noteTitle(note.note) }}</p>
            <p
              v-if="noteBody(note.note)"
              class="mt-0.5 text-on-surface-variant whitespace-pre-wrap"
            >
              {{ noteBody(note.note) }}
            </p>
          </div>
          <div v-if="noteVitals(note).items.length" class="space-y-1 pt-1">
            <p
              v-if="noteVitals(note).legacy"
              class="text-[11px] font-semibold text-on-surface-variant"
              data-test="note-vitals-legacy-label"
            >
              {{ t("vitalSigns.legacy.label") }}
            </p>
            <VitalSignsList :items="noteVitals(note).items" />
          </div>
        </div>
      </div>

      <div v-if="page < lastPage" class="flex justify-center pt-2">
        <button
          type="button"
          class="px-4 py-2 rounded-xl label-md font-semibold text-primary bg-primary/10 hover:bg-primary/20 border border-primary/20 transition-colors disabled:opacity-60"
          data-test="btn-load-more-notes"
          :disabled="loadingMore"
          @click="store.loadMore()"
        >
          {{
            loadingMore
              ? t("residents.nursingNotes.actions.loadingMore")
              : t("residents.nursingNotes.actions.loadMore")
          }}
        </button>
      </div>

      <div
        v-if="!notes.length && !loading"
        class="flex flex-col items-center justify-center py-12 text-center"
      >
        <span class="material-symbols-outlined text-[56px] text-outline mb-3">clinical_notes</span>
        <p class="body-lg text-on-surface-variant mb-1">
          {{ t("residents.nursingNotes.empty.noNotes") }}
        </p>
        <p class="body-sm text-outline mb-4">
          {{
            dateFilter
              ? t("residents.nursingNotes.empty.noNotesForDate")
              : t("residents.nursingNotes.empty.registerFirst")
          }}
        </p>
        <button
          v-if="canWrite && !dateFilter"
          class="bg-primary hover:bg-primary-container text-on-primary font-bold text-xs md:text-sm h-10 px-3.5 md:px-4 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
          data-test="btn-add-nursing-note-empty"
          @click="openCreate"
        >
          <span class="material-symbols-outlined text-base">add</span>
          {{ t("residents.nursingNotes.actions.addNoteEmpty") }}
        </button>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        @click.self="closeModal"
      >
        <div
          class="bg-surface-container-lowest rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-outline-variant/30 flex flex-col max-h-[92vh]"
          role="dialog"
          aria-modal="true"
          :aria-label="modalTitle"
        >
          <div
            class="flex items-center justify-between p-6 border-b border-outline-variant/30 bg-surface-container-low"
          >
            <div class="flex items-center gap-3">
              <div
                class="bg-primary-container/10 p-2.5 rounded-xl flex items-center justify-center text-primary"
              >
                <span class="material-symbols-outlined text-2xl">clinical_notes</span>
              </div>
              <div>
                <h3 class="headline-md font-bold text-on-surface leading-tight">
                  {{ modalTitle }}
                </h3>
                <p v-if="!viewing" class="body-sm text-on-surface-variant">
                  {{ t("residents.nursingNotes.modal.descriptionCreate") }}
                </p>
                <p v-else class="body-sm text-on-surface-variant">
                  {{ t("residents.nursingNotes.modal.descriptionView") }}
                </p>
              </div>
            </div>
            <button
              class="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-variant rounded-lg transition-colors"
              :title="t('residents.nursingNotes.actions.close')"
              @click="closeModal"
            >
              <span class="material-symbols-outlined text-2xl">close</span>
            </button>
          </div>

          <form
            id="note-form"
            class="p-6 space-y-4 overflow-y-auto flex-1"
            data-test="note-form"
            @submit.prevent="onSubmit"
          >
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  class="block label-md font-semibold text-on-surface mb-1"
                  for="note-recorded"
                >
                  {{ t("residents.nursingNotes.fields.recordedAt") }} *
                </label>
                <input
                  id="note-recorded"
                  v-model="form.recorded_at"
                  class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3 py-2 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  type="datetime-local"
                  :disabled="viewing"
                  required
                />
              </div>
              <div>
                <label
                  class="block label-md font-semibold text-on-surface mb-1"
                  for="note-shift"
                >
                  {{ t("residents.nursingNotes.fields.shift") }} *
                </label>
                <select
                  id="note-shift"
                  v-model="form.shift"
                  class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3 py-2 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  :disabled="viewing"
                  required
                >
                  <option value="morning">{{ t("residents.nursingNotes.options.shiftMorning") }}</option>
                  <option value="afternoon">
                    {{ t("residents.nursingNotes.options.shiftAfternoon") }}
                  </option>
                  <option value="night">{{ t("residents.nursingNotes.options.shiftNight") }}</option>
                </select>
              </div>
            </div>

            <div
              v-if="!viewing || viewedVitals.items.length || viewedHistory.length"
              class="bg-surface-container-low/60 rounded-xl p-3 border border-outline-variant/30"
              data-test="vitals-box"
            >
              <div class="flex items-center gap-1.5 mb-2.5">
                <span class="material-symbols-outlined text-primary text-sm">vital_signs</span>
                <span class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  {{ t("residents.nursingNotes.fields.vitalsTitle") }}
                </span>
              </div>

              <template v-if="viewing">
                <template v-if="viewedVitals.items.length">
                  <p
                    v-if="viewedVitals.legacy"
                    class="text-[11px] font-semibold text-on-surface-variant mb-1.5"
                  >
                    {{ t("vitalSigns.legacy.label") }}
                  </p>
                  <VitalSignsList :items="viewedVitals.items" />
                </template>
                <template v-else>
                  <p
                    class="text-[11px] font-semibold text-on-surface-variant mb-1.5"
                    data-test="vitals-history-label"
                  >
                    {{ t("vitalSigns.legacy.history") }}
                  </p>
                  <VitalSignsList :items="viewedHistory" />
                </template>
              </template>

              <template v-else>
                <p
                  v-if="legacyNotice?.kind === 'prefilled'"
                  class="mb-2.5 rounded-lg bg-primary/10 text-on-primary-fixed text-xs font-medium p-2.5"
                  role="status"
                  data-test="legacy-prefilled"
                >
                  {{ t("vitalSigns.legacy.prefilled") }}
                </p>
                <p
                  v-else-if="legacyNotice?.kind === 'notConverted'"
                  class="mb-2.5 rounded-lg bg-error-container text-on-error-container text-xs font-medium p-2.5"
                  role="status"
                  data-test="legacy-not-converted"
                >
                  {{ t("vitalSigns.legacy.notConverted", { values: legacyNotice.values }) }}
                </p>
                <VitalSignsFields
                  ref="vitalFieldsRef"
                  :model-value="form.vitals"
                  :errors="vitalErrors"
                  @update:model-value="onVitalsUpdate"
                />
              </template>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  class="block label-md font-semibold text-on-surface mb-1"
                  for="note-category"
                >
                  {{ t("residents.nursingNotes.fields.category") }}
                </label>
                <select
                  id="note-category"
                  v-model="form.category"
                  class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3 py-2 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  :disabled="viewing"
                >
                  <option value="routine">{{ t("residents.nursingNotes.options.categoryRoutine") }}</option>
                  <option value="clinical_incident">
                    {{ t("residents.nursingNotes.options.categoryClinicalIncident") }}
                  </option>
                  <option value="complaint">
                    {{ t("residents.nursingNotes.options.categoryComplaint") }}
                  </option>
                  <option value="post_medication">
                    {{ t("residents.nursingNotes.options.categoryPostMedication") }}
                  </option>
                  <option value="other">{{ t("residents.nursingNotes.options.categoryOther") }}</option>
                </select>
              </div>
              <div>
                <label
                  class="block label-md font-semibold text-on-surface mb-1"
                  for="note-consciousness"
                >
                  {{ t("residents.nursingNotes.fields.consciousness") }}
                </label>
                <select
                  id="note-consciousness"
                  v-model="form.consciousness"
                  class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-3 py-2 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  :disabled="viewing"
                >
                  <option value="lucid">
                    {{ t("residents.nursingNotes.options.consciousnessLucid") }}
                  </option>
                  <option value="drowsy">
                    {{ t("residents.nursingNotes.options.consciousnessDrowsy") }}
                  </option>
                  <option value="agitated">
                    {{ t("residents.nursingNotes.options.consciousnessAgitated") }}
                  </option>
                  <option value="attention">
                    {{ t("residents.nursingNotes.options.consciousnessAttention") }}
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label class="block label-md font-semibold text-on-surface mb-1" for="note-text">
                {{ t("residents.nursingNotes.fields.note") }} *
              </label>
              <textarea
                id="note-text"
                v-model="form.note"
                class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-3 body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary resize-none"
                :placeholder="t('residents.nursingNotes.placeholders.note')"
                rows="4"
                :disabled="viewing"
                :required="!hasLegacyBlocks"
              />
            </div>

            <div>
              <label class="block label-md font-semibold text-on-surface mb-1">
                {{ t("residents.nursingNotes.fields.professional") }}
              </label>
              <div
                class="flex items-center gap-3 bg-surface-container-low border border-outline-variant/30 rounded-lg px-3 py-2"
              >
                <div
                  class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-on-primary text-xs font-bold shrink-0"
                >
                  {{ userInitials }}
                </div>
                <div class="flex-1">
                  <span class="body-sm font-semibold text-on-surface">{{ userName }}</span>
                </div>
                <span
                  class="inline-flex items-center gap-1 text-xs text-primary font-semibold bg-primary-container/10 px-2 py-0.5 rounded-full"
                >
                  <span class="material-symbols-outlined text-[14px] fill-icon">verified</span>
                  {{ t("residents.nursingNotes.fields.authenticatedBadge") }}
                </span>
              </div>
            </div>
          </form>

          <div
            v-if="error"
            class="mx-6 mb-2 rounded-lg bg-error-container text-on-error-container body-sm p-3"
            role="alert"
            data-test="notes-modal-error"
          >
            {{ error }}
          </div>

          <div
            class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 p-6 border-t border-outline-variant/30 bg-surface-container-low"
          >
            <button
              type="button"
              class="w-full sm:w-auto px-4 py-2 border border-outline-variant/50 rounded-lg label-md font-semibold text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors"
              @click="closeModal"
            >
              {{
                viewing
                  ? t("residents.nursingNotes.actions.close")
                  : t("residents.nursingNotes.actions.cancel")
              }}
            </button>
            <button
              v-if="viewing && canManage"
              type="button"
              class="w-full sm:w-auto px-4 py-2 border border-primary/40 rounded-lg label-md font-semibold text-primary hover:bg-primary/10 transition-colors"
              data-test="btn-edit-from-view"
              @click="editFromView"
            >
              {{ t("residents.nursingNotes.actions.editFromView") }}
            </button>
            <button
              v-if="!viewing"
              type="submit"
              form="note-form"
              class="w-full sm:w-auto px-5 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
              data-test="btn-save-note"
              :disabled="loading"
            >
              <span v-if="loading" class="material-symbols-outlined text-lg animate-spin"
                >progress_activity</span
              >
              <span v-else class="material-symbols-outlined text-lg">check</span>
              {{
                loading
                  ? t("residents.actions.saving")
                  : t("residents.nursingNotes.actions.save")
              }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
