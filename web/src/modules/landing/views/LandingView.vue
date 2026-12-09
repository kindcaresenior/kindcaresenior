<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useLocale, type Locale } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";
import SourceCodeLink from "@/components/SourceCodeLink.vue";
import { GUIDE_PUBLISHED } from "@/modules/help/guide/published";
import flagBR from "../assets/flag-br.svg";
import flagUS from "../assets/flag-us.svg";

const router = useRouter();
const { t, locale, locales, setLocale } = useLocale();

// URL do repositório vinda do ambiente (TASK-751). Sem ela, os links do
// GitHub não aparecem, em vez de apontar para um endereço inválido.
const repositoryUrl = import.meta.env.VITE_REPOSITORY_URL?.trim() ?? "";

const issuesUrl = repositoryUrl ? repositoryUrl.replace(/\/+$/, "") + "/issues" : "";

// Bandeira de cada idioma, em SVG: emojis de bandeira não aparecem no Windows.
// O nome do idioma vem de SUPPORTED_LOCALES e fica no aria-label/title.
const LOCALE_FLAGS: Record<Locale, string> = {
  "pt-BR": flagBR,
  en: flagUS,
};

const localeLabel = (code: Locale) => locales.find((option) => option.code === code)?.label ?? code;

const comparisonPhases = [
  { key: "before", tone: "neutral", items: ["recordsBefore", "dosesBefore", "mealsBefore"] },
  { key: "after", tone: "primary", items: ["recordsAfter", "dosesAfter", "mealsAfter"] },
] as const;

const features = [
  { key: "clinical", icon: "assignment_ind", tone: "primary" },
  { key: "medication", icon: "medication", tone: "secondary" },
  { key: "nutrition", icon: "restaurant", tone: "tertiary" },
  { key: "organization", icon: "calendar_month", tone: "primary" },
] as const;

const languageMenuOpen = ref(false);
const languagePicker = ref<HTMLElement | null>(null);
const languageButton = ref<HTMLButtonElement | null>(null);

function chooseLanguage(code: Locale) {
  setLocale(code);
  languageMenuOpen.value = false;
  languageButton.value?.focus();
}

function closeLanguageMenuOutside(event: MouseEvent) {
  if (!languagePicker.value?.contains(event.target as Node)) {
    languageMenuOpen.value = false;
  }
}

function closeLanguageMenuOnEscape() {
  if (!languageMenuOpen.value) return;
  languageMenuOpen.value = false;
  languageButton.value?.focus();
}

onMounted(() => document.addEventListener("click", closeLanguageMenuOutside));
onBeforeUnmount(() => document.removeEventListener("click", closeLanguageMenuOutside));

const goToLogin = () => {
  router.push({ name: "login" });
};
</script>

