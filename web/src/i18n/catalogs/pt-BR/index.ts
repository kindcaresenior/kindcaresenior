// Catálogo raiz PT-BR — compõe o shell (`common`) com as mensagens de cada
// módulo.
//
// REGRA: para registrar o texto de um módulo, importe o `messages.ts` dele
// aqui e espelhe a chave no catálogo EN (`../en/index.ts`). Nada de texto
// visível em `.vue`/`.ts` fora dos catálogos (ver TASK-600).
import { ptBR as employees } from "@/modules/funcionarios/messages";
import { ptBR as facilities } from "@/modules/facilities/messages";
import { ptBR as medications } from "@/modules/medications/messages";
import { ptBR as residents } from "@/modules/residentes/messages";
import { ptBR as users } from "@/modules/users/messages";
import common from "./common";
import errors from "./errors";

// Cada `*.ts` deste diretório exporta um ou mais NAMESPACES; o catálogo raiz
// espalha os namespaces. Para registrar o texto de um módulo, importe o
// `messages.ts` dele e espalhe aqui, espelhando a chave no outro idioma.
export const messages = {
  ...common,
  ...errors,
  ...employees,
  ...facilities,
  ...medications,
  ...residents,
  ...users,
};
