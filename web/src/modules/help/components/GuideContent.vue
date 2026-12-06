<script setup lang="ts">
import { nextTick, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLocale } from "@/i18n";
import { AVAILABLE_ROLES, roleLabelKey } from "@/shared/composables/usePermission";
import { GUIDE_AREAS } from "../guide";
import type { GuideArea, GuideTopic } from "../guide/types";

const route = useRoute();
const router = useRouter();
const { t, te } = useLocale();

const areaKey = (area: GuideArea) => `help.guide.areas.${area.key}`;
const topicKey = (area: GuideArea, topic: GuideTopic) => `${areaKey(area)}.topics.${topic.key}`;

function stepKeys(area: GuideArea, topic: GuideTopic): string[] {
  const keys: string[] = [];
  while (te(`${topicKey(area, topic)}.steps.${keys.length}`)) {
    keys.push(`${topicKey(area, topic)}.steps.${keys.length}`);
  }
  return keys;
}

// From the route itself, so the guide follows the access rules of the app.
// Not `router.resolve`: it throws for routes with parameters, such as a resident's page.
const routeMeta = new Map(router.getRoutes().map(({ name, meta }) => [name, meta]));

function whoCanUse(topic: GuideTopic): string {
  const meta = routeMeta.get(topic.route);
  if (!meta?.requiresAuth) return t("help.everyone");
  const allowed = topic.roles ?? meta.roles;
  if (allowed === undefined) return t("help.everyoneSignedIn");
  const roles = [allowed].flat();
  return AVAILABLE_ROLES
    // A head nurse also holds the nurse role.
    .filter((role) => roles.includes(role) || (role === "head_nurse" && roles.includes("nurse")))
    .map((role) => t(roleLabelKey(role)))
    .join(", ");
}

// The router does not scroll to anchors, and on wide screens the app scrolls
// its <main>, not the window: scrollIntoView covers both.
function goTo(hash: string) {
  const id = hash.slice(1);
  if (!GUIDE_AREAS.some((area) => area.id === id)) return;
  const heading = document.getElementById(id);
  heading?.scrollIntoView();
  heading?.focus({ preventScroll: true });
}

onMounted(() => goTo(route.hash));
watch(() => route.hash, async (hash) => {
  await nextTick();
  goTo(hash);
});
</script>

<template>
  <div class="space-y-8">
    <nav
      :aria-label="t('help.index')"
      class="rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4 sm:p-5"
      data-test="guide-index"
    >
      <p class="label-md text-on-surface-variant">{{ t("help.index") }}</p>
      <ul class="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="area in GUIDE_AREAS" :key="area.id">
          <!-- The click also covers the area already in the address, which is not a navigation. -->
          <RouterLink
            :to="{ hash: `#${area.id}` }"
            class="flex min-h-11 items-center gap-2 rounded-field px-2 font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
            @click="goTo(`#${area.id}`)"
          >
            <span class="material-symbols-outlined" aria-hidden="true">{{ area.icon }}</span>
            {{ t(`${areaKey(area)}.title`) }}
          </RouterLink>
        </li>
      </ul>
    </nav>

    <section v-for="area in GUIDE_AREAS" :key="area.id" :aria-labelledby="area.id" data-test="guide-area">
      <h2 :id="area.id" tabindex="-1" class="headline-md flex scroll-mt-24 items-center gap-2 text-on-surface outline-none">
        <span class="material-symbols-outlined text-primary" aria-hidden="true">{{ area.icon }}</span>
        {{ t(`${areaKey(area)}.title`) }}
      </h2>
      <p class="body-md text-on-surface-variant">{{ t(`${areaKey(area)}.summary`) }}</p>

      <div class="mt-4 space-y-4">
        <article
          v-for="topic in area.topics"
          :key="topic.key"
          class="rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4 sm:p-6"
          data-test="guide-topic"
        >
          <h3 class="title-md text-on-surface">{{ t(`${topicKey(area, topic)}.title`) }}</h3>
          <p class="body-sm mt-1 text-on-surface-variant" data-test="guide-roles">
            <strong>{{ t("help.whoCanUse") }}</strong> {{ whoCanUse(topic) }}
          </p>
          <ol class="body-md mt-4 list-decimal space-y-2 pl-6 text-on-surface marker:font-bold marker:text-primary">
            <li v-for="key in stepKeys(area, topic)" :key="key" class="pl-1">{{ t(key) }}</li>
          </ol>
          <p
            v-if="te(`${topicKey(area, topic)}.tip`)"
            class="body-sm mt-4 flex items-start gap-2 rounded-field bg-primary/5 p-3 text-on-surface"
            data-test="guide-tip"
          >
            <span class="material-symbols-outlined shrink-0 text-lg leading-5 text-primary" aria-hidden="true">info</span>
            <span><strong>{{ t("help.tip") }}</strong> {{ t(`${topicKey(area, topic)}.tip`) }}</span>
          </p>
          <img
            v-if="topic.image"
            :src="topic.image.src"
            :width="topic.image.width"
            :height="topic.image.height"
            :alt="t(`${topicKey(area, topic)}.imageAlt`)"
            loading="lazy"
            class="mx-auto mt-5 h-auto max-w-full rounded-field border border-outline-variant/50"
          />
        </article>
      </div>
    </section>
  </div>
</template>