<template>
  <div class="landing">
    <header class="nav">
      <div class="nav-inner">
        <div class="nav-brand">
          <BrandMark class="nav-logo" />
          <span class="nav-title sr-only md:not-sr-only">{{ t("common.brand") }}</span>
        </div>

        <div class="nav-actions">
          <nav class="nav-links" :aria-label="t('landing.nav.label')">
            <a class="nav-link hidden md:block" href="#funcionalidades">{{ t("landing.nav.features") }}</a>
            <a class="nav-link hidden md:block" href="#como-ajuda">{{ t("landing.nav.inPractice") }}</a>
            <a class="nav-link" href="#sobre">{{ t("landing.nav.about") }}</a>
            <RouterLink v-if="GUIDE_PUBLISHED" class="nav-link hidden md:block" :to="{ name: 'documentation' }">{{ t("landing.nav.docs") }}</RouterLink>
            <a v-if="repositoryUrl" class="nav-link hidden md:block" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.nav.github") }}</a>
          </nav>

          <div ref="languagePicker" class="language" @keydown.escape="closeLanguageMenuOnEscape">
            <button
              ref="languageButton"
              type="button"
              class="language-button"
              :aria-label="t('landing.nav.languageCurrent', { language: localeLabel(locale as Locale) })"
              :title="t('landing.nav.language')"
              :aria-expanded="languageMenuOpen"
              aria-controls="landing-language-menu"
              @click="languageMenuOpen = !languageMenuOpen"
            >
              <img class="language-flag" :src="LOCALE_FLAGS[locale as Locale]" alt="" width="20" height="14" />
              <span class="material-symbols-outlined language-chevron" aria-hidden="true">expand_more</span>
            </button>
            <ul v-show="languageMenuOpen" id="landing-language-menu" class="language-menu">
              <li v-for="option in locales" :key="option.code">
                <button
                  type="button"
                  class="language-option"
                  :lang="option.code"
                  :aria-label="option.label"
                  :title="option.label"
                  :aria-current="option.code === locale ? 'true' : undefined"
                  :data-test="`landing-locale-${option.code}`"
                  @click="chooseLanguage(option.code)"
                >
                  <img class="language-flag" :src="LOCALE_FLAGS[option.code]" alt="" width="20" height="14" />
                </button>
              </li>
            </ul>
          </div>

          <button type="button" class="nav-cta" @click="goToLogin">
            <span>{{ t("landing.nav.cta") }}</span>
            <span class="material-symbols-outlined" aria-hidden="true">login</span>
          </button>
        </div>
      </div>
    </header>

    <main>
      <section class="hero container">
        <div class="hero-text">
          <h1 class="hero-title">
            {{ t("landing.hero.title") }}
            <span class="hero-highlight">{{ t("landing.hero.highlight") }}</span>
          </h1>
          <p class="hero-subtitle">{{ t("landing.hero.subtitle") }}</p>
          <div class="hero-actions">
            <button type="button" class="btn-primary" @click="goToLogin">
              <span>{{ t("landing.hero.portalBtn") }}</span>
              <span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
            </button>
            <a class="btn-link" href="#como-ajuda">{{ t("landing.hero.howItWorks") }}</a>
            <a v-if="repositoryUrl" class="btn-link" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.hero.githubBtn") }}</a>
          </div>
        </div>
      </section>

      <section id="como-ajuda" class="comparison container">
        <h2 class="section-title">{{ t("landing.comparison.title") }}</h2>
        <div class="card-grid">
          <article
            v-for="phase in comparisonPhases"
            :key="phase.key"
            class="landing-card"
            :class="`landing-card--${phase.tone}`"
          >
            <div class="card-body">
              <h3 class="card-title">{{ t(`landing.comparison.${phase.key}`) }}</h3>
              <ul class="comparison-list">
                <li v-for="item in phase.items" :key="item">{{ t(`landing.comparison.${item}`) }}</li>
              </ul>
            </div>
          </article>
        </div>
      </section>

      <section id="funcionalidades" class="features container">
        <div class="features-header">
          <h2 class="section-title">{{ t("landing.features.title") }}</h2>
          <p class="features-subtitle">{{ t("landing.features.subtitle") }}</p>
        </div>

        <div class="card-grid">
          <article v-for="feature in features" :key="feature.key" class="landing-card" :class="`landing-card--${feature.tone}`">
            <div class="card-body">
              <div class="feature-icon">
                <span class="material-symbols-outlined" aria-hidden="true">{{ feature.icon }}</span>
              </div>
              <h3 class="card-title">{{ t(`landing.features.${feature.key}.title`) }}</h3>
              <p class="card-text">{{ t(`landing.features.${feature.key}.text`) }}</p>
            </div>
          </article>
        </div>
      </section>

      <section id="sobre" class="about container" aria-labelledby="about-title">
        <h2 id="about-title" class="section-title">{{ t("landing.about.title") }}</h2>
        <p>{{ t("landing.about.timeTogether") }}</p>
        <p>{{ t("landing.about.familyTrust") }}</p>
      </section>

      <section v-if="issuesUrl" id="comunidade" class="community container">
        <h2 class="section-title">{{ t("landing.community.title") }}</h2>
        <p class="features-subtitle">{{ t("landing.community.subtitle") }}</p>
        <a class="btn-link community-link" :href="issuesUrl" target="_blank" rel="noopener">
          {{ t("landing.community.issues") }}
        </a>
      </section>
    </main>

    <footer class="footer">
      <div class="footer-inner">
        <span class="footer-title">{{ t("common.brand") }}</span>
        <div class="footer-links">
          <RouterLink v-if="GUIDE_PUBLISHED" class="footer-link" :to="{ name: 'documentation' }">{{ t("landing.footer.docs") }}</RouterLink>
          <a v-if="issuesUrl" class="footer-link" href="#comunidade">{{ t("landing.community.title") }}</a>
          <a v-if="repositoryUrl" class="footer-link" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.footer.github") }}</a>
          <SourceCodeLink class="footer-link" />
          <!-- Vira link com a rota da TASK-754b (Privacidade). -->
          <span>{{ t("landing.footer.privacy") }}</span>
          <RouterLink class="footer-link" :to="{ name: 'terms' }">{{ t("landing.footer.terms") }}</RouterLink>
        </div>
        <div class="footer-copy">{{ t("landing.footer.copyright", { year: new Date().getFullYear() }) }}</div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  --landing-header-height: 72px;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  font-family: var(--font-sans);
  color: var(--color-on-surface);
  background: var(--color-surface);
  -webkit-font-smoothing: antialiased;
}

