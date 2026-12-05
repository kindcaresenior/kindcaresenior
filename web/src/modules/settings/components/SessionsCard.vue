<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import AppConfirmDialog from "@/shared/components/AppConfirmDialog.vue";
import { useLocale, useTranslator } from "@/i18n";
import { extractApiErrorLocalized } from "@/shared/errors";
import { endOtherSessions, endSession, listSessions, type Session } from "../api";
import { parseDevice } from "../device";

const { t, d } = useLocale();
const translator = useTranslator();

const sessions = ref<Session[] | null>(null);
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const ended = ref("");
// What the open dialog is about to end: one session or all the others.
const target = ref<Session | "others" | null>(null);

const others = computed(() => sessions.value?.filter((session) => !session.is_current) ?? []);

function deviceName(session: Session): string {
  const { browser, system } = parseDevice(session.user_agent);
  if (browser && system) return t("settings.sessions.device", { browser, system });
  return browser ?? system ?? t("settings.sessions.unknownDevice");
}

const when = (value: string) => d(new Date(value), { dateStyle: "short", timeStyle: "short" });

const confirmation = computed(() => {
  if (target.value === "others") {
    return {
      title: t("settings.sessions.endOthers"),
      message: t("settings.sessions.confirmOthers"),
    };
  }
  if (!target.value) return { title: "", message: "" };
  return {
    title: t("settings.sessions.endTitle"),
    message: t("settings.sessions.confirmOne", {
      device: deviceName(target.value),
      date: when(target.value.created_at),
    }),
  };
});

// Only the latest request may fill the card: a slower, older answer could bring
// back sessions that a password change has already ended.
let latestLoad = 0;

async function load() {
  const request = ++latestLoad;
  loading.value = true;
  error.value = "";
  try {
    const list = await listSessions();
    if (request === latestLoad) sessions.value = list;
  } catch (err) {
    if (request === latestLoad) error.value = extractApiErrorLocalized(translator, err, "settings.sessions.loadError");
  } finally {
    if (request === latestLoad) loading.value = false;
  }
}

async function confirmEnd() {
  const chosen = target.value;
  target.value = null;
  if (!chosen || busy.value) return;
  busy.value = true;
  error.value = "";
  ended.value = "";
  try {
    if (chosen === "others") await endOtherSessions();
    else await endSession(chosen.id);
  } catch (err) {
    // 404: it had already ended, which is what the person asked for.
    if ((err as { response?: { status?: number } }).response?.status !== 404) {
      error.value = extractApiErrorLocalized(translator, err, "settings.sessions.endError");
      busy.value = false;
      return;
    }
  }
  ended.value = t(chosen === "others" ? "settings.sessions.endedOthers" : "settings.sessions.endedOne");
  sessions.value = sessions.value?.filter((s) => s.is_current || (chosen !== "others" && s.id !== chosen.id)) ?? null;
  await load();
  busy.value = false;
}

onMounted(load);
defineExpose({ reload: load });
</script>

<template>
  <section
    aria-labelledby="sessions-settings-title"
    data-test="sessions-card"
    class="mb-6 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-6 shadow-[var(--shadow-soft)]"
  >
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant/30 pb-4">
      <div class="flex items-start gap-3">
        <span aria-hidden="true" class="material-symbols-outlined flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/10 text-primary">devices</span>
        <div>
          <h2 id="sessions-settings-title" class="headline-md text-on-surface">{{ t("settings.sessions.title") }}</h2>
          <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.sessions.description") }}</p>
        </div>
      </div>
      <span class="rounded-md bg-surface-container px-2 py-1 label-sm text-on-surface-variant">{{ t("settings.personal") }}</span>
    </div>

    <div class="pt-6">
      <div v-if="error" role="alert" data-test="sessions-error" class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-error-container p-4 text-on-error-container body-sm">
        <span>{{ error }}</span>
        <button type="button" data-test="sessions-retry" class="label-md underline" :disabled="loading" @click="load">{{ t("settings.sessions.retry") }}</button>
      </div>
      <p v-if="ended" role="status" data-test="sessions-ended" class="rounded-xl bg-primary-container/10 text-primary p-4 mb-5 body-sm">{{ ended }}</p>
      <p v-if="loading && !sessions" class="body-sm text-on-surface-variant">{{ t("settings.sessions.loading") }}</p>

      <ul v-if="sessions" class="divide-y divide-outline-variant/30">
        <li
          v-for="session in sessions"
          :key="session.id"
          :data-test="`session-${session.id}`"
          class="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 label-md text-on-surface">
              {{ deviceName(session) }}
              <span v-if="session.is_current" data-test="current-session" class="rounded-md bg-primary-container/10 px-2 py-0.5 label-sm text-primary">{{ t("settings.sessions.current") }}</span>
            </p>
            <p class="body-sm text-on-surface-variant mt-1">{{ t("settings.sessions.signedInAt", { date: when(session.created_at) }) }}</p>
            <p class="body-sm text-on-surface-variant">{{ t("settings.sessions.lastUsedAt", { date: when(session.last_used_at) }) }}</p>
          </div>
          <button
            v-if="!session.is_current"
            type="button"
            class="btn-secondary w-full shrink-0 sm:w-auto"
            :data-test="`end-session-${session.id}`"
            :aria-label="t('settings.sessions.endDevice', { device: deviceName(session) })"
            :disabled="busy"
            @click="target = session"
          >
            {{ t("settings.sessions.end") }}
          </button>
        </li>
      </ul>

      <p class="mt-4 flex items-start gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-low p-3 body-sm text-on-surface-variant">
        <span aria-hidden="true" class="material-symbols-outlined text-lg">info</span>
        {{ t("settings.sessions.unrecognized") }}
      </p>

      <div v-if="others.length > 1" class="mt-6 flex flex-col sm:flex-row sm:justify-end">
        <button type="button" data-test="end-other-sessions" class="btn-secondary" :disabled="busy" @click="target = 'others'">{{ t("settings.sessions.endOthers") }}</button>
      </div>
    </div>

    <AppConfirmDialog
      :open="target !== null"
      :title="confirmation.title"
      :message="confirmation.message"
      :confirm-text="t('settings.sessions.end')"
      @confirm="confirmEnd"
      @close="target = null"
    />
  </section>
</template>
