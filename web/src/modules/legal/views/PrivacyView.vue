<script setup lang="ts">
import { useLocale } from "@/i18n";
import { catalogPositions } from "../catalog";
import LegalLink from "../components/LegalLink.vue";
import LegalPageLayout from "../components/LegalPageLayout.vue";
import { PRIVACY_IS_DRAFT, PRIVACY_REVISION } from "../constants";

const { t, te, d } = useLocale();

const PRIVACY = "legal.privacy";
const positions = catalogPositions(te);

const sections = () => positions(`${PRIVACY}.sections`, ".title");
const clauses = (section: string) => positions(`${section}.clauses`, ".text");
const items = (clause: string) => positions(`${clause}.items`);
const entries = (clause: string) => positions(`${clause}.entries`, ".term");
const rows = (clause: string) => positions(`${clause}.rows`, ".category");

// Identification and contacts of this installation (D1). Plain text from the
// build, never part of a catalog message: vue-i18n would parse `@` and `{}`.
const setting = (value?: string) => value?.trim() ?? "";
const installation = {
  controller: setting(import.meta.env.VITE_PRIVACY_CONTROLLER_NAME),
  contact: setting(import.meta.env.VITE_PRIVACY_CONTACT_EMAIL),
  dpoName: setting(import.meta.env.VITE_PRIVACY_DPO_NAME),
  dpoEmail: setting(import.meta.env.VITE_PRIVACY_DPO_EMAIL),
};
const hasInstallation = Object.values(installation).some(Boolean);
</script>

<template>
  <LegalPageLayout>
    <article class="space-y-8 text-on-surface" data-test="privacy">
      <header class="space-y-3">
        <h1 class="headline-lg my-0">{{ t(`${PRIVACY}.title`) }}</h1>
        <p class="body-md text-on-surface-variant" data-test="privacy-revision">
          {{ t("legal.revision", { date: d(PRIVACY_REVISION, { dateStyle: "long" }) }) }}
        </p>
        <p
          v-if="PRIVACY_IS_DRAFT"
          role="note"
          class="body-md flex items-start gap-2 rounded-field border border-tertiary/40 bg-tertiary-container/40 p-3"
          data-test="privacy-draft"
        >
          <span class="material-symbols-outlined shrink-0 text-tertiary" aria-hidden="true">edit_note</span>
          <span><strong>{{ t("legal.draft") }}.</strong> {{ t("legal.draftNotice") }}</span>
        </p>
        <div v-for="paragraph in positions(`${PRIVACY}.intro`, '.text')" :key="paragraph" class="body-md space-y-1">
          <p class="my-0">{{ t(`${paragraph}.text`) }}</p>
          <LegalLink v-if="te(`${paragraph}.link`)" :to="t(`${paragraph}.linkTo`)" :label="t(`${paragraph}.link`)" />
        </div>
      </header>

      <section v-for="section in sections()" :key="section" class="space-y-3" data-test="privacy-section">
        <h2 class="headline-md my-0 border-b border-outline-variant/50 pb-2">{{ t(`${section}.title`) }}</h2>

        <div v-for="clause in clauses(section)" :key="clause" class="body-md space-y-2" data-test="privacy-clause">
          <p class="my-0">{{ t(`${clause}.text`) }}</p>

          <template v-if="te(`${clause}.slot`)">
            <ul v-if="hasInstallation" class="list-disc space-y-1 pl-6" data-test="privacy-installation">
              <li v-if="installation.controller" data-test="privacy-controller">
                <strong>{{ t(`${PRIVACY}.installation.controller`) }}:</strong> {{ installation.controller }}
              </li>
              <li v-if="installation.contact" data-test="privacy-contact">
                <strong>{{ t(`${PRIVACY}.installation.contact`) }}:</strong> <a :href="`mailto:${installation.contact}`" class="font-semibold break-all text-primary hover:underline">{{ installation.contact }}</a>
              </li>
              <!-- Name and email, or only the one configured: no stray comma. -->
              <li v-if="installation.dpoName || installation.dpoEmail" data-test="privacy-dpo">
                <strong>{{ t(`${PRIVACY}.installation.dpo`) }}:</strong> <span v-if="installation.dpoName">{{ installation.dpoName }}</span><span v-if="installation.dpoName && installation.dpoEmail">, </span><a v-if="installation.dpoEmail" :href="`mailto:${installation.dpoEmail}`" class="font-semibold break-all text-primary hover:underline">{{ installation.dpoEmail }}</a>
              </li>
            </ul>
            <p v-else class="my-0 text-on-surface-variant" data-test="privacy-installation-empty">
              {{ t(`${PRIVACY}.installation.empty`) }}
            </p>
          </template>

          <ul v-if="items(clause).length" class="list-disc space-y-1 pl-6">
            <li v-for="item in items(clause)" :key="item">{{ t(item) }}</li>
          </ul>

          <ul v-if="entries(clause).length" class="list-disc space-y-1 pl-6">
            <li v-for="entry in entries(clause)" :key="entry">
              <strong>{{ t(`${entry}.term`) }}.</strong> {{ t(`${entry}.text`) }}
            </li>
          </ul>

          <div v-if="rows(clause).length" class="overflow-x-auto">
            <table class="w-full border-collapse text-left" data-test="privacy-data">
              <thead>
                <tr class="border-b border-outline-variant">
                  <th scope="col" class="py-2 pr-4 font-semibold">{{ t(`${PRIVACY}.dataTable.category`) }}</th>
                  <th scope="col" class="py-2 pr-4 font-semibold">{{ t(`${PRIVACY}.dataTable.examples`) }}</th>
                  <th scope="col" class="py-2 font-semibold">{{ t(`${PRIVACY}.dataTable.classification`) }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows(clause)" :key="row" class="border-b border-outline-variant/40 align-top">
                  <th scope="row" class="py-2 pr-4 font-semibold">{{ t(`${row}.category`) }}</th>
                  <td class="py-2 pr-4">{{ t(`${row}.examples`) }}</td>
                  <td class="py-2">{{ t(`${row}.classification`) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <LegalLink v-if="te(`${clause}.link`)" :to="t(`${clause}.linkTo`)" :label="t(`${clause}.link`)" />
        </div>
      </section>
    </article>
  </LegalPageLayout>
</template>
