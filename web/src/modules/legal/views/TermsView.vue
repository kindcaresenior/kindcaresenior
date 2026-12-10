<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useLocale } from "@/i18n";
import { fetchPublishedTerms, type PublishedTerms } from "../api";
import { catalogPositions } from "../catalog";
import LegalLink from "../components/LegalLink.vue";
import LegalPageLayout from "../components/LegalPageLayout.vue";
import { TERMS_REVISION } from "../constants";

const { t, te, d } = useLocale();

const TERMS = "legal.terms";
const positions = catalogPositions(te);

const parts = () => positions(`${TERMS}.parts`, ".title");
const sections = (part: string) => positions(`${part}.sections`, ".title");
const clauses = (section: string) => positions(`${section}.clauses`, ".text");
const items = (clause: string) => positions(`${clause}.items`);
const rows = (clause: string) => positions(`${clause}.rows`, ".role");

const published = ref<PublishedTerms | null>(null);
const statusUnavailable = ref(false);
const revisionDate = new Date(`${TERMS_REVISION}T00:00:00`);

onMounted(async () => {
  try {
    published.value = await fetchPublishedTerms();
  } catch {
    statusUnavailable.value = true;
  }
});

const isDraft = computed(() => published.value?.final === false);

// The text on this page is the one that ships with the frontend build. If the
// API publishes another revision (a stale tab after a deploy), warn: the
// person must reload to read the text the system records (TASK-781b).
const outdated = computed(
  () => published.value !== null && TERMS_REVISION !== published.value.revision,
);

</script>

<template>
  <LegalPageLayout>
    <article class="space-y-8 text-on-surface" data-test="terms">
      <header class="space-y-3">
        <h1 class="headline-lg my-0">{{ t(`${TERMS}.title`) }}</h1>
        <p class="body-md text-on-surface-variant" data-test="terms-revision">
          {{ t("legal.revision", { date: d(revisionDate, { dateStyle: "long" }) }) }}
        </p>
        <p
          v-if="outdated"
          role="alert"
          class="body-md flex items-start gap-2 rounded-field border border-error/40 bg-error-container/40 p-3"
          data-test="terms-outdated"
        >
          <span class="material-symbols-outlined shrink-0 text-error" aria-hidden="true">warning</span>
          <span><strong>{{ t("legal.revisionOutdatedTitle") }}.</strong> {{ t("legal.revisionOutdated") }}</span>
        </p>
        <p
          v-if="isDraft"
          role="note"
          class="body-md flex items-start gap-2 rounded-field border border-tertiary/40 bg-tertiary-container/40 p-3"
          data-test="terms-draft"
        >
          <span class="material-symbols-outlined shrink-0 text-tertiary" aria-hidden="true">edit_note</span>
          <span><strong>{{ t("legal.draft") }}.</strong> {{ t("legal.draftNotice") }}</span>
        </p>
        <p v-if="statusUnavailable" role="status" class="body-md text-on-surface-variant">
          {{ t("legal.termsStatusUnavailable") }}
        </p>
        <p class="body-md">{{ t(`${TERMS}.intro.lead`) }}</p>
        <p class="body-md">{{ t(`${TERMS}.intro.partsLead`) }}</p>
        <ul class="body-md list-disc space-y-1 pl-6">
          <li v-for="key in positions(`${TERMS}.intro.parts`)" :key="key">{{ t(key) }}</li>
        </ul>
        <p class="body-md text-on-surface-variant">{{ t(`${TERMS}.intro.version`) }}</p>
      </header>

      <section v-for="part in parts()" :key="part" class="space-y-6" data-test="terms-part">
        <h2 class="headline-md my-0 border-b border-outline-variant/50 pb-2">{{ t(`${part}.title`) }}</h2>

        <section v-for="section in sections(part)" :key="section" class="space-y-3" data-test="terms-section">
          <h3 class="title-md my-0">{{ t(`${section}.title`) }}</h3>

          <div v-for="clause in clauses(section)" :key="clause" class="body-md space-y-2" data-test="terms-clause">
            <p class="my-0">{{ t(`${clause}.text`) }}</p>

            <ul v-if="items(clause).length" class="list-disc space-y-1 pl-6">
              <li v-for="item in items(clause)" :key="item">{{ t(item) }}</li>
            </ul>

            <div v-if="rows(clause).length" class="overflow-x-auto">
              <table class="w-full border-collapse text-left" data-test="terms-roles">
                <thead>
                  <tr class="border-b border-outline-variant">
                    <th scope="col" class="py-2 pr-4 font-semibold">{{ t(`${TERMS}.rolesTable.role`) }}</th>
                    <th scope="col" class="py-2 font-semibold">{{ t(`${TERMS}.rolesTable.access`) }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows(clause)" :key="row" class="border-b border-outline-variant/40 align-top">
                    <th scope="row" class="py-2 pr-4 font-semibold whitespace-nowrap">{{ t(`${row}.role`) }}</th>
                    <td class="py-2">{{ t(`${row}.access`) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <LegalLink v-if="te(`${clause}.link`)" :to="t(`${clause}.linkTo`)" :label="t(`${clause}.link`)" />
          </div>
        </section>
      </section>
    </article>
  </LegalPageLayout>
</template>
