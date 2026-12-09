// Catálogo raiz EN — mantém as mesmas chaves de `../pt-BR/index.ts`.
// Ver `src/i18n/__tests__/locales.test.ts` (teste de paridade).
import { en as allergies } from "@/modules/allergies/messages";
import { en as auth } from "@/modules/auth/messages";
import { en as emergency } from "@/modules/emergency/messages";
import { en as employees } from "@/modules/funcionarios/messages";
import { en as facilities } from "@/modules/facilities/messages";
import { en as healthRecords } from "@/modules/health-records/messages";
import { en as home } from "@/modules/home/messages";
import { en as landing } from "@/modules/landing/messages";
import { en as medications } from "@/modules/medications/messages";
import { en as notFound } from "@/modules/not-found/messages";
import { en as nursingNotes } from "@/modules/nursing-notes/messages";
import { en as nutrition } from "@/modules/nutrition/messages";
import { en as prescriptions } from "@/modules/prescriptions/messages";
import { en as reports } from "@/modules/reports/messages";
import { en as residents } from "@/modules/residentes/messages";
import { en as staffSchedule } from "@/modules/staff-schedule/messages";
import { en as users } from "@/modules/users/messages";
import { en as vitalSigns } from "@/modules/vital-signs/messages";
import { en as anthropometry } from "@/modules/anthropometry/messages";
import { en as wings } from "@/modules/wings/messages";
import { en as settings } from "@/modules/settings/messages";
import { en as help } from "@/modules/help/messages";
import { en as legal } from "@/modules/legal/messages";
import common from "./common";
import errors from "./errors";

// Cada `*.ts` deste diretório exporta um ou mais NAMESPACES; o catálogo raiz
// espalha os namespaces. Para registrar o texto de um módulo, importe o
// `messages.ts` dele e espalhe aqui, espelhando a chave no outro idioma.
export const messages = {
  ...common,
  ...settings,
  ...help,
  ...legal,
  ...errors,
  ...allergies,
  ...auth,
  ...emergency,
  ...employees,
  ...facilities,
  ...healthRecords,
  ...home,
  ...landing,
  ...medications,
  ...notFound,
  ...nursingNotes,
  ...nutrition,
  ...prescriptions,
  ...reports,
  ...residents,
  ...staffSchedule,
  ...users,
  ...vitalSigns,
  ...anthropometry,
  ...wings,
};
