// Tags de avaliação dentro do texto da evolução (`[CATEGORIA]`, `[CONSCIENCIA]`,
// `[ESTADO_GERAL]`) e o texto livre. Os sinais vitais NÃO passam por aqui: são
// estruturados (`vital_signs`). O bloco legado `[SINAIS_VITAIS]` só é
// reconhecido para ser preservado byte a byte (a leitura dele fica em `vitals.ts`).

import { extractLegacyBlocks, findLegacyBlockSpans } from "./vitals";

export const NOTE_CATEGORIES = ["routine", "clinical_incident", "complaint", "post_medication", "other"] as const;
export const CONSCIOUSNESS_LEVELS = ["lucid", "drowsy", "agitated", "attention"] as const;
export const GENERAL_CONDITIONS = ["good", "regular", "compromised"] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];
export type ConsciousnessLevel = (typeof CONSCIOUSNESS_LEVELS)[number];
export type GeneralCondition = (typeof GENERAL_CONDITIONS)[number];

export interface NoteTags {
  category: NoteCategory | null;
  consciousness: ConsciousnessLevel | null;
  generalCondition: GeneralCondition | null;
}

export interface ParsedNote extends NoteTags {
  /** Texto livre, sem as tags conhecidas e sem o bloco legado. */
  text: string;
  /** Bloco(s) `[SINAIS_VITAIS]…[/SINAIS_VITAIS]` original, byte a byte (vários, unidos por "\n"). */
  legacyVitalsBlock: string | null;
}

type TagKey = keyof NoteTags;

// Ordem canônica das tags numa nota nova.
const TAGS: { key: TagKey; name: string; values: readonly string[] }[] = [
  { key: "category", name: "CATEGORIA", values: NOTE_CATEGORIES },
  { key: "consciousness", name: "CONSCIENCIA", values: CONSCIOUSNESS_LEVELS },
  { key: "generalCondition", name: "ESTADO_GERAL", values: GENERAL_CONDITIONS },
];

// Só tags com valor CONHECIDO são reconhecidas: uma tag com valor desconhecido
// não é removida do texto (fica visível, não some em silêncio).
const tagPattern = (tag: (typeof TAGS)[number], flags = "g") =>
  new RegExp(`\\[${tag.name}\\]\\s*(${tag.values.join("|")})\\s*\\[\\/${tag.name}\\]`, flags);

const tagText = (tag: (typeof TAGS)[number], value: string) => `[${tag.name}]${value}[/${tag.name}]`;

interface Span {
  start: number;
  end: number;
}

/** Trechos protegidos: tags conhecidas e blocos legados, em ordem de posição. */
function protectedSpans(note: string): Span[] {
  const spans: Span[] = findLegacyBlockSpans(note);
  for (const tag of TAGS) {
    for (const match of note.matchAll(tagPattern(tag))) {
      spans.push({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length });
    }
  }
  return spans.sort((a, b) => a.start - b.start);
}

/** Segmentos de texto entre os trechos protegidos. */
function textSegments(note: string): Span[] {
  const segments: Span[] = [];
  let cursor = 0;
  for (const span of protectedSpans(note)) {
    if (span.start > cursor) segments.push({ start: cursor, end: span.start });
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < note.length) segments.push({ start: cursor, end: note.length });
  return segments;
}

function firstTagValue<T extends string>(note: string, tag: (typeof TAGS)[number]): T | null {
  const match = tagPattern(tag, "").exec(note);
  return match ? (match[1] as T) : null;
}

export function parseNoteText(note: string): ParsedNote {
  const blocks = extractLegacyBlocks(note);
  const text = textSegments(note)
    .map((segment) => note.slice(segment.start, segment.end))
    .join("")
    .trim();
  return {
    category: firstTagValue<NoteCategory>(note, TAGS[0]),
    consciousness: firstTagValue<ConsciousnessLevel>(note, TAGS[1]),
    generalCondition: firstTagValue<GeneralCondition>(note, TAGS[2]),
    text,
    legacyVitalsBlock: blocks.length ? blocks.join("\n") : null,
  };
}

/** Nota nova: tags (ordem fixa, nulas omitidas), bloco legado preservado e texto livre. */
function buildFresh(input: ParsedNote): string {
  let out = "";
  for (const tag of TAGS) {
    const value = input[tag.key];
    if (value) out += `${tagText(tag, value)}\n`;
  }
  if (input.legacyVitalsBlock) out += `${input.legacyVitalsBlock}\n`;
  return out + input.text;
}

const LINE_BREAK_AFTER = /^\r?\n/;

/** Troca, insere ou remove só a tag que mudou, sem tocar no resto do texto. */
function applyTag(note: string, tag: (typeof TAGS)[number], value: string | null): string {
  const pattern = tagPattern(tag);
  if (value === null) {
    return note.replace(new RegExp(`${pattern.source}(\\r?\\n)?`, "g"), "");
  }
  if (pattern.test(note)) {
    return note.replace(tagPattern(tag), tagText(tag, value));
  }

  // Tag nova: entra logo depois da última tag anterior na ordem canônica, ou no início.
  const earlier = TAGS.slice(0, TAGS.indexOf(tag));
  let insertAt = 0;
  let afterTag = false;
  for (const previous of earlier) {
    for (const match of note.matchAll(tagPattern(previous))) {
      const end = (match.index ?? 0) + match[0].length;
      if (end >= insertAt) {
        insertAt = end;
        afterTag = true;
      }
    }
  }
  if (!afterTag) return `${tagText(tag, value)}\n${note}`;

  const lineBreak = LINE_BREAK_AFTER.exec(note.slice(insertAt));
  if (lineBreak) {
    const at = insertAt + lineBreak[0].length;
    return `${note.slice(0, at)}${tagText(tag, value)}\n${note.slice(at)}`;
  }
  return `${note.slice(0, insertAt)}\n${tagText(tag, value)}${note.slice(insertAt)}`;
}

