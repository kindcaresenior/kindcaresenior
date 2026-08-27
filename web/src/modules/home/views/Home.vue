<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/shared/stores/auth";
import { useResidentsStore } from "@/modules/residentes/store";

const router = useRouter();
const authStore = useAuthStore();
const residentsStore = useResidentsStore();

// Saudação: usa apenas o primeiro nome do usuário autenticado.
const firstName = computed(
  () => authStore.user?.name?.trim().split(/\s+/)[0] ?? "usuário",
);

// Data atual por extenso em pt-BR, com a primeira letra do dia da semana
// capitalizada.
const todayLabel = (() => {
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
})();

// Contagem real de residentes ativos (carregada da API).
onMounted(() => {
  residentsStore.fetchActiveCount();
});

const activeCount = computed(() => residentsStore.activeCount);
const activeLoading = computed(() => residentsStore.activeCountLoading);
const activeError = computed(() => residentsStore.activeCountError);

// ---------------------------------------------------------------------------
// Dados de exemplo (mock) — substituir quando os módulos correspondentes
// existirem. Mantidos isolados em constantes nomeadas para fácil localização.
// ---------------------------------------------------------------------------

// TODO: substituir por dado real quando o módulo de pendências/atenção existir.
const MOCK_ATTENTION_TODAY = 5;

// TODO: substituir por dado real quando o módulo de medicamentos (TASK-201) existir.
const MOCK_MEDICATION_ALERTS = 3;

// TODO: substituir por dado real quando existir um endpoint de feed de
// atividade/auditoria. Conteúdo espelha o design de referência.
const MOCK_ACTIVITIES = [
  {
    id: 1,
    title: "Evolução registrada para Maria Silva",
    description:
      "Pressão arterial aferida (120/80 mmHg). Residente reporta sentir-se bem após o almoço.",
    time: "14:32",
    dot: "bg-primary-container",
  },
  {
    id: 2,
    title: "Novo residente cadastrado: João Pereira",
    description:
      "Perfil inicial criado. Aguardando avaliação médica para plano de cuidados.",
    time: "11:15",
    dot: "bg-tertiary-container",
  },
  {
    id: 3,
    title: "Escala de plantão atualizada por Coordenação",
    description:
      "Alterações na cobertura do fim de semana. Favor verificar a aba de Escalas.",
    time: "09:00",
    dot: "bg-surface-variant",
  },
];

function goToNewResident() {
  router.push({ name: "resident-new" });
}

function goToMedications() {
  // TODO: rota 'medications' será registrada pela tarefa de medicamentos.
  // Enquanto não existir, o clique simplesmente não navega.
  if (router.hasRoute("medications")) {
    router.push({ name: "medications" });
  }
}

// TODO: "Ver todo o histórico" depende de um endpoint de feed de atividade.
function viewAllHistory() {}
</script>

