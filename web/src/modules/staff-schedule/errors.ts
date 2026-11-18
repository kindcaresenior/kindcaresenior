// Tradução dos erros do `PUT weekly-schedule` / `POST copy-schedule`.
//
// A API devolve 422 com chaves como `blocks.2.start_time` e mensagens fixas
// em inglês. Aqui cada mensagem conhecida vira uma chave de catálogo; o que
// não for reconhecido cai no motor compartilhado (`shared/errors.ts`), então
// a tela nunca mostra inglês. A função é pura: o tradutor vem por parâmetro.
import {
  extractApiErrorLocalized,
  translateApiMessage,
  translateValidationMessage,
  type ApiErrorLike,
  type Translator,
} from "@/shared/errors";

const KNOWN_MESSAGES: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /^Block \d+ overlaps block \d+\.$/, key: "staff.schedule.errors.overlap" },
  {
    pattern: /^This block overlaps another block of the same employee\.$/,
    key: "staff.schedule.errors.overlap",
  },
  {
    pattern: /^The weekly schedule has overlapping blocks\.$/,
    key: "staff.schedule.errors.overlapAny",
  },
  {
    pattern: /^The copied blocks would overlap existing blocks of the target employee\.$/,
    key: "staff.schedule.errors.copyOverlap",
  },
  {
    pattern: /^The end time must differ from the start time\.$/,
    key: "staff.schedule.errors.sameTime",
  },
  {
    pattern: /^The week index is outside the employee's schedule cycle\.$/,
    key: "staff.schedule.errors.weekOutsideCycle",
  },
  {
    pattern: /^The anchor date is required for cycles longer than one week\.$/,
    key: "staff.schedule.errors.anchorRequired",
  },
  {
    pattern: /^The employees have different schedule cycles; copy the whole schedule instead\.$/,
    key: "staff.schedule.errors.differentCycles",
  },
];

export interface ScheduleApiErrors {
  /** Mensagens que não pertencem a uma faixa específica. */
  general: string[];
  /** Mensagens por posição da faixa no payload enviado (`blocks.<n>`). */
  byBlockIndex: Record<number, string[]>;
  /** Erro da data de início da Semana A. */
  anchor: string | null;
}

function translateOne(translator: Translator, field: string, message: string): string {
  const known = KNOWN_MESSAGES.find(({ pattern }) => pattern.test(message));
  if (known) return translator.t(known.key);

  const leaf = field.split(".").pop() ?? field;
  return translateValidationMessage(translator, leaf, message);
}

/** Separa o 422 em erros por faixa, da data âncora e gerais — tudo já traduzido. */
export function parseScheduleErrors(
  translator: Translator,
  error: unknown,
  fallbackKey: string,
): ScheduleApiErrors {
  const result: ScheduleApiErrors = { general: [], byBlockIndex: {}, anchor: null };
  const data = (error as ApiErrorLike | undefined)?.response?.data;
  const errors = data?.errors;

  if (errors && !Array.isArray(errors)) {
    for (const [field, value] of Object.entries(errors)) {
      const messages = (Array.isArray(value) ? value : [value]).map((m) =>
        translateOne(translator, field, String(m)),
      );
      const blockMatch = /^blocks\.(\d+)\./.exec(field);

      if (blockMatch) {
        const index = Number(blockMatch[1]);
        result.byBlockIndex[index] = [...(result.byBlockIndex[index] ?? []), ...messages];
      } else if (field === "anchor_date") {
        result.anchor = messages[0] ?? null;
      } else {
        result.general.push(...messages);
      }
    }
  }

  const hasDetails =
    result.general.length > 0 ||
    result.anchor !== null ||
    Object.keys(result.byBlockIndex).length > 0;

  if (!hasDetails) {
    // 401/403/404/500 ou 422 sem `errors`: mensagem de topo traduzida ou o texto padrão.
    result.general.push(
      translateApiMessage(translator, data?.message) || translator.t(fallbackKey),
    );
  }

  return result;
}

/** Texto único para toast/banner (cópia de escala, carga). */
export function scheduleErrorMessage(
  translator: Translator,
  error: unknown,
  fallbackKey: string,
): string {
  const errors = (error as ApiErrorLike | undefined)?.response?.data?.errors;

  const known =
    errors && !Array.isArray(errors)
      ? Object.values(errors)
          .flatMap((value) => (Array.isArray(value) ? value : [value]))
          .map((message) => KNOWN_MESSAGES.find(({ pattern }) => pattern.test(String(message))))
          .filter((match): match is NonNullable<typeof match> => Boolean(match))
          .map(({ key }) => translator.t(key))
      : [];

  return known.length > 0
    ? known.join(" ")
    : extractApiErrorLocalized(translator, error, fallbackKey);
}
