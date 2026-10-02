// Catálogo raiz EN — mantém as mesmas chaves de `../pt-BR/index.ts`.
// Ver `src/i18n/__tests__/locales.test.ts` (teste de paridade).
import { en as employees } from "@/modules/funcionarios/messages";
import { en as facilities } from "@/modules/facilities/messages";
import { en as medications } from "@/modules/medications/messages";
import { en as residents } from "@/modules/residentes/messages";
import { en as users } from "@/modules/users/messages";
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
