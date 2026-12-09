// Catálogo do módulo Home/Dashboard (`modules/home`).
//
// REGRA (AGENTS.md / TASK-600): todo texto visível mora aqui. Os valores de
// status que a API devolve continuam em inglês — a chave é o próprio valor do
// enum, então o mapa vira `Record<status, string>` de chaves e nunca de texto.

const ptBR = {
  home: {
    dashboard: {
      greeting: "Olá, {name}",
      // Cartão "Sua área" para quem não recebe os dados do dashboard (TASK-736).
      area: {
        nutrition: {
          title: "Nutrição",
          hint: "Acompanhe prescrições, ingestão e alertas nutricionais dos residentes.",
          action: "Abrir nutrição",
        },
        kitchen: {
          title: "Cozinha do dia",
          hint: "Veja o que preparar hoje para cada residente.",
          action: "Abrir cozinha",
        },
        emergency: {
          title: "Contatos de emergência",
          hint: "Consulte o médico de plantão e os contatos da instituição.",
          action: "Abrir contatos",
        },
        none: {
          title: "Seu acesso",
          hint: "Ainda não há uma área do app para o seu perfil. Se precisar de acesso, fale com a administração.",
          action: "Abrir configurações",
        },
      },
      quickAccess: {
        label: "Acesso rápido",
        meal: "Refeição",
        hydration: "Hidratação",
        newResident: "Adicionar residente",
      },
      activeResidents: "Residentes Ativos",
      attentionToday: "Atenção Hoje",
      attentionHint: "Aniversários de hoje + doses atrasadas",
      medicationAlertsHint: "Alertas de estoque ativos (medicamento abaixo do mínimo)",
      summaryTitle: "Resumo do dia",
      lateDoses: "Doses atrasadas",
      lateDosesHint: "Doses de hoje passadas da tolerância e ainda não administradas",
      pendingDoses: "Doses pendentes",
      pendingDosesHint: "Doses de hoje ainda dentro do prazo",
      lowStock: "Estoque baixo",
      lowStockHint: "Medicamentos ativos no mínimo ou abaixo dele",
      birthdaysToday: "Aniversariantes de hoje",
      birthdaysHint: "Residentes ativos que fazem aniversário hoje",
      viewAgenda: "Ver agenda",
      viewPharmacy: "Ver farmácia",
      viewResidents: "Ver residentes",
      medicationAlerts: "Alertas de Medicamento",
      viewAlerts: "Ver Alertas",
      activityLoading: "Carregando atividades recentes...",
      activityError: "Erro ao carregar atividade recente",
      activityEmpty: "Nenhuma atividade recente por enquanto.",
      activityTitle: "Atividade Recente",
      viewAllHistory: "Ver todo o histórico",
      footerCopyright: "© {year} @:{'common.brand'}. Todos os direitos reservados.",
      footerPrivacy: "Privacidade",
      footerTerms: "Termos de Uso",
      footerSupport: "Suporte",
      cardUnavailable: "Indisponível",
      cardRetry: "Tentar novamente",
    },

    history: {
      title: "Histórico de atividades",
      subtitle: "Acompanhe as atividades registradas na instituição.",
      loading: "Carregando...",
      error: "Não foi possível carregar o histórico de atividades.",
      retry: "Tentar novamente",
      empty: "Nenhuma atividade encontrada",
      emptyHint: "Ainda não há atividades registradas para exibir.",
      page: "Página {current} de {total}",
      prevPage: "Página anterior",
      backToHome: "Voltar para a página inicial",
      nextPage: "Próxima página",
      today: "Hoje",
      yesterday: "Ontem",
      filters: {
        all: "Todos",
        evolutions: "Evoluções",
        updates: "Atualizações",
        access: "Acessos",
        medications: "Medicamentos",
      },
    },

    activity: {
      // Títulos de atividade: uma chave por ação, com {model} interpolado.
      // O texto em cada idioma inclui a preposição necessária.
      create: "Registro de {model}",
      update: "Atualização de {model}",
      delete: "Remoção de {model}",
      view: "Acesso a {model}",
      system: "Sistema",
      export: "Exportação de {model}",
      unknown: "{model} ({action})",

      // Rótulos de modelo (chave = valor do enum da API)
      models: {
        "App\\Models\\NursingNote": "Evolução",
        "App\\Models\\VitalSign": "Sinais vitais",
        "App\\Models\\HealthRecord": "Histórico de saúde",
        "App\\Models\\Resident": "Residente",
        "App\\Models\\Allergy": "Alergia",
        "App\\Models\\MedicationSchedule": "Medicação",
        "App\\Models\\Medication": "Medicamento",
        "App\\Models\\MedicationStockAlert": "Alerta de estoque",
        "App\\Models\\Prescription": "Prescrição",
        "App\\Models\\StorageLocation": "Local de armazenamento",
        "App\\Models\\Employee": "Funcionário",
        "App\\Models\\User": "Usuário",
        "App\\Models\\Facility": "Instituição",
        "App\\Models\\NutritionalPrescription": "Prescrição nutricional",
        "App\\Models\\HydrationLog": "Registro de hidratação",
        "App\\Models\\MealIngestionLog": "Registro de ingestão",
        "App\\Models\\SystemSetting": "Configuração do sistema",
        report: "Relatório",
      },

      // Categorias de atividade (chips / dots)
      categories: {
        clinical: "Evolução Clínica",
        medication: "Medicamentos",
        registry: "Cadastro / Dados",
      },
    },

    messages: {
      attentionError: "Erro ao carregar atenção do dia",
      alertError: "Erro ao carregar alertas de medicamento",
      activityError: "Erro ao carregar atividade recente",
      summaryError: "Erro ao carregar o resumo do dia",
    },
  },
};

