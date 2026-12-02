<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useLocale, type Locale } from "@/i18n";
import BrandMark from "@/components/BrandMark.vue";

const router = useRouter();
const { t, locale, locales, setLocale } = useLocale();

// URL do repositório vinda do ambiente (TASK-751). Sem ela, os links do
// GitHub não aparecem, em vez de apontar para um endereço inválido.
const repositoryUrl = import.meta.env.VITE_REPOSITORY_URL?.trim() ?? "";

const issuesUrl = repositoryUrl ? repositoryUrl.replace(/\/+$/, "") + "/issues" : "";

function changeLanguage(event: Event) {
  setLocale((event.target as HTMLSelectElement).value as Locale);
}

const comparisonPhases = [
  { key: "before", items: ["recordsBefore", "dosesBefore", "mealsBefore"] },
  { key: "after", items: ["recordsAfter", "dosesAfter", "mealsAfter"] },
] as const;

const features = [
  { key: "clinical", icon: "clinical_notes", tone: "feature-card--primary" },
  { key: "medication", icon: "medication", tone: "feature-card--secondary" },
  { key: "nutrition", icon: "restaurant", tone: "feature-card--tertiary" },
  { key: "organization", icon: "calendar_month", tone: "feature-card--primary" },
] as const;

const mobileMenuOpen = ref(false);

const goToLogin = () => {
  router.push({ name: "login" });
};

const toggleMobileMenu = () => {
  mobileMenuOpen.value = !mobileMenuOpen.value;
};
</script>

<template>
  <div class="landing">
    <!-- Nav -->
    <header>
      <nav class="nav">
        <div class="nav-inner">
          <div class="nav-brand">
            <BrandMark class="nav-logo" />
            <span class="nav-title">{{ t("landing.nav.brand") }}</span>
          </div>

          <div class="nav-links">
            <a class="nav-link" href="#funcionalidades">{{ t("landing.nav.features") }}</a>
            <a class="nav-link" href="#sobre">{{ t("landing.nav.about") }}</a>
            <a v-if="repositoryUrl" class="nav-link" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.nav.github") }}</a>
            <select class="landing-language" :aria-label="t('landing.nav.language')" :value="locale" @change="changeLanguage">
              <option v-for="language in locales" :key="language.code" :value="language.code">{{ language.label }}</option>
            </select>
            <button class="nav-cta" @click="goToLogin">{{ t("landing.nav.cta") }}</button>
          </div>

          <button class="nav-toggle" :aria-expanded="mobileMenuOpen" aria-controls="landing-mobile-menu" :aria-label="t('landing.nav.mobileMenu')" @click="toggleMobileMenu">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        <div v-if="mobileMenuOpen" id="landing-mobile-menu" class="mobile-menu">
          <a class="mobile-link" href="#funcionalidades" @click="mobileMenuOpen = false">{{ t("landing.nav.features") }}</a>
          <a class="mobile-link" href="#sobre" @click="mobileMenuOpen = false">{{ t("landing.nav.about") }}</a>
          <a v-if="repositoryUrl" class="mobile-link" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.nav.github") }}</a>
          <select class="landing-language" :aria-label="t('landing.nav.language')" :value="locale" @change="changeLanguage">
            <option v-for="language in locales" :key="language.code" :value="language.code">{{ language.label }}</option>
          </select>
          <button class="mobile-cta" @click="goToLogin">{{ t("landing.nav.cta") }}</button>
        </div>
      </nav>
    </header>

    <main>

      <!-- Hero -->
      <section class="hero">
        <div class="hero-inner">
          <div class="hero-text">
            <h1 class="hero-title">
              {{ t("landing.hero.title") }}
              <span class="hero-highlight">{{ t("landing.hero.highlight") }}</span>
            </h1>
            <p class="hero-subtitle">
              {{ t("landing.hero.subtitle") }}
            </p>
            <div class="hero-actions">
              <button class="btn-primary" @click="goToLogin">{{ t("landing.hero.portalBtn") }}</button>
              <a v-if="repositoryUrl" class="btn-outline" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.hero.githubBtn") }}</a>
            </div>
          </div>

        </div>
      </section>

      <section id="sobre" class="features comparison">
        <div class="features-inner">
          <h2 class="features-title">{{ t("landing.comparison.title") }}</h2>
          <div class="comparison-grid">
            <article v-for="phase in comparisonPhases" :key="phase.key" class="feature-card">
              <h3 class="feature-card-title">{{ t(`landing.comparison.${phase.key}`) }}</h3>
              <ul class="comparison-list">
                <li v-for="item in phase.items" :key="item">{{ t(`landing.comparison.${item}`) }}</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <!-- Benefícios -->
      <section class="features benefits" id="funcionalidades">
        <div class="features-inner">
          <div class="features-header">
            <h2 class="features-title">{{ t("landing.features.title") }}</h2>
            <p class="features-subtitle">
              {{ t("landing.features.subtitle") }}
            </p>
          </div>

          <div class="features-grid">
            <article v-for="feature in features" :key="feature.key" class="feature-card" :class="feature.tone">
              <div class="feature-icon">
                <span class="material-symbols-outlined" aria-hidden="true">{{ feature.icon }}</span>
              </div>
              <h3 class="feature-card-title">{{ t(`landing.features.${feature.key}.title`) }}</h3>
              <p class="feature-card-text">{{ t(`landing.features.${feature.key}.text`) }}</p>
            </article>
          </div>
        </div>
      </section>

      <section v-if="issuesUrl" id="comunidade" class="features community">
        <div class="features-inner">
          <h2 class="features-title">{{ t("landing.community.title") }}</h2>
          <p class="features-subtitle">{{ t("landing.community.subtitle") }}</p>
          <a class="btn-outline community-link" :href="issuesUrl" target="_blank" rel="noopener">
            {{ t("landing.community.issues") }}
          </a>
        </div>
      </section>

    </main>

    <!-- Footer -->
    <footer class="footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <span class="footer-title">{{ t("landing.footer.brand") }}</span>
        </div>
        <div class="footer-links">
          <a v-if="issuesUrl" class="footer-link" href="#comunidade">{{ t("landing.community.title") }}</a>
          <a v-if="repositoryUrl" class="footer-link" :href="repositoryUrl" target="_blank" rel="noopener">{{ t("landing.footer.github") }}</a>
          <span>{{ t("landing.footer.privacy") }}</span>
          <span>{{ t("landing.footer.terms") }}</span>
        </div>
        <div class="footer-copy">{{ t("landing.footer.copyright", { year: new Date().getFullYear() }) }}</div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  font-family: var(--font-sans);
  color: var(--color-on-surface);
  background: var(--color-surface);
  min-height: 100vh;
}

