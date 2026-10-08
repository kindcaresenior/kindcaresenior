/**
 * Catálogo de texto do módulo de Nutrição / SeniorNutri (TASK-306).
 *
 * Padrão (referência: TASK-603/604): os DOIS idiomas vivem neste arquivo e
 * `en` é tipado como `typeof ptBR`, então a paridade é exigida pelo
 * compilador, não por disciplina. O catálogo raiz só faz o spread
 * (`i18n/catalogs/pt-BR/index.ts` e `i18n/catalogs/en/index.ts`).
 *
 * PLURAL: o vue-i18n só pluraliza pelo parâmetro `count` — use `{count}`
 * na mensagem (mesma regra do módulo de Medicações).
 *
 * `incident_type` da API é string livre (max:50) vinda do backend: NÃO tem
 * chave de catálogo — exibe o valor cru.
 */
export const ptBR = {
  // Envelope `nutrition`: o catálogo raiz espalha este arquivo inteiro, então
  // o namespace precisa ser a CHAVE de topo — sem ela as chaves vazariam para
  // a raiz (`dashboard.title` em vez de `nutrition.dashboard.title`).
  nutrition: {
    dashboard: {
      title: "Nutrição",
      subtitle: "Visão geral do SeniorNutri — indicadores, alertas e ações rápidas",
      loadError: "Não foi possível carregar o painel de nutrição.",
      retry: "Tentar novamente",
      loading: "Carregando painel de nutrição…",

      kpis: {
        sectionTitle: "Indicadores do dia",
        activeResidents: "Residentes ativos",
        activePrescriptions: "Com prescrição ativa",
        mealsServed: "Refeições servidas hoje",
        averageAcceptance: "Taxa de aceitação média",
      },

      alerts: {
        sectionTitle: "Alertas em tempo real",
        lowIntake: {
          title: "Baixa ingestão",
          hint: "Recusas ou ingestão mínima nas últimas 24h",
          empty: "Nenhuma recusa recorrente nas últimas 24h.",
          records: "{count} refeições qualificadas nas últimas 24h",
        },
        hydration: {
          title: "Risco de desidratação",
          hint: "Abaixo de 60% da meta do dia, avaliado após as 15:00",
          empty: "Nenhum residente abaixo da meta hoje.",
          percentage: "{percentage}% da meta diária",
        },
        incidents: {
          title: "Intercorrências do dia",
          hint: "Linha do tempo de hoje",
          empty: "Nenhuma intercorrência registrada hoje.",
        },
        room: "Quarto {room}",
        unknownResident: "Residente não identificado",
      },

      quickActions: {
        sectionTitle: "Ações rápidas",
        newPrescription: "Nova Prescrição",
        newPrescriptionHint: "Visão clínica",
        kitchenMap: "Mapa de Copa & Cozinha",
        kitchenMapHint: "Produção da cozinha",
        registerIntake: "Registrar Ingestão",
        registerIntakeHint: "Visão dos cuidadores",
        comingSoon: "Em breve",
      },
    },
  },
};

export const en: typeof ptBR = {
  nutrition: {
    dashboard: {
      title: "Nutrition",
      subtitle: "SeniorNutri overview — metrics, alerts and quick actions",
      loadError: "Could not load the nutrition dashboard.",
      retry: "Try again",
      loading: "Loading nutrition dashboard…",

      kpis: {
        sectionTitle: "Today's metrics",
        activeResidents: "Active residents",
        activePrescriptions: "With active prescription",
        mealsServed: "Meals served today",
        averageAcceptance: "Average food acceptance rate",
      },

      alerts: {
        sectionTitle: "Real-time alerts",
        lowIntake: {
          title: "Low intake",
          hint: "Refusals or minimal intake in the last 24h",
          empty: "No recurrent refusals in the last 24h.",
          records: "{count} qualifying meals in the last 24h",
        },
        hydration: {
          title: "Dehydration risk",
          hint: "Below 60% of today's target, evaluated after 3:00 PM",
          empty: "No resident below the target today.",
          percentage: "{percentage}% of daily target",
        },
        incidents: {
          title: "Today's incidents",
          hint: "Today's timeline",
          empty: "No incidents recorded today.",
        },
        room: "Room {room}",
        unknownResident: "Unknown resident",
      },

      quickActions: {
        sectionTitle: "Quick actions",
        newPrescription: "New Prescription",
        newPrescriptionHint: "Clinical view",
        kitchenMap: "Kitchen & Service Map",
        kitchenMapHint: "Kitchen production",
        registerIntake: "Record Intake",
        registerIntakeHint: "Caregiver view",
        comingSoon: "Coming soon",
      },
    },
  },
};
