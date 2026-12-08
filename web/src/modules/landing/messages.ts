// Catálogo do módulo Landing (`modules/landing`).
//
// Tela pública — sem autenticação.

const ptBR = {
  landing: {
    comparison: {
      title: "Menos ruído na troca de turno",
      before: "Antes (rotina fragmentada)",
      after: "Com o @:{'common.brand'} (rotina conectada)",
      recordsBefore: "Registros divididos entre papel, cadernos e planilhas soltas.",
      recordsAfter: "Histórico clínico e evoluções centralizados no prontuário do residente.",
      dosesBefore: "Incerteza na passagem de plantão sobre doses aplicadas ou pendentes.",
      dosesAfter: "Agenda de medicamentos com status claro de doses feitas e pendentes.",
      mealsBefore: "Controles separados para dieta, hidratação e escala da equipe.",
      mealsAfter: "Prescrições de dieta, produção da cozinha, hidratação e escalas integrados.",
    },
    nav: {
      docs: "Documentação",
      features: "Funcionalidades",
      inPractice: "Na prática",
      about: "Sobre",
      github: "GitHub",
      cta: "Entrar",
      label: "Navegação principal",
      language: "Idioma",
      languageCurrent: "Idioma: {language}",
    },
    hero: {
      title: "Cuidado em dia,",
      highlight: "em todos os turnos.",
      subtitle:
        "Prontuário, medicação, nutrição e escala da equipe reunidos em um único fluxo — para que cada turno saiba exatamente o que já foi feito e o que pede atenção agora.",
      githubBtn: "Ver no GitHub",
      portalBtn: "Entrar no sistema",
      howItWorks: "Ver como funciona",
    },
    features: {
      title: "Principais recursos",
      subtitle:
        "Tudo o que a equipe precisa para cuidar com segurança e continuidade.",
      nutrition: {
        title: "Alimentação e hidratação",
        text: "Integre dietas prescritas, rotina da cozinha e registros de refeições e ingestão hídrica.",
      },
      clinical: {
        title: "Prontuário e evolução contínua",
        text: "Registre e consulte evoluções, sinais vitais e histórico de saúde para manter a continuidade entre turnos.",
      },
      medication: {
        title: "Medicação e controle de estoque",
        text: "Acompanhe horários, doses administradas e alertas de estoque sem perder o controle da farmácia.",
      },
      organization: {
        title: "Escalas da equipe e unidades",
        text: "Organize turnos, coberturas e alas da instituição com visibilidade clara da operação.",
      },
    },
    about: {
      title: "Tecnologia que devolve tempo para o que importa.",
      timeTogether: "Quando a rotina está organizada, sobra tempo para conversar, ouvir e estar junto.",
      familyTrust: "As famílias confiam o que têm de mais precioso. O @:{'common.brand'} ajuda a equipe a honrar essa confiança todos os dias.",
    },
    community: {
      title: "Comunidade",
      subtitle:
        "Casas de repouso, profissionais e familiares podem compartilhar necessidades e ajudar a definir prioridades para o projeto.",
      issues: "Compartilhar uma sugestão",
    },
    footer: {
      github: "GitHub",
      docs: "Documentação",
      privacy: "Privacidade",
      terms: "Termos de Uso",
      copyright: "© {year} @:{'common.brand'}",
    },
  },
};

export type LandingMessages = typeof ptBR;

const en: LandingMessages = {
  landing: {
    comparison: {
      title: "Less noise at shift handover",
      before: "Before (fragmented routine)",
      after: "With @:{'common.brand'} (connected routine)",
      recordsBefore: "Records split across paper, notebooks, and loose spreadsheets.",
      recordsAfter: "Clinical history and nursing notes centralized in the resident record.",
      dosesBefore: "Uncertainty at shift handover about which doses were given or are pending.",
      dosesAfter: "A medication schedule with a clear status for given and pending doses.",
      mealsBefore: "Separate controls for diet, hydration, and staff schedules.",
      mealsAfter: "Diet prescriptions, kitchen production, hydration, and schedules connected.",
    },
    nav: {
      docs: "Documentation",
      features: "Features",
      inPractice: "In practice",
      about: "About",
      github: "GitHub",
      cta: "Sign in",
      label: "Main navigation",
      language: "Language",
      languageCurrent: "Language: {language}",
    },
    hero: {
      title: "Care stays on track,",
      highlight: "on every shift.",
      subtitle:
        "Records, medication, nutrition, and staff schedules in a single flow — so each shift knows exactly what has been done and what needs attention now.",
      githubBtn: "View on GitHub",
      portalBtn: "Sign in to the system",
      howItWorks: "See how it works",
    },
    features: {
      title: "Key features",
      subtitle:
        "Everything the team needs to provide safe, continuous care.",
      nutrition: {
        title: "Meals and hydration",
        text: "Connect prescribed diets, kitchen routines, and meal and fluid intake records.",
      },
      clinical: {
        title: "Records and continuous notes",
        text: "Record and review nursing notes, vital signs, and health history to keep care continuous across shifts.",
      },
      medication: {
        title: "Medication and stock control",
        text: "Track schedules, administered doses, and stock alerts while keeping the pharmacy under control.",
      },
      organization: {
        title: "Staff schedules and facilities",
        text: "Organize shifts, coverage, and wings with a clear view of daily operations.",
      },
    },
    about: {
      title: "Technology that gives time back to what matters.",
      timeTogether: "When daily routines are organized, there’s more time to talk, listen, and simply be together.",
      familyTrust: "Families entrust their loved ones to the care team. @:{'common.brand'} helps the team honor that trust every day.",
    },
    community: {
      title: "Community",
      subtitle:
        "Nursing homes, care professionals, and families can share their needs and help set project priorities.",
      issues: "Share a suggestion",
    },
    footer: {
      github: "GitHub",
      docs: "Documentation",
      privacy: "Privacy",
      terms: "Terms of Use",
      copyright: "© {year} @:{'common.brand'}",
    },
  },
};

export { ptBR, en };
