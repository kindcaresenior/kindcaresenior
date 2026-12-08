<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useLocale } from "@/i18n";
import { parseNoteText } from "@/modules/nursing-notes/domain/note-format";
import { resolveNoteVitals } from "@/modules/nursing-notes/domain/vitals";
import {
  CATEGORY_OPTION_LABEL_KEYS,
  CONSCIOUSNESS_LABEL_KEYS,
  GENERAL_CONDITION_LABEL_KEYS,
  SHIFT_OPTION_LABEL_KEYS,
} from "@/modules/nursing-notes/domain/labels";
import { valuesToDisplayItems } from "@/modules/vital-signs/domain/display";
import type { NursingEvolutionRow } from "../api";

const props = defineProps<{
  note: NursingEvolutionRow;
  timezone: string;
  expanded: boolean;
  hideResident?: boolean;
  /** Another facility's record (TASK-768b): no link to the resident record. */
  hideResidentLink?: boolean;
}>();
const emit = defineEmits<{ toggle: [] }>();
const { t, d, n } = useLocale();

// Material icon per shift, as in the approved design.
const SHIFT_ICONS: Record<string, string> = {
  morning: "wb_sunny",
  afternoon: "wb_twilight",
  night: "bedtime",
};
type VitalItem = { key: string; label: string; value: string; unit: string };
type Chip = { label: string; tone: string; icon?: string };
// Colour of the assessment chips, from the value the nurse recorded (no
// clinical rule is inferred here): attention values in the alert tone,
// intermediate ones in the soft amber tone, the rest neutral.
const CHIP_TONES = {
  alert: "bg-error-container text-on-error-container",
  caution: "bg-tertiary-fixed text-tertiary",
  neutral: "bg-surface-container-high text-on-surface-variant",
};
const GENERAL_CONDITION_TONES: Record<string, keyof typeof CHIP_TONES> = {
  compromised: "alert",
  regular: "caution",
};
const CONSCIOUSNESS_TONES: Record<string, keyof typeof CHIP_TONES> = {
  attention: "alert",
  drowsy: "caution",
  agitated: "caution",
};
// Vital signs shown on a collapsed record, in this order.
const SUMMARY_SIGNS = ["blood_pressure", "heart_rate", "oxygen_saturation"];
const row = computed(() => {
  const note = props.note;
  const recordedAt = new Date(note.recorded_at);
  const timeZone = props.timezone;
  return {
    ...note,
    time: d(recordedAt, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }),
    day: d(recordedAt, { day: "2-digit", month: "2-digit", year: "numeric", timeZone }),
    shiftLabel: t(SHIFT_OPTION_LABEL_KEYS[note.shift] ?? "reports.terms.unknownValue"),
    shiftIcon: SHIFT_ICONS[note.shift] ?? "schedule",
    authorName: note.author?.name ?? t("reports.evolution.unavailable"),
    authorInitials: initials(note.author?.name),
    residentInitials: initials(note.resident.name),
    detail: detail(note),
  };
});
function initials(name: string | undefined): string {
  if (!name) return "?";
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")).toUpperCase();
}
function detail(row: NursingEvolutionRow) {
  const parsed = parseNoteText(row.note);
  const vitals = resolveNoteVitals(row);
  const category = tagLabel(CATEGORY_OPTION_LABEL_KEYS, parsed.category);
  const conditions = [
    chip(GENERAL_CONDITION_LABEL_KEYS, GENERAL_CONDITION_TONES, parsed.generalCondition),
    chip(CONSCIOUSNESS_LABEL_KEYS, CONSCIOUSNESS_TONES, parsed.consciousness),
  ].filter((value): value is Chip => value !== null);
  const signs: VitalItem[] =
    vitals.kind === "legacy"
      ? vitals.items.map((item) => ({
          key: item.key,
          label: t(`vitalSigns.labels.${item.key}`),
          value: item.raw,
          unit: "",
        }))
      : vitals.kind === "structured"
        ? valuesToDisplayItems(vitals.values, (value) => n(value, { useGrouping: false })).map(
            (item) => ({
              key: item.key,
              label: t(`vitalSigns.labels.${item.key}`),
              value: item.value,
              unit: t(`vitalSigns.units.${item.key}`),
            })
          )
        : [];
  // Removed measurement: the old text block stays visible as history only,
  // apart from the active signs and out of the collapsed summary. It is shown
  // as written, every block and every line, not only the fields the legacy
  // parser recognises.
  const history =
    row.vital_signs_status === "removed" && parsed.legacyVitalsBlock
      ? parsed.legacyVitalsBlock
          .split(/\[\/?SINAIS_VITAIS\]/)
          .map((part) => part.trim())
          .filter(Boolean)
          .join("\n\n")
      : "";
  const summary = SUMMARY_SIGNS.flatMap((key) => {
    const item = signs.find((sign) => sign.key === key);
    return item
      ? [`${t(`vitalSigns.abbreviations.${key}`)} ${item.value}${item.unit ? ` ${item.unit}` : ""}`]
      : [];
  });
  return { text: parsed.text, category, conditions, signs, history, summary, legacy: vitals.kind === "legacy" };
}
// parseNoteText returns whatever text a tag holds; an old note may carry a
// value the label maps do not know, which must not break the list.
function tagLabel(keys: Record<string, string>, value: string | null): string | null {
  if (!value) return null;
  const key = keys[value];
  return key ? t(key) : t("reports.terms.unknownValue");
}
function chip(
  keys: Record<string, string>,
  tones: Record<string, keyof typeof CHIP_TONES>,
  value: string | null
): Chip | null {
  const label = tagLabel(keys, value);
  if (!label || !value) return null;
  const tone = tones[value] ?? "neutral";
  return { label, tone: CHIP_TONES[tone], icon: tone === "alert" ? "warning" : undefined };
}
</script>

