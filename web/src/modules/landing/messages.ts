// Catálogo do módulo Landing (`modules/landing`).
//
// Tela pública — sem autenticação.

const ptBR = {
  landing: {
    nav: {
      brand: "KindCare Senior",
      features: "Funcionalidades",
      about: "Sobre o Projeto",
      github: "GitHub",
      cta: "Acessar Sistema",
      mobileMenu: "Abrir menu",
    },
    hero: {
      title: "Cuidado humano potencializado por",
      highlight: "tecnologia inteligente",
      subtitle:
        "Um sistema completo, gratuito e de código aberto para a gestão de casas de repouso. Simplifique tarefas administrativas, garanta a segurança dos residentes e foque no que realmente importa: o cuidado.",
      githubBtn: "Ver no GitHub",
      portalBtn: "Acessar Portal",
    },
    features: {
      title: "Tudo para um cuidado excepcional",
      subtitle:
        "Ferramentas desenhadas com empatia para apoiar sua equipe em cada momento do dia.",
      clinical: {
        title: "Gestão Clínica",
        text: "Controle preciso de medicamentos, evoluções diárias e histórico de saúde integrado e fácil de acessar.",
      },
      safety: {
        title: "Segurança",
        text: "Botão de emergência instantâneo, alertas de rotina e monitoramento em tempo real para tranquilidade total.",
      },
      organization: {
        title: "Organização",
        text: "Escalas inteligentes para a equipe, relatórios gerenciais claros e gestão simplificada de tarefas diárias.",
      },
    },
    cta: {
      title: "Software livre, feito pela comunidade",
      subtitle:
        "O KindCareSenior é open-source. Use, contribua com código, ou ajude a definir os próximos módulos junto com o time.",
      githubBtn: "Ver no GitHub",
    },
    footer: {
      brand: "KindCare Senior",
      github: "GitHub",
      docs: "Documentação",
      privacy: "Privacidade",
      terms: "Termos de Uso",
      copyright: "© {year} KindCare Senior. Software livre.",
    },
  },
};

export type LandingMessages = typeof ptBR;

const en: LandingMessages = {
  landing: {
    nav: {
      brand: "KindCare Senior",
      features: "Features",
      about: "About",
      github: "GitHub",
      cta: "Access System",
      mobileMenu: "Open menu",
    },
    hero: {
      title: "Human care powered by",
      highlight: "intelligent technology",
      subtitle:
        "A complete, free, and open-source system for nursing home management. Simplify administrative tasks, ensure resident safety, and focus on what really matters: care.",
      githubBtn: "View on GitHub",
      portalBtn: "Access Portal",
    },
    features: {
      title: "Everything for exceptional care",
      subtitle:
        "Tools designed with empathy to support your team at every moment of the day.",
      clinical: {
        title: "Clinical Management",
        text: "Precise control of medications, daily notes, and integrated health records — easy to access.",
      },
      safety: {
        title: "Safety",
        text: "Instant emergency button, routine alerts, and real-time monitoring for total peace of mind.",
      },
      organization: {
        title: "Organization",
        text: "Smart team schedules, clear management reports, and simplified daily task management.",
      },
    },
    cta: {
      title: "Open source, built by the community",
      subtitle:
        "KindCareSenior is open-source. Use it, contribute code, or help define the next modules with the team.",
      githubBtn: "View on GitHub",
    },
    footer: {
      brand: "KindCare Senior",
      github: "GitHub",
      docs: "Documentation",
      privacy: "Privacy",
      terms: "Terms of Use",
      copyright: "© {year} KindCare Senior. Free software.",
    },
  },
};

export { ptBR, en };