/**
 * Troca o texto livre editando só o trecho que mudou, na posição original.
 *
 * O campo de texto mostra os segmentos livres concatenados (sem tags e sem o
 * bloco legado). O trecho alterado é o que sobra depois do maior prefixo e do
 * maior sufixo comuns entre o texto antigo e o novo; ele é mapeado de volta
 * para as posições da nota original. Assim, em "Antes / bloco / Depois",
 * corrigir só "Antes" mantém "Depois" depois do bloco. Se a alteração
 * atravessar um trecho protegido (tag ou bloco), o texto novo entra no início
 * do trecho alterado e o trecho protegido fica onde estava, intacto.
 */
function applyText(note: string, text: string): string {
  const segments = textSegments(note);
  // Posição na nota original de cada caractere do texto livre concatenado.
  const positions: number[] = [];
  for (const { start, end } of segments) {
    for (let i = start; i < end; i++) positions.push(i);
  }
  const oldJoined = positions.map((i) => note[i]).join("");

  if (oldJoined.trim() === "") {
    if (text === "") return note;
    return note === "" || /\n$/.test(note) ? note + text : `${note}\n${text}`;
  }

  // O texto exibido é o concatenado sem espaços nas pontas: preserve-as.
  const leading = oldJoined.match(/^\s*/)![0].length;
  const trailing = oldJoined.match(/\s*$/)![0].length;
  const newJoined =
    oldJoined.slice(0, leading) + text + oldJoined.slice(oldJoined.length - trailing);

  let prefix = 0;
  const maxPrefix = Math.min(oldJoined.length, newJoined.length);
  while (prefix < maxPrefix && oldJoined[prefix] === newJoined[prefix]) prefix++;
  let suffix = 0;
  const maxSuffix = Math.min(oldJoined.length, newJoined.length) - prefix;
  while (
    suffix < maxSuffix &&
    oldJoined[oldJoined.length - 1 - suffix] === newJoined[newJoined.length - 1 - suffix]
  ) {
    suffix++;
  }

  const oldEnd = oldJoined.length - suffix; // trecho antigo alterado: [prefix, oldEnd)
  const inserted = newJoined.slice(prefix, newJoined.length - suffix);

  // Ponto de inserção na nota original.
  const insertAt =
    prefix < oldJoined.length
      ? positions[prefix]
      : positions[positions.length - 1] + 1; // acréscimo no fim do texto livre
  // Caracteres de texto livre removidos (podem estar dos dois lados de um bloco).
  const removed = new Set(positions.slice(prefix, oldEnd));

  let out = "";
  for (let i = 0; i < note.length; i++) {
    if (i === insertAt) out += inserted;
    if (!removed.has(i)) out += note[i];
  }
  if (insertAt >= note.length) out += inserted;
  return out;
}

/**
 * Monta o texto da evolução.
 *
 * Sem `original` (nota nova): `[CATEGORIA]`, `[CONSCIENCIA]`, `[ESTADO_GERAL]`,
 * bloco legado (se houver) e texto livre; tags nulas são omitidas.
 *
 * Com `original` (edição): edita o texto original NO LUGAR (troca o conteúdo de
 * uma tag alterada, acrescenta só a tag nova, troca só o texto livre). Uma nota
 * cujos valores não mudaram volta idêntica, byte a byte, com a ordem das tags, as
 * quebras de linha e a posição do bloco legado. Nunca devolve texto vazio para
 * uma nota que já existia.
 */
export function buildNoteText(input: ParsedNote, original?: string): string {
  if (original === undefined) return buildFresh(input);

  const current = parseNoteText(original);
  let out = original;
  for (const tag of TAGS) {
    if (input[tag.key] !== current[tag.key]) out = applyTag(out, tag, input[tag.key]);
  }
  if (input.text !== current.text) out = applyText(out, input.text);
  return out.trim() === "" ? original : out;
}

// ---------------------------------------------------------------------------
// Estado do formulário (aba de notas da ficha e formulário rápido)
// ---------------------------------------------------------------------------

export interface NoteFormState {
  text: string;
  /** Sempre tem valor para o seletor (padrão `routine`); só é gravada conforme `hadCategoryTag`. */
  category: NoteCategory;
  consciousness: ConsciousnessLevel | null;
  generalCondition: GeneralCondition | null;
  /** A nota já tinha a tag, ou o usuário mexeu no seletor: só então a categoria é gravada. */
  hadCategoryTag: boolean;
}

/** Formulário de nota nova: categoria `routine` (gravada), avaliação sem seleção. */
export function emptyNoteForm(): NoteFormState {
  return { text: "", category: "routine", consciousness: null, generalCondition: null, hadCategoryTag: true };
}

/** Nota existente -> formulário. Tag ausente nunca vira valor padrão (exceto o seletor de categoria). */
export function noteFormFromText(note: string): NoteFormState {
  const parsed = parseNoteText(note);
  return {
    text: parsed.text,
    category: parsed.category ?? "routine",
    consciousness: parsed.consciousness,
    generalCondition: parsed.generalCondition,
    hadCategoryTag: parsed.category !== null,
  };
}

/** Formulário -> texto da nota (em `original`, edita no lugar). */
export function buildNoteFromForm(form: NoteFormState, original?: string): string {
  const base = original === undefined ? null : parseNoteText(original);
  return buildNoteText(
    {
      text: form.text,
      category: form.hadCategoryTag ? form.category : null,
      consciousness: form.consciousness,
      generalCondition: form.generalCondition,
      legacyVitalsBlock: base?.legacyVitalsBlock ?? null,
    },
    original,
  );
}
