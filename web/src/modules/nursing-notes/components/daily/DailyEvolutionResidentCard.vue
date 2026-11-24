<script setup lang="ts">
import { computed } from "vue";
import { useLocale } from "@/i18n";
import { ageFromBirthDate } from "@/shared/utils/age";
import { parseDate } from "@/shared/utils";
import ResidentCareStatusBadge from "@/modules/residentes/components/ResidentCareStatusBadge.vue";
import { defaultResidentCareStatusMap, type ResidentCareStatus } from "@/modules/residentes/domain";
import type { DailyOverviewItem } from "../../api";

const props = defineProps<{ item: DailyOverviewItem; awaitingRefresh?: boolean }>();
const emit = defineEmits<{ open: [item: DailyOverviewItem, trigger: HTMLElement] }>();

const { t, d } = useLocale();

const resident = computed(() => props.item.resident);
const pending = computed(() => props.item.status === "pending");
const age = computed(() => ageFromBirthDate(resident.value.birth_date));

const initials = computed(() => {
  const parts = resident.value.name.trim().split(/\s+/);
  return (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : resident.value.name.slice(0, 2)).toUpperCase();
});

const careStatus = computed<ResidentCareStatus>(
  () =>
    defaultResidentCareStatusMap[resident.value.care_status as ResidentCareStatus["value"]] ?? {
      value: "stable",
      labelKey: "residents.messages.unknownValue",
      cssClass: "badge badge-muted",
    },
);

const recordedLabel = computed(() => {
  const date = props.item.last_recorded_at ? parseDate(props.item.last_recorded_at) : null;
  if (!date) return "";
  const time = d(date, { hour: "2-digit", minute: "2-digit" });
  const author = props.item.last_author?.name;
  return author
    ? t("nursingNotes.daily.card.recordedAt", { time, author })
    : t("nursingNotes.daily.card.recordedAtUnknownAuthor", { time });
});

const onOpen = (event: Event) => emit("open", props.item, event.currentTarget as HTMLElement);
</script>

<template>
  <article
    class="relative rounded-2xl bg-surface-container-lowest border overflow-hidden"
    :class="
      pending
        ? 'border-tertiary/40 shadow-sm'
        : 'border-outline-variant/30 opacity-90'
    "
    :data-status="item.status"
    data-test="daily-card"
  >
    <span v-if="pending" class="absolute inset-y-0 left-0 w-1.5 bg-tertiary" aria-hidden="true" />
    <div class="p-4 pl-5 space-y-3">
      <div class="flex items-start gap-3">
        <img
          v-if="resident.photo_url"
          :src="resident.photo_url"
          alt=""
          class="w-12 h-12 rounded-full object-cover shrink-0"
        />
        <div
          v-else
          class="w-12 h-12 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          {{ initials }}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-bold text-on-surface leading-tight truncate" data-test="card-name">{{ resident.name }}</h3>
            <span
              v-if="pending"
              class="shrink-0 inline-flex items-center gap-1 rounded-full bg-tertiary text-on-tertiary px-2.5 py-0.5 text-[11px] font-bold"
              data-test="card-status-pending"
            >
              {{ t("nursingNotes.daily.status.pending") }}
            </span>
            <span
              v-else
              class="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-[11px] font-bold"
              data-test="card-status-completed"
            >
              <span class="material-symbols-outlined text-sm" aria-hidden="true">check_circle</span>
              {{ t("nursingNotes.daily.status.completed") }}
            </span>
          </div>
          <p class="text-xs text-on-surface-variant mt-0.5">
            <template v-if="age !== null">{{ t("nursingNotes.daily.card.age", { age }) }} · </template>
            {{ resident.room ? t("nursingNotes.daily.card.room", { room: resident.room }) : t("nursingNotes.daily.card.noRoom") }}
            <template v-if="resident.wing"> · {{ resident.wing.name }}</template>
          </p>
          <div class="mt-1.5"><ResidentCareStatusBadge :status="careStatus" /></div>
        </div>
      </div>

      <p v-if="!pending && recordedLabel" class="text-xs text-on-surface-variant" data-test="card-recorded">
        {{ recordedLabel }}
      </p>

      <button
        type="button"
        class="w-full min-h-12 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors"
        :class="[
          pending
            ? 'bg-primary text-on-primary hover:bg-primary-container'
            : 'border border-primary/40 text-primary hover:bg-primary/10',
          { 'opacity-60': awaitingRefresh },
        ]"
        :disabled="awaitingRefresh"
        :data-test="awaitingRefresh ? 'btn-saved' : pending ? 'btn-register' : 'btn-complement'"
        @click="onOpen"
      >
        <span class="material-symbols-outlined text-lg" aria-hidden="true">{{ awaitingRefresh ? "check" : pending ? "edit_note" : "add_comment" }}</span>
        {{ t(`nursingNotes.daily.card.${awaitingRefresh ? "saved" : pending ? "register" : "complement"}`) }}
      </button>
    </div>
  </article>
</template>
