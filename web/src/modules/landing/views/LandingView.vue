<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();

// Placeholder até definir a URL definitiva do repositório no GitHub
const GITHUB_URL = "<AJUSTAR: URL do repositório no GitHub>";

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
    <nav class="nav">
      <div class="nav-inner">
        <div class="nav-brand">
          <svg class="nav-logo" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 21s-7.5-4.6-9.7-9C1 8.6 2.7 5.5 5.8 5.5c1.9 0 3.2 1 4.2 2.3C11 6.5 12.3 5.5 14.2 5.5c3.1 0 4.8 3.1 3.5 6.5C19.5 16.4 12 21 12 21z"
            />
          </svg>
          <span class="nav-title">KindCare Senior</span>
        </div>

        <div class="nav-links">
          <a class="nav-link" href="#funcionalidades">Funcionalidades</a>
          <a class="nav-link" href="#sobre">Sobre o Projeto</a>
          <a class="nav-link" :href="GITHUB_URL" target="_blank" rel="noopener">GitHub</a>
          <button class="nav-cta" @click="goToLogin">Acessar Sistema</button>
        </div>

        <button class="nav-toggle" aria-label="Abrir menu" @click="toggleMobileMenu">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      <div v-if="mobileMenuOpen" class="mobile-menu">
        <a class="mobile-link" href="#funcionalidades" @click="mobileMenuOpen = false">Funcionalidades</a>
        <a class="mobile-link" href="#sobre" @click="mobileMenuOpen = false">Sobre o Projeto</a>
        <a class="mobile-link" :href="GITHUB_URL" target="_blank" rel="noopener">GitHub</a>
        <button class="mobile-cta" @click="goToLogin">Acessar Sistema</button>
      </div>
    </nav>

    <!-- Hero -->
    <section class="hero">
      <div class="hero-inner">
        <div class="hero-text">
          <h1 class="hero-title">
            Cuidado humano potencializado por
            <span class="hero-highlight">tecnologia inteligente</span>
          </h1>
          <p class="hero-subtitle">
            Um sistema completo, gratuito e de código aberto para a gestão de casas de repouso.
            Simplifique tarefas administrativas, garanta a segurança dos residentes e foque no que
            realmente importa: o cuidado.
          </p>
          <div class="hero-actions">
            <a class="btn-primary" :href="GITHUB_URL" target="_blank" rel="noopener">Ver no GitHub</a>
            <button class="btn-outline" @click="goToLogin">Acessar Portal</button>
          </div>
        </div>

        <div class="hero-art" aria-hidden="true">
          <svg class="hero-art-icon" viewBox="0 0 24 24">
            <path
              d="M4 13h3v7H4v-7zm6-4h3v11h-3V9zm6-6h3v17h-3V3z"
            />
          </svg>
        </div>
      </div>
    </section>

    <!-- Benefícios -->
    <section class="features" id="funcionalidades">
      <div class="features-inner">
        <div class="features-header">
          <h2 class="features-title">Tudo para um cuidado excepcional</h2>
          <p class="features-subtitle">
            Ferramentas desenhadas com empatia para apoiar sua equipe em cada momento do dia.
          </p>
        </div>

        <div class="features-grid">
          <article class="feature-card feature-card--primary">
            <div class="feature-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M12 21s-7.5-4.6-9.7-9C1 8.6 2.7 5.5 5.8 5.5c1.9 0 3.2 1 4.2 2.3C11 6.5 12.3 5.5 14.2 5.5c3.1 0 4.8 3.1 3.5 6.5C19.5 16.4 12 21 12 21z"
                />
              </svg>
            </div>
            <h3 class="feature-card-title">Gestão Clínica</h3>
            <p class="feature-card-text">
              Controle preciso de medicamentos, evoluções diárias e histórico de saúde integrado e
              fácil de acessar.
            </p>
          </article>

          <article class="feature-card feature-card--secondary">
            <div class="feature-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2a7 7 0 0 0-7 7v4l-2 3v1h18v-1l-2-3V9a7 7 0 0 0-7-7zM10 19a2 2 0 0 0 4 0" />
              </svg>
            </div>
            <h3 class="feature-card-title">Segurança</h3>
            <p class="feature-card-text">
              Botão de emergência instantâneo, alertas de rotina e monitoramento em tempo real para
              tranquilidade total.
            </p>
          </article>

          <article class="feature-card feature-card--tertiary">
            <div class="feature-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z" />
              </svg>
            </div>
            <h3 class="feature-card-title">Organização</h3>
            <p class="feature-card-text">
              Escalas inteligentes para a equipe, relatórios gerenciais claros e gestão simplificada
              de tarefas diárias.
            </p>
          </article>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta" id="sobre">
      <div class="cta-inner">
        <div class="cta-card">
          <div class="cta-art" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path
                d="M12 21s-7.5-4.6-9.7-9C1 8.6 2.7 5.5 5.8 5.5c1.9 0 3.2 1 4.2 2.3C11 6.5 12.3 5.5 14.2 5.5c3.1 0 4.8 3.1 3.5 6.5C19.5 16.4 12 21 12 21z"
              />
            </svg>
          </div>
          <div class="cta-text">
            <h2 class="cta-title">Software livre, feito pela comunidade</h2>
            <p class="cta-subtitle">
              O KindCareSenior é open-source. Use, contribua com código, ou ajude a definir os
              próximos módulos junto com o time.
            </p>
          </div>
          <div class="cta-actions">
            <a class="cta-btn" :href="GITHUB_URL" target="_blank" rel="noopener">
              <span>Ver no GitHub</span>
              <svg class="cta-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h12M13 6l6 6-6 6" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <span class="footer-title">KindCare Senior</span>
        </div>
        <div class="footer-links">
          <a class="footer-link" :href="GITHUB_URL" target="_blank" rel="noopener">GitHub</a>
          <a class="footer-link" href="#">Documentação</a>
          <a class="footer-link" href="#">Privacidade</a>
          <a class="footer-link" href="#">Termos de Uso</a>
        </div>
        <div class="footer-copy">© 2026 KindCare Senior. Software livre.</div>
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
  width: 1.75rem;
  height: 1.75rem;
  fill: var(--color-primary);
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

