import { en as emergencyEn, ptBR as emergencyPtBR } from "./guide/areas/emergency.messages";
import { en as reportsEn, ptBR as reportsPtBR } from "./guide/areas/reports.messages";

export const ptBR = {
  help: {
    title: "Ajuda",
    documentationTitle: "Documentação",
    description: "Como usar o KindCareSenior no dia a dia, por área do sistema.",
    index: "Nesta página",
    whoCanUse: "Quem acessa:",
    everyoneSignedIn: "todas as pessoas com acesso ao sistema",
    everyone: "qualquer pessoa, sem entrar no sistema",
    tip: "Dica:",
    language: "Idioma",
    signIn: "Entrar",
    backToApp: "Voltar ao sistema",
    homePage: "KindCareSenior, página inicial",
    guide: {
      areas: {
        emergency: emergencyPtBR,
        reports: reportsPtBR,
      },
    },
  },
};

export const en: typeof ptBR = {
  help: {
    title: "Help",
    documentationTitle: "Documentation",
    description: "How to use KindCareSenior day to day, by area of the system.",
    index: "On this page",
    whoCanUse: "Who can use it:",
    everyoneSignedIn: "everyone with access to the system",
    everyone: "anyone, without signing in",
    tip: "Tip:",
    language: "Language",
    signIn: "Sign in",
    backToApp: "Back to the system",
    homePage: "KindCareSenior, home page",
    guide: {
      areas: {
        emergency: emergencyEn,
        reports: reportsEn,
      },
    },
  },
};