<template>
  <section class="dashboard-view min-h-screen flex flex-col">
    <div class="px-4 py-6 md:px-10 md:py-8 max-w-7xl mx-auto w-full flex-1">
      <!-- Cabeçalho da página -->
      <header class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 class="headline-lg text-on-surface m-0">Olá, {{ firstName }}</h1>
          <p class="body-lg text-on-surface-variant mt-2 flex items-center gap-2">
            <span class="material-symbols-outlined text-primary">calendar_today</span>
            {{ todayLabel }}
          </p>
        </div>
        <button
          class="btn-primary self-start md:self-auto"
          data-test="new-record-btn"
          @click="goToNewResident"
        >
          <span class="material-symbols-outlined">add</span>
          Novo Registro
        </button>
      </header>

      <!-- Cards de resumo -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <!-- Card 1: Residentes Ativos (dado real) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-primary relative overflow-hidden group"
          data-test="active-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-primary-container/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div class="p-3 bg-primary-container/20 rounded-lg text-primary">
                <span class="material-symbols-outlined fill-icon text-3xl">groups</span>
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="active-count">
              <span v-if="activeLoading">—</span>
              <span
                v-else-if="activeError"
                class="inline-flex items-center gap-1"
                :title="activeError"
              >
                <span class="material-symbols-outlined text-[18px]">error_outline</span>
                —
              </span>
              <span v-else>{{ activeCount }}</span>
            </h2>
            <p class="body-md text-on-surface-variant font-medium">Residentes Ativos</p>
          </div>
        </div>

        <!-- Card 2: Atenção Hoje (placeholder) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-tertiary-container relative overflow-hidden group"
          data-test="attention-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-tertiary-container/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div
                class="p-3 bg-tertiary-container/20 rounded-lg text-tertiary-container"
              >
                <span class="material-symbols-outlined fill-icon text-3xl"
                  >notifications_active</span
                >
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="attention-count">
              {{ MOCK_ATTENTION_TODAY }}
            </h2>
            <p class="body-md text-on-surface-variant font-medium">Atenção Hoje</p>
            <p class="body-sm text-outline mt-1">(Aniversários e Pendências)</p>
          </div>
        </div>

        <!-- Card 3: Alertas de Medicamento (placeholder) -->
        <div
          class="bg-surface-container-lowest rounded-md shadow-sm border-t-8 border-secondary relative overflow-hidden group"
          data-test="medication-card"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-secondary/10 rounded-full group-hover:scale-110 transition-transform"
          ></div>
          <div class="p-6 relative z-10">
            <div class="flex justify-between items-start mb-4">
              <div class="p-3 bg-secondary/20 rounded-lg text-secondary">
                <span class="material-symbols-outlined fill-icon text-3xl"
                  >medical_services</span
                >
              </div>
            </div>
            <h2 class="display-lg text-on-surface mb-1" data-test="medication-count">
              {{ MOCK_MEDICATION_ALERTS }}
            </h2>
            <p class="body-md text-on-surface-variant font-medium">
              Alertas de Medicamento
            </p>
            <button
              class="mt-3 inline-flex items-center gap-1 text-secondary font-label-md hover:underline bg-transparent border-0 cursor-pointer p-0"
              data-test="medication-link"
              @click="goToMedications"
            >
              Ver Alertas
              <span class="material-symbols-outlined text-sm align-middle"
                >arrow_forward</span
              >
            </button>
          </div>
        </div>
      </div>

      <!-- Atividade Recente (placeholder) -->
      <section
        class="bg-surface-container-lowest rounded-md shadow-sm p-6 md:p-8"
        data-test="activity-card"
      >
        <h3 class="headline-md text-on-surface mb-6 flex items-center gap-2">
          <span class="material-symbols-outlined text-primary">history</span>
          Atividade Recente
        </h3>
        <ul class="relative border-l-2 border-surface-variant ml-4 space-y-6 pb-2">
          <li
            v-for="item in MOCK_ACTIVITIES"
            :key="item.id"
            class="activity-item relative pl-8"
          >
            <span
              class="absolute -left-[11px] top-1 w-5 h-5 rounded-full border-4 border-surface-container-lowest"
              :class="item.dot"
            ></span>
            <div
              class="flex-1 bg-surface border border-outline-variant/30 rounded-md p-3 md:p-4"
            >
              <div class="flex justify-between items-start mb-1 gap-2">
                <p class="body-md text-on-surface font-semibold">{{ item.title }}</p>
                <span
                  class="body-sm text-outline flex items-center gap-1 whitespace-nowrap"
                >
                  <span class="material-symbols-outlined text-[16px]">schedule</span>
                  {{ item.time }}
                </span>
              </div>
              <p class="body-sm text-on-surface-variant">{{ item.description }}</p>
            </div>
          </li>
        </ul>
        <button
          class="w-full mt-4 py-3 text-primary font-label-md border border-primary/20 rounded-lg hover:bg-primary/5 transition-colors"
          data-test="history-btn"
          @click="viewAllHistory"
        >
          Ver todo o histórico
        </button>
      </section>
    </div>

    <!-- Rodapé -->
    <footer
      class="mt-auto flex flex-col md:flex-row justify-between items-center w-full py-4 px-4 md:px-10 gap-2 bg-surface-container-low border-t border-outline-variant/30"
    >
      <span class="body-md text-on-surface-variant"
        >© 2024 KindCareSenior. Todos os direitos reservados.</span
      >
      <div class="flex gap-4">
        <a
          class="text-label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Privacidade</a
        >
        <a
          class="text-label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Termos de Serviço</a
        >
        <a
          class="text-label-md text-on-surface-variant hover:text-primary hover:underline transition-colors"
          href="#"
          >Suporte</a
        >
      </div>
    </footer>
  </section>
</template>