.hero-art {
  border-top: 8px solid var(--color-primary);
  background: var(--color-surface);
  border-radius: var(--radius-md);
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-soft-lg);
}

.hero-art-icon {
  width: 120px;
  height: 120px;
  fill: var(--color-primary);
  opacity: 0.3;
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

/* CTA */
.cta {
  padding: 5rem 0;
  background: var(--color-surface);
}

.cta-inner {
  max-width: 64rem;
  margin: 0 auto;
  padding: 0 2.5rem;
}

.cta-card {
  position: relative;
  overflow: hidden;
  background: var(--color-primary-container);
  border-radius: var(--radius-lg);
  padding: 2.5rem 3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  box-shadow: var(--shadow-soft);
}

.cta-art {
  position: absolute;
  right: -5rem;
  bottom: -5rem;
  opacity: 0.2;
  pointer-events: none;
}

.cta-art svg {
  width: 200px;
  height: 200px;
  fill: var(--color-on-primary-container);
}

.cta-text {
  position: relative;
  z-index: 10;
  text-align: center;
  max-width: 36rem;
}

.cta-title {
  font-size: 1.75rem;
  color: var(--color-on-primary-container);
  margin: 0 0 1rem;
}

.cta-subtitle {
  font-size: 1.125rem;
  color: var(--color-on-primary-container);
  margin: 0;
}

.cta-actions {
  position: relative;
  z-index: 10;
  flex-shrink: 0;
}

.cta-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--color-surface-container-lowest);
  color: var(--color-primary);
  padding: 1rem 2rem;
  border-radius: var(--radius);
  font-weight: 600;
  transition: background-color 0.2s;
}

.cta-btn:hover {
  background: var(--color-surface-container-low);
}

.cta-btn-icon {
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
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

  .hero-inner {
    grid-template-columns: 1fr 1fr;
  }

  .features-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .cta-card {
    flex-direction: row;
  }

  .cta-text {
    text-align: left;
  }

  .footer-inner {
    flex-direction: row;
    justify-content: space-between;
  }
}
</style>
