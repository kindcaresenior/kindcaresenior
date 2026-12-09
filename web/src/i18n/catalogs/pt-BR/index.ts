// Catálogo raiz PT-BR — compõe o shell (`common`) com as mensagens de cada
// módulo.
//
// REGRA: para registrar o texto de um módulo, importe o `messages.ts` dele
// aqui e espelhe a chave no catálogo EN (`../en/index.ts`). Nada de texto
// visível em `.vue`/`.ts` fora dos catálogos (ver TASK-600).
import { ptBR as allergies } from "@/modules/allergies/messages";
import { ptBR as auth } from "@/modules/auth/messages";
import { ptBR as emergency } from "@/modules/emergency/messages";
import { ptBR as employees } from "@/modules/funcionarios/messages";
import { ptBR as facilities } from "@/modules/facilities/messages";
import { ptBR as healthRecords } from "@/modules/health-records/messages";
import { ptBR as home } from "@/modules/home/messages";
import { ptBR as landing } from "@/modules/landing/messages";
import { ptBR as medications } from "@/modules/medications/messages";
import { ptBR as notFound } from "@/modules/not-found/messages";
import { ptBR as nursingNotes } from "@/modules/nursing-notes/messages";
import { ptBR as nutrition } from "@/modules/nutrition/messages";
import { ptBR as prescriptions } from "@/modules/prescriptions/messages";
import { ptBR as reports } from "@/modules/reports/messages";
import { ptBR as residents } from "@/modules/residentes/messages";
import { ptBR as staffSchedule } from "@/modules/staff-schedule/messages";
import { ptBR as users } from "@/modules/users/messages";
import { ptBR as vitalSigns } from "@/modules/vital-signs/messages";
import { ptBR as anthropometry } from "@/modules/anthropometry/messages";
import { ptBR as wings } from "@/modules/wings/messages";
import { ptBR as settings } from "@/modules/settings/messages";
import { ptBR as help } from "@/modules/help/messages";
import { ptBR as legal } from "@/modules/legal/messages";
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
