import { en as gettingStartedEn, ptBR as gettingStartedPtBR } from "./guide/areas/getting-started.messages";
import { en as residentsEn, ptBR as residentsPtBR } from "./guide/areas/residents.messages";
import { en as medicationsEn, ptBR as medicationsPtBR } from "./guide/areas/medications.messages";
import { en as nutritionEn, ptBR as nutritionPtBR } from "./guide/areas/nutrition.messages";
import { en as emergencyEn, ptBR as emergencyPtBR } from "./guide/areas/emergency.messages";
import { en as teamEn, ptBR as teamPtBR } from "./guide/areas/team.messages";
import { en as reportsEn, ptBR as reportsPtBR } from "./guide/areas/reports.messages";

export const ptBR = {
  help: {
    title: "Ajuda",
    documentationTitle: "Documentação",
    description: "Como usar o @:{'common.brand'} no dia a dia, por área do sistema.",
    index: "Nesta página",
    whoCanUse: "Quem acessa:",
    everyoneSignedIn: "todas as pessoas com acesso ao sistema",
    everyone: "qualquer pessoa, sem entrar no sistema",
    tip: "Dica:",
    language: "Idioma",
    signIn: "Entrar",
    backToApp: "Voltar ao sistema",
    homePage: "@:{'common.brand'}, página inicial",
    guide: {
      areas: {
        gettingStarted: gettingStartedPtBR,
        residents: residentsPtBR,
        medications: medicationsPtBR,
        nutrition: nutritionPtBR,
        emergency: emergencyPtBR,
        team: teamPtBR,
        reports: reportsPtBR,
      },
    },
  },
};

export const en: typeof ptBR = {
  help: {
    title: "Help",
    documentationTitle: "Documentation",
    description: "How to use @:{'common.brand'} day to day, by area of the system.",
    index: "On this page",
    whoCanUse: "Who can use it:",
    everyoneSignedIn: "everyone with access to the system",
    everyone: "anyone, without signing in",
    tip: "Tip:",
    language: "Language",
    signIn: "Sign in",
    backToApp: "Back to the system",
    homePage: "@:{'common.brand'}, home page",
    guide: {
      areas: {
        gettingStarted: gettingStartedEn,
        residents: residentsEn,
        medications: medicationsEn,
        nutrition: nutritionEn,
        emergency: emergencyEn,
        team: teamEn,
        reports: reportsEn,
      },
    },
  },
};