<template>
  <article
    class="p-4 md:px-6 md:py-5"
    :aria-labelledby="`evolution-${row.id}-${hideResident ? 'date' : 'resident'}`"
    data-test="report-card"
  >
    <div class="grid grid-cols-[1fr_auto] md:grid-cols-12 gap-x-3 md:gap-x-4 gap-y-2 md:gap-y-3 items-center">
      <!-- Residente -->
      <div
        v-if="!hideResident || (!expanded && row.detail.summary.length)"
        class="flex items-center gap-3 min-w-0"
        :class="hideResident ? 'col-span-full md:order-6' : 'md:order-2 md:col-span-4'"
      >
        <span
          v-if="!hideResident"
          class="md:hidden w-11 h-11 shrink-0 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center label-md font-bold"
          aria-hidden="true"
          >{{ row.residentInitials }}</span
        >
        <div class="min-w-0">
          <p v-if="!hideResident" :id="`evolution-${row.id}-resident`" class="title-sm font-bold text-on-surface truncate">
            {{ row.resident.name }}
          </p>
          <p
            v-if="!expanded && row.detail.summary.length"
            class="text-[13px] leading-5 text-on-surface-variant"
            :class="{ truncate: !hideResident }"
            data-test="vitals-summary"
          >
            {{ row.detail.summary.join(" · ") }}
          </p>
        </div>
      </div>

      <!-- Expandir -->
      <div class="md:order-5 md:col-span-1 md:text-right"
        :class="{ 'col-start-2 row-start-1 md:col-start-auto md:row-start-auto': hideResident }">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 px-2 rounded-full transition-colors"
          :class="
            expanded
              ? 'bg-primary/10 text-primary'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
          "
          :aria-expanded="expanded"
          :aria-controls="expanded ? `evolution-${row.id}` : undefined"
          :aria-label="t(expanded ? 'reports.evolution.hide' : 'reports.evolution.details')"
          @click="emit('toggle')"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{
            expanded ? "expand_less" : "expand_more"
          }}</span>
        </button>
      </div>

      <!-- Data, turno e autor: uma linha no celular, colunas no desktop -->
      <dl
        class="flex flex-wrap items-center gap-x-3 gap-y-1.5 body-sm text-on-surface-variant md:contents"
        :class="hideResident ? 'col-start-1 row-start-1 md:col-start-auto md:row-start-auto' : 'col-span-2 pl-14'"
      >
        <div class="flex items-center gap-1 md:order-1 md:flex-col md:items-start md:gap-0" :class="hideResident ? 'md:col-span-3' : 'md:col-span-2'">
          <dt class="sr-only">{{ t("reports.evolution.date") }}</dt>
          <dd :id="`evolution-${row.id}-date`" class="contents">
            <span class="label-md font-bold text-on-surface md:text-[15px]">{{ row.time }}</span>
            <span class="body-sm text-on-surface-variant">{{ row.day }}</span>
          </dd>
        </div>
        <div class="md:order-3 md:col-span-2">
          <dt class="sr-only">{{ t("reports.evolution.shift") }}</dt>
          <dd
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container label-sm font-semibold text-on-surface"
            :class="{ 'bg-tertiary-fixed text-tertiary': row.shift === 'afternoon' }"
          >
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ row.shiftIcon }}</span>
            {{ row.shiftLabel }}
          </dd>
        </div>
        <div class="flex items-center gap-2 min-w-0 md:order-4" :class="hideResident ? 'md:col-span-6' : 'md:col-span-3'">
          <dt class="sr-only">{{ t("reports.evolution.author") }}</dt>
          <dd class="flex items-center gap-2 min-w-0">
            <span
              class="w-7 h-7 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-bold"
              aria-hidden="true"
              >{{ row.authorInitials }}</span
            >
            <span class="truncate text-on-surface">{{ row.authorName }}</span>
          </dd>
        </div>
      </dl>
    </div>

    <!-- Detalhe -->
    <div
      v-if="expanded"
      :id="`evolution-${row.id}`"
      class="mt-4 bg-surface-container-low p-4 rounded-xl space-y-4"
    >
      <div
        v-if="row.detail.category || row.detail.conditions.length"
        class="flex flex-wrap items-center gap-2"
      >
        <span
          v-if="row.detail.category"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface text-primary label-sm font-bold shadow-sm"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">fact_check</span>
          {{ row.detail.category }}
        </span>
        <span
          v-for="item in row.detail.conditions"
          :key="item.label"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg label-sm font-semibold"
          :class="item.tone"
        >
          <span v-if="item.icon" class="material-symbols-outlined text-[16px]" aria-hidden="true">{{
            item.icon
          }}</span>
          {{ item.label }}
        </span>
      </div>

      <div v-if="row.detail.signs.length">
        <p class="label-sm font-bold uppercase tracking-wider text-on-surface-variant mb-2">
          {{ t("reports.evolution.vitalsTitle") }}
          <span v-if="row.detail.legacy" class="normal-case font-normal tracking-normal">
            · {{ t("vitalSigns.legacy.label") }}</span
          >
        </p>
        <dl class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <div
            v-for="item in row.detail.signs"
            :key="item.key"
            class="bg-surface p-3 rounded-lg shadow-sm flex flex-col gap-1"
          >
            <dt class="text-[11px] text-on-surface-variant">{{ item.label }}</dt>
            <dd class="flex items-baseline gap-1">
              <span class="text-[18px] font-bold text-on-surface">{{ item.value }}</span>
              <span v-if="item.unit" class="text-[11px] text-outline">{{ item.unit }}</span>
            </dd>
          </div>
        </dl>
      </div>

      <div v-if="row.detail.history" data-test="vitals-history">
        <p class="label-sm font-bold uppercase tracking-wider text-on-surface-variant mb-2">
          {{ t("vitalSigns.legacy.history") }}
        </p>
        <p
          class="bg-surface/60 p-3 rounded-lg border border-dashed border-outline-variant body-sm text-on-surface-variant whitespace-pre-wrap"
        >{{ row.detail.history }}</p>
      </div>

      <div class="bg-surface p-4 rounded-lg shadow-sm space-y-2">
        <p class="flex items-center gap-1.5 label-md font-bold text-on-surface">
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">description</span>
          {{ t("reports.evolution.descriptionTitle") }}
        </p>
        <p class="body-md text-on-surface leading-relaxed whitespace-pre-wrap">
          {{ row.detail.text || t("reports.evolution.noText") }}
        </p>
      </div>

      <div v-if="!hideResident && !hideResidentLink" class="flex justify-end">
        <RouterLink
          :to="{ name: 'resident-detail', params: { id: row.resident.id } }"
          class="inline-flex items-center gap-1.5 px-4 min-h-11 bg-primary text-on-primary rounded-xl label-md shadow-sm hover:opacity-90 transition-opacity"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          {{ t("reports.evolution.viewResident") }}
        </RouterLink>
      </div>
    </div>
  </article>
</template>
