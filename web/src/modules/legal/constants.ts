import type { RouteLocationRaw } from "vue-router";

// Revision of the Terms text that ships with this version of the system
// (clause 10.1). Change it together with the text in `messages.ts`.
export const TERMS_REVISION = new Date(2026, 11, 9);

// While true, the page says the text is a draft (TASK-754a).
export const TERMS_IS_DRAFT = true;

// Revision of the Privacy Policy text (clause 11.1), changed together with the
// text in `messages.ts` (TASK-754b).
export const PRIVACY_REVISION = new Date(2026, 11, 9);

// While true, the page says the Privacy Policy is a draft (TASK-754b).
export const PRIVACY_IS_DRAFT = true;

// Official text of the license, reachable from any installation (TASK-777).
export const AGPL_URL = "https://www.gnu.org/licenses/agpl-3.0.html";

// Destinations of the clause links. A clause names one by its id in `linkTo`;
// addresses never go into the catalog, where vue-i18n would parse them.
export const LEGAL_LINKS = {
  agpl: AGPL_URL,
  lgpd: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm",
  anpdTransfer: "https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados",
  anpdIncident: "https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html",
  anpdPetition: "https://www.gov.br/anpd/pt-br/canais_atendimento/cidadao-titular-de-dados/denuncia-peticao-de-titular-referente-lgpd",
  googlePrivacy: "https://policies.google.com/privacy",
  terms: { name: "terms" },
  privacy: { name: "privacy" },
} satisfies Record<string, string | RouteLocationRaw>;

export type LegalLinkId = keyof typeof LEGAL_LINKS;
