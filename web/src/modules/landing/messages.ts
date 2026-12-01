// Catálogo do módulo Landing (`modules/landing`).
//
// Tela pública — sem autenticação.

const ptBR = {
  landing: {
    comparison: {
      title: "A rotina da casa de repouso",
      before: "Antes",
      after: "Com o KindCareSenior",
      recordsBefore: "Anotações espalhadas entre papel e planilhas.",
      recordsAfter: "Evoluções e histórico reunidos no prontuário do residente.",
      dosesBefore: "Dúvidas na troca de turno sobre quais doses já foram dadas.",
      dosesAfter: "Agenda com doses pendentes e registros de administração.",
      mealsBefore: "Dieta e hidratação acompanhadas em controles separados.",
      mealsAfter: "Prescrições de dieta, rotina da cozinha e registros de refeições e hidratação reunidos.",
    },
    nav: {
      brand: "KindCareSenior",
      features: "Funcionalidades",
      about: "Como ajuda",
      github: "GitHub",
      cta: "Acessar Sistema",
      mobileMenu: "Abrir menu",
      language: "Idioma",
    },
    hero: {
      title: "Cuidado em dia,",
      highlight: "em todos os turnos.",
      subtitle:
        "Reúna prontuário, medicação, alimentação e escala em um só lugar para que cada turno da casa de repouso saiba o que já foi feito e o que precisa de atenção.",
      githubBtn: "Ver no GitHub",
      portalBtn: "Acessar Portal",
    },
    features: {
      title: "Principais recursos",
      subtitle:
        "Acompanhe o cuidado dos residentes e organize a rotina da equipe.",
      nutrition: {
        title: "Acompanhe alimentação e hidratação",
        text: "Conecte prescrições de dieta, rotina da cozinha e registros de refeições e hidratação.",
      },
      clinical: {
        title: "Continue o cuidado a cada turno",
        text: "Consulte evoluções de enfermagem, sinais vitais e histórico no prontuário do residente.",
      },
      medication: {
        title: "Acompanhe doses e estoque",
        text: "Veja as doses programadas e registradas, e acompanhe os alertas de estoque da farmácia.",
      },
      organization: {
        title: "Organize a equipe e as unidades",
        text: "Escalas e plantões da equipe, alas de cada unidade e relatórios da rotina.",
      },
    },
    community: {
      title: "Comunidade",
      subtitle:
        "Casas de repouso, profissionais e familiares podem compartilhar necessidades e ajudar a definir prioridades para o projeto.",
      issues: "Compartilhar uma sugestão",
    },
    footer: {
      brand: "KindCareSenior",
      github: "GitHub",
      docs: "Documentação",
      privacy: "Privacidade",
      terms: "Termos de Uso",
      copyright: "© {year} KindCareSenior.",
    },
  },
};

export type LandingMessages = typeof ptBR;

const en: LandingMessages = {
  landing: {
    comparison: {
      title: "Day-to-day care in a nursing home",
      before: "Before",
      after: "With KindCareSenior",
      recordsBefore: "Notes scattered across paper and spreadsheets.",
      recordsAfter: "Nursing notes and health history together in the resident record.",
      dosesBefore: "Uncertainty at shift handover about which doses were given.",
      dosesAfter: "A schedule with pending doses and administration records.",
      mealsBefore: "Diet and hydration tracked in separate places.",
      mealsAfter: "Diet prescriptions, kitchen planning, and meal and hydration records together.",
    },
    nav: {
      brand: "KindCareSenior",
      features: "Features",
      about: "How it helps",
      github: "GitHub",
      cta: "Access System",
      mobileMenu: "Open menu",
      language: "Language",
    },
    hero: {
      title: "Care stays on track,",
      highlight: "on every shift.",
      subtitle:
        "Bring records, medication, meals, and schedules together so each nursing home shift knows what has been done and what needs attention.",
      githubBtn: "View on GitHub",
      portalBtn: "Access Portal",
    },
    features: {
      title: "Key features",
      subtitle:
        "Track resident care and organize the team’s daily work.",
      nutrition: {
        title: "Track meals and hydration",
        text: "Connect diet prescriptions and kitchen planning with meal and hydration records.",
      },
      clinical: {
        title: "Keep care continuous across shifts",
        text: "Find nursing notes, vital signs, and health history in the resident record.",
      },
      medication: {
        title: "Track doses and stock",
        text: "See scheduled and recorded doses, and follow pharmacy stock alerts.",
      },
      organization: {
        title: "Organize teams and facilities",
        text: "Team schedules and on-call shifts, wings in each facility, and routine reports.",
      },
    },
    community: {
      title: "Community",
      subtitle:
        "Nursing homes, care professionals, and families can share their needs and help set project priorities.",
      issues: "Share a suggestion",
    },
    footer: {
      brand: "KindCareSenior",
      github: "GitHub",
      docs: "Documentation",
      privacy: "Privacy",
      terms: "Terms of Use",
      copyright: "© {year} KindCareSenior.",
    },
  },
};

export { ptBR, en };