.landing a {
  text-decoration: none;
  color: inherit;
}

/* Nav */
.nav {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--color-surface);
  box-shadow: var(--shadow-soft);
}

.nav-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 80rem;
  margin: 0 auto;
  padding: 1rem 2.5rem;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-logo {
  width: 2rem;
  height: 2rem;
  color: var(--color-primary);
}

.nav-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-primary);
}

.nav-links {
  display: none;
  align-items: center;
  gap: 2rem;
}

.nav-link {
  color: var(--color-on-surface-variant);
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius);
  font-size: 0.95rem;
  transition: color 0.2s;
}

.nav-link:hover {
  color: var(--color-primary);
}

.nav-cta {
  background: var(--color-primary);
  color: var(--color-on-primary);
  padding: 0.5rem 1.5rem;
  border: none;
  border-radius: var(--radius);
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
}

.nav-cta:hover {
  background: var(--color-primary-container);
  color: var(--color-on-primary-container);
}

.nav-toggle {
  display: block;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.25rem;
}

.nav-toggle svg {
  width: 1.75rem;
  height: 1.75rem;
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linecap: round;
}

.mobile-menu {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0 2.5rem 1rem;
}

.mobile-link {
  color: var(--color-on-surface-variant);
  padding: 0.5rem 0;
}

.mobile-cta {
  margin-top: 0.5rem;
  background: var(--color-primary);
  color: var(--color-on-primary);
  padding: 0.5rem 1.5rem;
  border: none;
  border-radius: var(--radius);
  font-weight: 600;
  cursor: pointer;
}

/* Hero */
.hero {
  position: relative;
  overflow: hidden;
  background: var(--color-surface-container-lowest);
  padding: 5rem 0;
}

.hero-inner {
  position: relative;
  z-index: 10;
  max-width: 80rem;
  margin: 0 auto;
  padding: 0 2.5rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 3rem;
  align-items: center;
}