.landing main {
  flex-grow: 1;
}

.landing a {
  text-decoration: none;
  color: inherit;
}

.container,
.nav-inner,
.footer-inner {
  max-width: 72rem;
  margin: 0 auto;
  padding-inline: 1rem;
}

/* Header */
.nav {
  position: sticky;
  top: 0;
  z-index: 40;
  background: color-mix(in srgb, var(--color-surface) 90%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-surface-container-high);
}

.nav-inner {
  height: var(--landing-header-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
}

.nav-logo {
  flex-shrink: 0;
  width: 2.25rem;
  height: 2.25rem;
  color: var(--color-primary);
}

.nav-title {
  white-space: nowrap;
  font-size: 1.125rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--color-primary);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-on-surface-variant);
}

.nav-link {
  padding-block: 0.25rem;
  white-space: nowrap;
  transition: color 0.2s;
}

.nav-link:hover {
  color: var(--color-primary);
}

.nav-cta,
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  border: none;
  border-radius: var(--radius-field);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
  transition: background-color 0.2s, box-shadow 0.2s;
}

.nav-cta:hover,
.btn-primary:hover {
  background: var(--color-on-primary-fixed-variant);
  box-shadow: var(--shadow-soft);
}

.nav-cta {
  white-space: nowrap;
  padding: 0.5rem 0.875rem;
  font-size: 0.75rem;
}

.nav-cta .material-symbols-outlined {
  font-size: 18px;
  line-height: 1;
}

/* Language picker */
.language {
  position: relative;
}

.language-button {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.625rem;
  background: var(--color-surface-container-lowest);
  border: 1px solid var(--color-surface-container-high);
  border-radius: var(--radius-sm);
  font-size: 0.75rem;
  color: var(--color-on-surface);
  cursor: pointer;
  transition: border-color 0.2s;
}

.language-button:hover {
  border-color: var(--color-outline-variant);
}

.language-flag {
  display: block;
  width: 1.25rem;
  height: 0.875rem;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.08);
  object-fit: cover;
}


.language-chevron {
  font-size: 1rem;
  line-height: 1;
  color: var(--color-outline);
}

.language-menu {
  position: absolute;
  right: 0;
  z-index: 50;
  margin: 0.375rem 0 0;
  padding: 0.25rem 0;
  list-style: none;
  background: var(--color-surface-container-lowest);
  border: 1px solid var(--color-surface-container-high);
  border-radius: var(--radius-field);
  box-shadow: var(--shadow-soft-lg);
}

.language-option {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0.5rem 0.875rem;
  border: none;
  background: none;
  cursor: pointer;
  transition: background-color 0.2s;
}

.language-option:hover,
.language-option[aria-current="true"] {
  background: var(--color-surface-container-low);
}

.language-button:focus-visible,
.language-option:focus-visible,
.nav-cta:focus-visible,
.btn-primary:focus-visible,
.btn-link:focus-visible,
.nav-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Hero */
.hero {
  padding-top: 3rem;
  padding-bottom: 3.5rem;
}

.hero-text {
  max-width: 48rem;
}

.hero-title {
  margin: 0;
  font-size: 1.875rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.025em;
  color: var(--color-on-background);
}

.hero-highlight {
  color: var(--color-primary);
}

.hero-subtitle {
  max-width: 42rem;
  margin: 1rem 0 0;
  font-size: 1rem;
  line-height: 1.625;
  color: var(--color-on-surface-variant);
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
  margin-top: 1.75rem;
}

.btn-primary {
  padding: 0.75rem 1.5rem;
  gap: 0.5rem;
  font-size: 0.875rem;
}

.btn-primary .material-symbols-outlined {
  font-size: 18px;
  line-height: 1;
}

.btn-link {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-on-surface-variant);
  transition: color 0.2s;
}

.landing .btn-link:hover {
  color: var(--color-primary);
}