export type HomeMessages = typeof ptBR;

const en: HomeMessages = {
  home: {
    dashboard: {
      greeting: "Hello, {name}",
      area: {
        nutrition: {
          title: "Nutrition",
          hint: "Follow residents' prescriptions, intake and nutrition alerts.",
          action: "Open nutrition",
        },
        kitchen: {
          title: "Today's kitchen",
          hint: "See what to prepare today for each resident.",
          action: "Open kitchen",
        },
        emergency: {
          title: "Emergency contacts",
          hint: "Check the on-call doctor and the facility's contacts.",
          action: "Open contacts",
        },
        none: {
          title: "Your access",
          hint: "There is no area in the app for your profile yet. If you need access, contact the administration.",
          action: "Open settings",
        },
      },
      quickAccess: {
        label: "Quick access",
        meal: "Meal",
        hydration: "Hydration",
        newResident: "Add resident",
      },
      activeResidents: "Active Residents",
      attentionToday: "Attention Today",
      attentionHint: "Today's birthdays + late doses",
      medicationAlertsHint: "Active stock alerts (medication below minimum)",
      summaryTitle: "Today's summary",
      lateDoses: "Late doses",
      lateDosesHint: "Today's doses past the tolerance and not yet administered",
      pendingDoses: "Pending doses",
      pendingDosesHint: "Today's doses still within their time",
      lowStock: "Low stock",
      lowStockHint: "Active medications at or below the minimum",
      birthdaysToday: "Today's birthdays",
      birthdaysHint: "Active residents with a birthday today",
      viewAgenda: "View schedule",
      viewPharmacy: "View pharmacy",
      viewResidents: "View residents",
      medicationAlerts: "Medication Alerts",
      viewAlerts: "View Alerts",
      activityLoading: "Loading recent activities...",
      activityError: "Failed to load recent activity",
      activityEmpty: "No recent activity yet.",
      activityTitle: "Recent Activity",
      viewAllHistory: "View all history",
      footerCopyright: "© {year} @:{'common.brand'}. All rights reserved.",
      footerPrivacy: "Privacy",
      footerTerms: "Terms of Use",
      footerSupport: "Support",
      cardUnavailable: "Unavailable",
      cardRetry: "Try again",
    },

    history: {
      title: "Activity History",
      subtitle: "Track activities recorded in the facility.",
      loading: "Loading...",
      error: "Could not load activity history.",
      retry: "Try again",
      empty: "No activity found",
      emptyHint: "There are no activities recorded to display yet.",
      page: "Page {current} of {total}",
      prevPage: "Previous page",
      backToHome: "Back to the home page",
      nextPage: "Next page",
      today: "Today",
      yesterday: "Yesterday",
      filters: {
        all: "All",
        evolutions: "Evolutions",
        updates: "Updates",
        access: "Access",
        medications: "Medications",
      },
    },

    activity: {
      create: "Record of {model}",
      update: "Update of {model}",
      delete: "Removal of {model}",
      view: "Access to {model}",
      system: "System",
      export: "Export of {model}",
      unknown: "{model} ({action})",

      models: {
        "App\\Models\\NursingNote": "Nursing Note",
        "App\\Models\\VitalSign": "Vital signs",
        "App\\Models\\HealthRecord": "Health Record",
        "App\\Models\\Resident": "Resident",
        "App\\Models\\Allergy": "Allergy",
        "App\\Models\\MedicationSchedule": "Medication",
        "App\\Models\\Medication": "Medication",
        "App\\Models\\MedicationStockAlert": "Stock alert",
        "App\\Models\\Prescription": "Prescription",
        "App\\Models\\StorageLocation": "Storage location",
        "App\\Models\\Employee": "Employee",
        "App\\Models\\User": "User",
        "App\\Models\\Facility": "Facility",
        "App\\Models\\NutritionalPrescription": "Nutritional prescription",
        "App\\Models\\HydrationLog": "Hydration log",
        "App\\Models\\MealIngestionLog": "Meal ingestion log",
        "App\\Models\\SystemSetting": "System setting",
        report: "Report",
      },

      categories: {
        clinical: "Clinical Evolution",
        medication: "Medications",
        registry: "Registry / Data",
      },
    },

    messages: {
      attentionError: "Failed to load today's attention",
      alertError: "Failed to load medication alerts",
      activityError: "Failed to load recent activity",
      summaryError: "Failed to load the daily summary",
    },
  },
};

export { ptBR, en };