.hero-title {
  font-size: 2.25rem;
  line-height: 1.15;
  font-weight: 800;
  color: var(--color-on-surface);
  margin: 0 0 1.5rem;
}

.hero-highlight {
  color: var(--color-primary);
}

.hero-subtitle {
  font-size: 1.125rem;
  color: var(--color-on-surface-variant);
  max-width: 32rem;
  margin: 0 0 2rem;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

.btn-primary,
.btn-outline {
  padding: 0.75rem 2rem;
  border-radius: var(--radius);
  font-weight: 600;
  cursor: pointer;
  border: 2px solid transparent;
  transition: background-color 0.2s, color 0.2s;
  font-size: 0.95rem;
}

.btn-primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn-primary:hover {
  background: var(--color-primary-container);
  color: var(--color-on-primary-container);
}

.btn-outline {
  background: transparent;
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.btn-outline:hover {
  background: var(--color-surface-container-low);
}

/* Features */
.features {
  background: var(--color-surface);
  padding: 6rem 0;
}

.features-inner {
  max-width: 80rem;
  margin: 0 auto;
  padding: 0 2.5rem;
}

.features-header {
  text-align: center;
  margin-bottom: 4rem;
}

.features-title {
  font-size: 2rem;
  color: var(--color-on-surface);
  margin: 0 0 1rem;
}

.features-subtitle {
  font-size: 1.125rem;
  color: var(--color-on-surface-variant);
  max-width: 42rem;
  margin: 0 auto;
}

.landing-language {
  color: var(--color-on-surface);
  background: var(--color-surface);
  border: 1px solid var(--color-outline);
  border-radius: 0.5rem;
  padding: 0.5rem;
}

.benefits {
  background: var(--color-surface);
}

.community {
  border-top: 1px solid var(--color-outline-variant);
}

.community-link {
  margin-top: 1rem;
}

.comparison-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}

.comparison-list {
  display: grid;
  gap: 0.75rem;
  padding-inline-start: 1.25rem;
  list-style: disc;
}

.features-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
}

.feature-card {
  background: var(--color-surface-container-lowest);
  padding: 2rem;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-soft);
  border-top: 8px solid var(--color-primary);
  transition: box-shadow 0.2s;
}

.feature-card--secondary {
  border-top-color: var(--color-secondary);
}

.feature-card--tertiary {
  border-top-color: var(--color-tertiary);
}

.feature-card:hover {
  box-shadow: var(--shadow-soft-lg);
}

.feature-icon {
  width: 3rem;
  height: 3rem;
  border-radius: 9999px;
  background: color-mix(in srgb, var(--color-primary) 10%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.5rem;
}

.feature-icon svg {
  width: 1.5rem;
  height: 1.5rem;
  fill: var(--color-primary);
}

.feature-card--secondary .feature-icon {
  background: color-mix(in srgb, var(--color-secondary) 10%, transparent);
}

.feature-card--secondary .feature-icon svg {
  fill: var(--color-secondary);
}

.feature-card--tertiary .feature-icon {
  background: color-mix(in srgb, var(--color-tertiary) 10%, transparent);
}

.feature-card--tertiary .feature-icon svg {
  fill: var(--color-tertiary);
}

.feature-card-title {
  font-size: 1.25rem;
  color: var(--color-on-surface);
  margin: 0 0 0.75rem;
}

.feature-card-text {
  font-size: 1rem;
  color: var(--color-on-surface-variant);
  margin: 0;
}






/* Footer */
.footer {
  background: var(--color-surface-container-highest);
}

.footer-inner {
  max-width: 80rem;
  margin: 0 auto;
  padding: 3rem 2.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  align-items: center;
}

.footer-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-primary);
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5rem;
}

.footer-link {
  font-size: 0.875rem;
  color: var(--color-on-surface-variant);
  transition: color 0.2s;
}

.footer-link:hover {
  color: var(--color-primary);
}

.footer-copy {
  font-size: 0.875rem;
  color: var(--color-on-surface-variant);
  text-align: center;
}

@media (min-width: 768px) {
  .nav-links {
    display: flex;
  }

  .nav-toggle {
    display: none;
  }

  .features-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .footer-inner {
    flex-direction: row;
    justify-content: space-between;
  }
}
</style>