/* Sections */
.comparison,
.features,
.about,
.community {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
}

.section-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--color-on-background);
}

.comparison .section-title {
  margin-bottom: 1.75rem;
}

.features-header {
  max-width: 42rem;
  margin: 0 auto 2.5rem;
  text-align: center;
}

.features-subtitle,
.about p {
  margin: 0.625rem 0 0;
  font-size: 0.875rem;
  color: var(--color-on-surface-variant);
}

.card-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

.landing-card {
  --card-tone: var(--color-primary);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--color-surface-container-lowest);
  border: 1px solid var(--color-surface-container-high);
  border-top: 6px solid var(--card-tone);
  border-radius: var(--radius-card);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
}

.landing-card--neutral {
  --card-tone: var(--color-surface-dim);
}

.landing-card--secondary {
  --card-tone: var(--color-secondary);
}

.landing-card--tertiary {
  --card-tone: var(--color-tertiary);
}

.card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  padding: 1.5rem;
}

.card-title {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-on-background);
}

.comparison .card-title {
  margin-bottom: 1.25rem;
}

.card-text {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.625;
  color: var(--color-on-surface-variant);
}

.comparison-list {
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
  line-height: 1.625;
  color: var(--color-on-surface-variant);
}

.comparison-list li {
  display: flex;
  align-items: flex-start;
}

.comparison-list li::before {
  content: "•";
  margin-right: 0.625rem;
  font-size: 1.25rem;
  line-height: 1.1;
  color: var(--color-outline);
}

.landing-card--primary .comparison-list li::before {
  color: var(--color-primary);
}

.feature-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  margin-bottom: 1.25rem;
  border-radius: var(--radius-field);
  background: color-mix(in srgb, var(--card-tone) 8%, transparent);
  color: var(--card-tone);
}

.feature-icon .material-symbols-outlined {
  font-size: 1.5rem;
}

.about {
  max-width: 42rem;
  scroll-margin-top: var(--landing-header-height);
}

.about,
.community {
  text-align: center;
}

.community-link {
  display: inline-block;
  margin-top: 1rem;
  color: var(--color-primary);
}

/* Footer */
.footer {
  padding: 1.75rem 0;
  background: var(--color-surface-container);
  border-top: 1px solid var(--color-surface-container-high);
  font-size: 0.75rem;
  color: var(--color-on-surface-variant);
}

.footer-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.footer-title {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--color-primary);
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5rem;
}

.footer-link {
  transition: color 0.2s;
}

.landing .footer-link:hover {
  color: var(--color-on-background);
}

.footer-copy {
  color: var(--color-outline);
}

/* Mantém o cabeçalho compacto nos celulares mais estreitos. */
@media (max-width: 399px) {
  .nav-cta .material-symbols-outlined,
  .language-chevron {
    display: none;
  }
}

@media (min-width: 640px) {
  .container,
  .nav-inner,
  .footer-inner {
    padding-inline: 1.5rem;
  }

  .nav-title {
    font-size: 1.25rem;
  }

  .nav-actions {
    gap: 1.5rem;
  }

  .nav-cta {
    padding: 0.5rem 1.25rem;
    font-size: 0.875rem;
  }

  .language-button,
  .language-option {
    font-size: 0.875rem;
  }

  .language-button {
    padding: 0.375rem 0.75rem;
  }

  .hero {
    padding-top: 4rem;
    padding-bottom: 4rem;
  }

  .hero-title {
    font-size: 2.25rem;
  }

  .hero-subtitle {
    font-size: 1.125rem;
  }

  .btn-primary,
  .btn-link {
    font-size: 1rem;
  }

  .comparison,
  .about,
  .community {
    padding-top: 3rem;
    padding-bottom: 3rem;
  }

  .features {
    padding-top: 2.5rem;
    padding-bottom: 3.5rem;
  }

  .section-title {
    font-size: 1.875rem;
  }

  .features-subtitle,
  .about p,
  .comparison-list {
    font-size: 1rem;
  }

  .card-body {
    padding: 2rem;
  }

  .footer {
    font-size: 0.875rem;
  }

  .footer-inner {
    flex-direction: row;
  }
}

@media (min-width: 768px) {
  .card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .container,
  .nav-inner,
  .footer-inner {
    padding-inline: 2.5rem;
  }

  .nav-links {
    gap: 1.5rem;
  }

  .hero-title {
    font-size: 2.625rem;
  }
}
</style>
